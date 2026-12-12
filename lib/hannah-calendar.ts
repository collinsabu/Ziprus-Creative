import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,contentDrafts,channels} from "@/lib/creative-communication";
import {emailConversations} from "@/lib/creative-email";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {jobs,canManageJobs} from "@/lib/creative-jobs";
import {purchases,canManageProcurement} from "@/lib/creative-procurement";
import {ukToday} from "@/lib/creative-finance";
import {tasks,taskDay} from "@/lib/hannah-tasks";
import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {calendarRoot,reminderRoot,type CalendarQuestion} from "@/lib/hannah-calendar-types";
import type {Collection,Document,Filter} from "mongodb";
import type {ManagementSource} from "@/lib/hannah-management-questions";
const comm="/admin?section=communication";
const ukFormat=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"});
export function ukDate(d:Date){const p=ukFormat.formatToParts(d),g=(k:string)=>p.find(v=>v.type===k)?.value||"";return g("year")+"-"+g("month")+"-"+g("day");}
// Find the UTC start of a UK civil day, including BST changes.
export function ukDayStart(day:string){const utc=Date.parse(day+"T00:00:00Z");for(let h=-2;h<=2;h++){const at=new Date(utc+h*3600000);if(ukDate(at)===day&&ukDate(new Date(at.getTime()-1))!==day)return at;}throw Error("Invalid UK date");}
type Event={id:string;title:string;day:string;time:string;detail:string;href:string};
type Group={id:string;label:string;href:string;state:"ok"|"unavailable";count:number|null;events:Event[]};
type Window={start:string;end:string;overdue:boolean};
type SourceRow={_id:string};
const event=(id:string,title:string,day:string,detail:string,href:string,time=""):Event=>({id,title,day,time,detail,href});
const time=(v:Date)=>v.toLocaleTimeString("en-GB",{timeZone:"Europe/London",hour:"2-digit",minute:"2-digit"});
function dateRange(w:Window){return w.overdue?{$gte:"2000-01-01",$lt:w.start}:{$gte:w.start,$lte:w.end};}
function instantRange(w:Window,iso=false){const start=ukDayStart(w.overdue?"2000-01-01":w.start),end=ukDayStart(w.overdue?w.start:taskDay(w.end,1));return {$gte:iso?start.toISOString():start,$lt:iso?end.toISOString():end};}
async function group<T extends Document & SourceRow>(id:string,label:string,href:string,col:()=>Promise<Collection<T>>,filter:Record<string,unknown>,sortField:string,map:(r:T)=>Event,includeEvents:boolean,fields:string[]):Promise<Group>{
 try{const c=await col(),q=filter as Filter<T>,projection=Object.fromEntries(fields.map(v=>[v,1])),[count,rows]=await Promise.all([c.countDocuments(q),includeEvents?c.find(q,{projection}).sort({[sortField]:1,_id:1}).limit(50).toArray():Promise.resolve([])]);return {id,label,href,state:"ok",count,events:rows.map(r=>map(r as T))};}catch{return {id,label,href,state:"unavailable",count:null,events:[]};}
}
async function readGroups(w:Window,includeEvents:boolean,permissions:{jobs:boolean;procurement:boolean}):Promise<Group[]>{
 const range=dateRange(w);
 return Promise.all([
 group("tasks","Management tasks", "/admin?section=assistant&view=tasks",tasks,{status:{$in:["open","in-progress","blocked"]},dueDate:range},"dueDate",r=>event(r._id,r.title,r.dueDate,r.priority+" priority · "+r.status,"/admin?section=assistant&view=tasks&item="+encodeURIComponent(r._id)+"#task-editor"),includeEvents,["title","dueDate","priority","status"]),
 group("followups","Customer follow-ups",comm+"&view=inbox&kind=conversations&status=due",emailConversations,{status:{$in:["open","waiting"]},followUpDate:range},"followUpDate",r=>event(r._id,r.subject,r.followUpDate||"", (r.channel||"email")+" · "+r.status,comm+"&view=inbox&kind=conversations&status=due"),includeEvents,["subject","followUpDate","channel","status"]),
 group("social-planned","Planned manual social posts",comm+"&view=social",contentDrafts,{status:"planned",plannedDate:range},"plannedDate",r=>event(r._id,r.title,r.plannedDate,(channels.find(c=>c.id===r.channel)?.name||r.channel)+" · manual plan",comm+"&view=social&item="+encodeURIComponent(r._id)+"#sales-detail",r.plannedTime||""),includeEvents,["title","plannedDate","plannedTime","channel"]),
 group("social-scheduled","Scheduled social posts",comm+"&view=social",contentDrafts,{status:"scheduled","schedule.at":instantRange(w)},"schedule.at",r=>{const d=new Date(r.schedule!.at);return event(r._id,r.title,ukDate(d),r.channel+" · scheduled, not published",comm+"&view=social&item="+encodeURIComponent(r._id)+"#sales-detail",time(d));},includeEvents,["title","channel","schedule.at"]),
 group("email-scheduled","Authorised email campaign windows",comm+"&view=campaigns&kind=scheduled",newsletterCampaigns,{status:"reviewed-held","dispatch.state":"queued","dispatch.schedule.enabled":true,"dispatch.schedule.notBefore":instantRange(w,true)},"dispatch.schedule.notBefore",r=>{const d=new Date(r.dispatch!.schedule!.notBefore);return event(r._id,r.name,ukDate(d),"Queued window opens · delivery not confirmed",comm+"&view=campaigns&kind=scheduled",time(d));},includeEvents,["name","dispatch.schedule.notBefore"]),
 group("email-planned","Planned email campaigns",comm+"&view=campaigns",newsletterCampaigns,{status:{$in:["planned","reviewed-held"]},"dispatch.schedule.enabled":{$ne:true},plannedDate:range},"plannedDate",r=>event(r._id,r.name,r.plannedDate,"Planned or held · not an authorised schedule",comm+"&view=campaigns&item="+encodeURIComponent(r._id)),includeEvents,["name","plannedDate"]),
 ...(permissions.jobs?[group("jobs","Project delivery deadlines","/admin?section=jobs",jobs,{status:{$nin:["completed","cancelled"]},dueDate:range},"dueDate",r=>event(r._id,r.title,r.dueDate,r.status,"/admin?section=jobs&job="+encodeURIComponent(r._id)),includeEvents,["title","dueDate","status"])]:[]),
 ...(permissions.procurement?[group("suppliers","Supplier deadlines","/admin?section=procurement",purchases,{status:{$nin:["received","cancelled"]},dueDate:range},"dueDate",r=>event(r._id,r.description,r.dueDate,r.status,"/admin?section=procurement&job="+encodeURIComponent(r.jobId)),includeEvents,["description","dueDate","status","jobId"])]:[])
 ]);
}
export async function calendarData(view:"today"|"week"|"month"|"overdue"){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const today=ukToday(),end=taskDay(today,view==="month"?29:view==="week"?6:0),groups=await readGroups({start:today,end,overdue:view==="overdue"},true,{jobs:canManageJobs(staff),procurement:canManageProcurement(staff)});
 return {today,end,groups,view};
}
type SummaryGroup=Pick<Group,"id"|"label"|"href"|"state"|"count">;
type Reminder={_id:string;day:string;checkedAt:Date;source:"cron"|"manual";fingerprint:string;due:SummaryGroup[];overdue:SummaryGroup[]};
type Receipt={_id:string;staffId:string;day:string;fingerprint:string;readAt:Date};
const reminders=async()=>(await getDatabase()).collection<Reminder>("creative_hannah_daily_reminders");
const receipts=async()=>(await getDatabase()).collection<Receipt>("creative_hannah_reminder_receipts");
const summarise=(groups:Group[]):SummaryGroup[]=>groups.map(({id,label,href,state,count})=>({id,label,href,state,count}));
export async function refreshReminder(auth?:string){
 const cron=!!auth&&validSchedulerAuth(auth);
 if(process.env.VERCEL_ENV!=="production"||(auth&&!cron)||(!cron&&!await communicationStaff()))throw Error("Forbidden");
 // Owner and manager are the only communication roles, and both may read jobs/procurement.
 const day=ukToday(),c=await reminders(),[due,overdue]=await Promise.all([readGroups({start:day,end:day,overdue:false},false,{jobs:true,procurement:true}),readGroups({start:day,end:day,overdue:true},false,{jobs:true,procurement:true})]);
 const d=summarise(due),o=summarise(overdue),fingerprint=createHash("sha256").update(JSON.stringify([d,o])).digest("hex"),checkedAt=new Date();
 await c.updateOne({_id:day},{$set:{day,checkedAt,source:cron?"cron":"manual",fingerprint,due:d,overdue:o}},{upsert:true});
 if(cron)await (await getDatabase()).collection<{_id:string;checkedAt:Date;status:string}>("creative_hannah_reminder_schedule").updateOne({_id:"daily"},{$set:{checkedAt,status:[...d,...o].some(v=>v.state!=="ok")?"partial":"generated"}},{upsert:true});
 return {status:[...d,...o].some(v=>v.state!=="ok")?"partial":"generated"};
}
export async function reminderData(){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const rows=await (await reminders()).find({}).sort({day:-1}).limit(14).toArray(),latest=rows[0]||null;
 const receipt=latest?await (await receipts()).findOne({_id:staff._id+":"+latest.day,fingerprint:latest.fingerprint}):null;
 const schedule=await (await getDatabase()).collection<{_id:string;checkedAt:Date;status:string}>("creative_hannah_reminder_schedule").findOne({_id:"daily"});
 return {rows,latest,acknowledged:!!receipt,schedule};
}
export async function acknowledgeReminder(day:string,fingerprint:string){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const r=await (await reminders()).findOne({_id:day,fingerprint});if(!r)throw Error("Reminder changed");
 await (await receipts()).updateOne({_id:staff._id+":"+day},{$set:{staffId:staff._id,day,fingerprint,readAt:new Date()}},{upsert:true});
}
export async function calendarAnswer(q:CalendarQuestion):Promise<ManagementSource[]>{
 if(q==="reminder-latest"){const r=(await reminderData()).latest;if(!r)return [{label:"Saved reminder",status:"unavailable",detail:"No saved reminder yet.",items:[{title:"Reminder centre",detail:"Generate a check",href:reminderRoot}]}];return [{label:"Saved reminder · "+r.day,status:[...r.due,...r.overdue].some(v=>v.state!=="ok")?"partial":"ok",detail:"Historical snapshot · "+r.checkedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})+" UK. Scheduled windows do not confirm publication or delivery.",items:[...r.due.map(g=>({title:g.label+" · due",detail:g.count===null?"Unavailable":String(g.count),href:g.href})),...r.overdue.map(g=>({title:g.label+" · earlier date",detail:g.count===null?"Unavailable":String(g.count),href:g.href}))]}];}
 const v=await calendarData(q==="calendar-today"?"today":q==="calendar-week"?"week":"overdue");
 return v.groups.map(g=>({label:g.label,status:g.state,detail:(v.view==="overdue"?"Unresolved earlier dated records; review source status before retrying.":v.today+" to "+v.end+" UK · planned dates or scheduled starts, not completion.")+" Showing up to 12 records.",...(g.count===null?{}:{count:g.count}),items:g.events.slice(0,12).map(e=>({title:e.title,detail:e.day+" "+e.time+" · "+e.detail,href:e.href}))}));
}
