import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,contentDrafts} from "@/lib/creative-communication";
import {emailConversations} from "@/lib/creative-email";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {quotations,proofs} from "@/lib/customer-projects";
import {jobs} from "@/lib/creative-jobs";
import {purchases} from "@/lib/creative-procurement";
import {ukToday} from "@/lib/creative-finance";
import {tasks,taskDay} from "@/lib/hannah-tasks";
import {ukDayStart} from "@/lib/hannah-calendar";
import {googleAnalyticsReport} from "@/lib/google-reporting";
import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {alertsRoot,trafficComparison,type Trend,type AlertQuestion} from "@/lib/hannah-alert-types";
import type {ManagementSource} from "@/lib/hannah-management-questions";
type Alert={key:string;category:"sales"|"operations"|"marketing"|"management";severity:"attention"|"review";title:string;evidence:string;action:string;href:string;count?:number;fingerprint:string};
type Check={key:string;title:string;state:"available"|"unavailable"|"insufficient";detail:string};
type Snapshot={_id:string;day:string;checkedAt:Date;source:"manual"|"cron";alerts:Alert[];checks:Check[];traffic:Trend|null};
type Receipt={_id:string;staffId:string;day:string;key:string;fingerprint:string;at:Date};
const snapshots=async()=>(await getDatabase()).collection<Snapshot>("creative_hannah_smart_alerts");
const receipts=async()=>(await getDatabase()).collection<Receipt>("creative_hannah_alert_receipts");
const comm="/admin?section=communication",taskRoot="/admin?section=assistant&view=tasks",gaHref=comm+"&view=seo&kind=google-analytics";
const fingerprint=(a:Omit<Alert,"fingerprint">)=>({...a,fingerprint:createHash("sha256").update(JSON.stringify(a)).digest("hex")});
type Result={check:Check;alert:Alert|null};
async function checkCount(key:string,category:Alert["category"],severity:Alert["severity"],title:string,detail:string,action:string,href:string,read:()=>Promise<number>):Promise<Result>{
 try{const n=await read(),evidence=n.toLocaleString("en-GB")+" · "+detail;return {check:{key,title,state:"available",detail:evidence},alert:n>0?fingerprint({key,category,severity,title,evidence,action,href,count:n}):null};}
 catch{return {check:{key,title,state:"unavailable",detail:"Source unavailable; no count assumed."},alert:null};}
}
async function checkTraffic(auth?:string):Promise<{check:Check;alert:Alert|null;trend:Trend|null}>{
 const key="traffic",title="Website page-view trend";
 try{
 const r=await googleAnalyticsReport(30,auth);
 if(r.status!=="connected")return {check:{key,title,state:"unavailable",detail:"GA4 report unavailable."},alert:null,trend:null};
 const date=new Date(r.asOf),parts=new Intl.DateTimeFormat("en-GB",{timeZone:r.timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date),g=(k:string)=>parts.find(p=>p.type===k)?.value||"",day=g("year")+"-"+g("month")+"-"+g("day");
 const trend=trafficComparison(day,r.timeZone,r.trend,r.limited||r.partial);
 const evidence=trend.detail+(trend.change===null?"":" "+trend.previous+" → "+trend.recent+" views ("+trend.change.toFixed(1)+"%) · "+trend.previousFrom+"–"+trend.previousTo+" versus "+trend.from+"–"+trend.to+" · "+trend.timezone+".");
 return {check:{key,title,state:trend.state,detail:evidence},trend,alert:trend.state==="available"&&trend.change!==null&&trend.change<=-30?fingerprint({key,category:"marketing",severity:"review",title:"Website traffic decline to review",evidence,action:"Review acquisition channels, indexing and recent site changes. A drop does not establish a cause or a sales decline.",href:gaHref}):null};
 }catch{return {check:{key,title,state:"unavailable",detail:"Trend check could not be completed."},alert:null,trend:null};}
}
export async function refreshSmartAlerts(auth?:string){
 const cron=!!auth&&validSchedulerAuth(auth);
 if(process.env.VERCEL_ENV!=="production"||(auth&&!cron)||(!cron&&!await communicationStaff()))throw Error("Forbidden");
 const today=ukToday(),now=new Date(),old=ukDayStart(taskDay(today,-1)),past={$gte:"2000-01-01",$lt:today},due={$gte:"2000-01-01",$lte:today};
 const [results,traffic]=await Promise.all([Promise.all([
 checkCount("aged-requests","sales","attention","Unreviewed website requests","Still marked new, created before yesterday (UK). This does not prove nobody replied.","Review requirements and recorded correspondence before contacting the customer.",comm+"&view=inbox&status=new",async()=>{const [a,b]=await Promise.all([(await ideaRequests()).countDocuments({status:"new",createdAt:{$lt:old}}),(await orderRequests()).countDocuments({status:"new",createdAt:{$lt:old}})]);return a+b;}),
 checkCount("followups","sales","attention","Customer follow-ups due","Open or waiting conversations with a recorded follow-up date today or earlier.","Check the conversation and prepare an appropriate follow-up; do not assume a reply is missing.",comm+"&view=inbox&kind=conversations&status=due",async()=> (await emailConversations()).countDocuments({status:{$in:["open","waiting"]},followUpDate:due})),
 checkCount("quote-expiry","sales","attention","Quotations expiring or expired","Awaiting customer response and expiry before the end of the next two UK calendar days.","Review terms and response status before following up or renewing.","/admin?section=quotations",async()=> (await quotations()).countDocuments({status:"awaiting",expiresAt:{$lt:ukDayStart(taskDay(today,3))}})),
 checkCount("opportunity-review","sales","review","New website opportunities to qualify","New enquiry or order request records; not confirmed leads or sales.","Qualify each request. Consider a relevant complementary product or service only after confirming customer needs.",comm+"&view=inbox&status=new",async()=>{const [a,b]=await Promise.all([(await ideaRequests()).countDocuments({status:"new"}),(await orderRequests()).countDocuments({status:"new"})]);return a+b;}),
 checkCount("tasks-overdue","management","attention","Overdue management tasks","Active tasks with a deadline before today's UK date.","Review blockers and agree the next action.","/admin?section=assistant&view=tasks&category=overdue",async()=> (await tasks()).countDocuments({status:{$in:["open","in-progress","blocked"]},dueDate:past})),
 checkCount("tasks-blocked","management","attention","Blocked management tasks","Tasks currently marked blocked.","Review progress notes and resolve dependencies.",taskRoot+"&category=blocked",async()=> (await tasks()).countDocuments({status:"blocked"})),
 checkCount("jobs-overdue","operations","attention","Overdue project deadlines","Incomplete jobs with an earlier due date.","Confirm actual progress before making delivery commitments.","/admin?section=jobs&status=overdue",async()=> (await jobs()).countDocuments({status:{$nin:["completed","cancelled"]},dueDate:past})),
 checkCount("suppliers-overdue","operations","attention","Overdue supplier commitments","Open supplier records with earlier due dates.","Verify supplier status and revised timeline.","/admin?section=procurement",async()=> (await purchases()).countDocuments({status:{$nin:["received","cancelled"]},dueDate:past})),
 checkCount("artwork","operations","review","Artwork awaiting approval","Proof records currently marked awaiting.","Confirm approval before production.","/admin?section=designs&status=awaiting",async()=> (await proofs()).countDocuments({status:"awaiting"})),
 checkCount("posts","marketing","review","Planned posts due","Manual publishing plans due today or earlier.","Review the content and channel. Do not publish or retry automatically.",comm+"&view=social&status=due",async()=> (await contentDrafts()).countDocuments({status:"planned",plannedDate:due})),
 checkCount("publishing","marketing","attention","Publishing attempts need review","Publishing or publication-uncertain social records; ongoing attempts may still complete.","Check provider status before retrying, to prevent duplicate posts.",comm+"&view=social",async()=> (await contentDrafts()).countDocuments({status:{$in:["publishing","publication-uncertain"]}}))
 ]),checkTraffic(auth)]);
 const checks=[...results.map(r=>r.check),traffic.check],alerts=[...results.flatMap(r=>r.alert?[r.alert]:[]),...(traffic.alert?[traffic.alert]:[])].sort((a,b)=>Number(b.severity==="attention")-Number(a.severity==="attention"));
 const doc:Snapshot={_id:today,day:today,checkedAt:now,source:cron?"cron":"manual",alerts,checks,traffic:traffic.trend};
 await (await snapshots()).replaceOne({_id:today},doc,{upsert:true});
 return {status:checks.some(c=>c.state==="unavailable")?"partial":"generated",alerts:alerts.length};
}
export async function smartAlertData(){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const latest=await (await snapshots()).findOne({},{sort:{day:-1}}),read=latest?await (await receipts()).find({staffId:staff._id,day:latest.day}).toArray():[];
 const alerts=(latest?.alerts||[]).map(a=>({...a,acknowledged:read.some(r=>r.key===a.key&&r.fingerprint===a.fingerprint)}));
 return {latest,alerts,unread:alerts.filter(a=>!a.acknowledged).length};
}
export async function acknowledgeSmartAlert(day:string,key:string,hash:string){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const row=await (await snapshots()).findOne({_id:day});if(!row?.alerts.some(a=>a.key===key&&a.fingerprint===hash))throw Error("Alert changed");
 await (await receipts()).updateOne({_id:staff._id+":"+day+":"+key},{$set:{staffId:staff._id,day,key,fingerprint:hash,at:new Date()}},{upsert:true});
}
export async function smartAlertAnswer(q:AlertQuestion):Promise<ManagementSource[]>{
 const d=await smartAlertData(),r=d.latest;
 if(!r)return [{label:"Smart alerts",status:"unavailable",detail:"No saved smart alert check yet. Generate one in the alert centre.",items:[{title:"Smart alerts",detail:"Open workspace",href:alertsRoot}]}];
 const stamp="Saved "+r.checkedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})+" UK; not a fresh query.";
 if(q==="alerts-traffic"){const c=r.checks.find(v=>v.key==="traffic");return [{label:"Website traffic trend",status:c?.state==="available"?"ok":c?.state==="insufficient"?"limited":"unavailable",detail:stamp+" "+(c?.detail||"No check available."),items:[{title:"Review GA4",detail:"Page views are not unique users or sales.",href:gaHref}]}];}
 const alerts=d.alerts.filter(a=>q!=="alerts-sales"||a.category==="sales"),checks=q==="alerts-sales"?r.checks.filter(c=>["aged-requests","followups","quote-expiry","opportunity-review"].includes(c.key)):r.checks;
 return [{label:"Saved smart alerts",status:checks.some(c=>c.state==="unavailable")?"partial":"ok",detail:stamp+" "+alerts.filter(a=>!a.acknowledged).length+" unacknowledged. Acknowledgement does not resolve underlying work. "+checks.filter(c=>c.state==="unavailable").length+" sources unavailable.",count:alerts.length,items:alerts.map(a=>({title:a.title,detail:a.evidence+" "+a.action+(a.acknowledged?" · Acknowledged":""),href:a.href}))}];
}
