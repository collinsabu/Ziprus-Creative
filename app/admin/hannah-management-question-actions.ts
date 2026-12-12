"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {mailboxAccounts} from "@/lib/creative-mailbox-config";
import {readTodaysInbox} from "@/lib/creative-mailbox";
import {emailConversations,channelFilter,type EmailConversation} from "@/lib/creative-email";
import {quotations,gbp} from "@/lib/customer-projects";
import {reviewEmail} from "@/lib/hannah-email-review";
import {ukToday} from "@/lib/creative-finance";
import {googleAnalyticsDay,googleAnalyticsHelp} from "@/lib/google-reporting";
import {seoManagementSources} from "@/lib/hannah-seo-intelligence";
import {parseManagementQuestion,classifyManagementQuestion,isMarketingQuestion,isSeoQuestion,type ManagementAnswer,type ManagementQuestion,type ManagementSource} from "@/lib/hannah-management-questions";
import {extendedManagementSources} from "@/lib/hannah-extended-questions";
import {isExtendedQuestion} from "@/lib/hannah-management-questions";
import {actionAnswer} from "@/lib/hannah-action-proposals";
import {isActionQuestion} from "@/lib/hannah-action-types";
import {smartAlertAnswer} from "@/lib/hannah-smart-alerts";
import {isAlertQuestion} from "@/lib/hannah-alert-types";
import {reportAnswer} from "@/lib/hannah-business-reports";
import {isReportQuestion} from "@/lib/hannah-report-types";
import {calendarAnswer} from "@/lib/hannah-calendar";
import {isCalendarQuestion} from "@/lib/hannah-calendar-types";
import {taskAnswer} from "@/lib/hannah-tasks";
import {isTaskQuestion} from "@/lib/hannah-task-types";
import {memoryAnswer} from "@/lib/hannah-business-memory";
import {type MemoryKind} from "@/lib/hannah-memory-types";
import {liveMarketingSources} from "@/lib/hannah-live-marketing";
const root="/admin?section=communication&view=inbox";
const unavailable=(label:string):ManagementSource=>({label,status:"unavailable",detail:"Source unavailable. No count assumed.",items:[]});

async function mailboxSources(staffId:string,today:string,question:ManagementQuestion):Promise<ManagementSource[]>{
 if(!await throttle("creative-mailbox-user:"+staffId))return [{label:"Live inboxes",status:"limited",detail:"Mailbox request limit reached.",items:[]}];
 return Promise.all(mailboxAccounts().map(async account=>{
  const label=account.address;
  if(!account.configured)return {label,status:"not-configured",detail:"Mailbox is not configured.",items:[]} as ManagementSource;
  try{
   if(!await throttle("creative-mailbox-"+account.key))return {label,status:"limited",detail:"Mailbox request limit reached.",items:[]} as ManagementSource;
   const result=await readTodaysInbox(account.key,today);
   const reviewed=result.headers.map(h=>({h,review:reviewEmail(h.subject,"",false)}));
   const relevant=question==="urgent"?reviewed.filter(r=>r.review.signals.length>0):question==="opportunities"?reviewed.filter(r=>r.review.opportunity.startsWith("Possible")):question==="priorities"?reviewed.filter(r=>r.review.signals.length>0||r.review.opportunity.startsWith("Possible")):reviewed;
   return {label,status:result.partial?"partial":"ok",count:relevant.length,detail:(result.partial?"At least ":"")+result.headers.length+" messages currently in Inbox received today (UK). "+(question==="today"?"":"Subject-line signals only; confirm by reading the message. ")+(result.partial?"Search capped at 150 recent candidate headers or incomplete fetch. ":"")+"Showing up to 15 matching messages; excludes moved/deleted messages and other folders.",items:relevant.slice(0,15).map(({h,review})=>({title:h.subject,detail:h.sender+" · "+(h.seen?"Read":"Unread")+" · "+(h.receivedAt?new Date(h.receivedAt).toLocaleTimeString("en-GB",{timeZone:"Europe/London",hour:"2-digit",minute:"2-digit"}):"Time unavailable")+(question==="today"?"":" · "+review.category),href:root+"&kind=mailbox"}))} as ManagementSource;
  }catch{return unavailable(label);}
 }));
}
async function followUps(today:string):Promise<ManagementSource>{
 const label="Recorded customer email follow-ups";
 try{
  const col=await emailConversations(),filter={...channelFilter("email"),status:{$in:["open","waiting"] as EmailConversation["status"][]},followUpDate:{$gte:"2000-01-01",$lte:today}};
  const [count,rows]=await Promise.all([col.countDocuments(filter),col.find(filter,{projection:{_id:1,subject:1,name:1,email:1,followUpDate:1,followUpNote:1}}).sort({followUpDate:1,_id:1}).limit(15).toArray()]);
  return {label,status:"ok",count,detail:"Open or waiting internal email conversations with an explicitly recorded follow-up date due today or earlier. Showing up to 15.",items:rows.map(r=>({title:r.subject,detail:(r.name||r.email)+" · Due "+r.followUpDate+(r.followUpNote?" · "+r.followUpNote:""),href:root+"&kind=email&item="+encodeURIComponent(r._id)+"#email-thread"}))};
 }catch{return unavailable(label);}
}
async function quoteSources():Promise<ManagementSource[]>{
 const now=new Date();
 return Promise.all(([
  {label:"Draft quotations to review",filter:{status:"draft" as const},detail:"Existing drafts, not yet issued. Review scope, price and expiry."},
  {label:"Quotations awaiting customer response",filter:{status:"awaiting" as const,expiresAt:{$gt:now}},detail:"Issued, unexpired quotations awaiting customer response; not customers waiting for an initial quote."},
  {label:"Expired quotations awaiting response",filter:{status:"awaiting" as const,expiresAt:{$lte:now}},detail:"Review before contacting customers; no automatic renewal."}
 ]).map(async item=>{
  try{
   const col=await quotations();const [count,rows]=await Promise.all([col.countDocuments(item.filter),col.find(item.filter,{projection:{_id:1,title:1,reference:1,totalPence:1,expiresAt:1}}).sort({updatedAt:-1,_id:1}).limit(10).toArray()]);
   return {label:item.label,status:"ok",count,detail:item.detail+" Showing up to 10.",items:rows.map(r=>({title:r.title,detail:r.reference+" · "+gbp(r.totalPence)+" · Expiry "+r.expiresAt.toLocaleDateString("en-GB",{timeZone:"Europe/London"}),href:"/admin?section=quotations&item="+encodeURIComponent(r._id)}))} as ManagementSource;
  }catch{return unavailable(item.label);}
 }));
}
async function websiteDay(day:"today"|"yesterday"):Promise<ManagementSource[]>{
 const href="/admin?section=communication&view=seo&kind=google-analytics",r=await googleAnalyticsDay(day);
 if(r.status==="unavailable")return [{label:"Google Analytics · "+day,status:"unavailable",detail:googleAnalyticsHelp[r.reason]+" No figure assumed.",items:[]}];
 const timing=(r.date||"No dated row returned")+" · "+(r.timezone||"GA4 property timezone unavailable")+" · retrieved "+new Date(r.asOf).toLocaleString("en-GB",{timeZone:"Europe/London"})+" UK. "+(day==="today"?"Today is incomplete and GA4 data may be delayed. ":"Recent GA4 data may still change. ")+(r.limited?"Provider indicates reporting limitations. ":"");
 return [{label:"Website page views · "+day,status:r.views===null?"unavailable":r.limited?"partial":"ok",...(r.views!==null&&!r.limited?{count:r.views}:{}),detail:timing+(r.views===null?"No usable page-view value returned; not assumed zero.":(r.limited?"Reported views: "+r.views.toLocaleString("en-GB")+". ":"")+"Page views include repeat views and are not unique people."),items:[{title:"Sessions",detail:r.sessions===null?"Unavailable":r.sessions.toLocaleString("en-GB"),href},{title:"Active users",detail:r.users===null?"Unavailable":r.users.toLocaleString("en-GB"),href}]}];
}
export async function askManagementQuestion(_previous:ManagementAnswer,form:FormData):Promise<ManagementAnswer>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const raw=form.get("customQuestion");
 const custom=typeof raw==="string"?raw.trim():"";
 const question=custom?classifyManagementQuestion(custom):parseManagementQuestion(form.get("question"));
 if(!question)return {status:custom?"unsupported":"invalid"};
 try{
  if(!await throttle("hannah-management:"+staff._id))return {status:"limited"};
  const today=ukToday();
  if(question==="website-today"||question==="website-yesterday")return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await websiteDay(question==="website-today"?"today":"yesterday")};
  if(isActionQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await actionAnswer(question)};
  if(isAlertQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await smartAlertAnswer(question)};
  if(isReportQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await reportAnswer(question)};
  if(isCalendarQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await calendarAnswer(question)};
  if(isTaskQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await taskAnswer(question)};
  if(question.startsWith("memory-")){
   const kinds:Partial<Record<ManagementQuestion,MemoryKind>>={"memory-objectives":"objective","memory-decisions":"decision","memory-priorities":"priority","memory-policies":"policy","memory-brand":"brand","memory-strategy":"strategy"};
   return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await memoryAnswer(kinds[question])};
  }
  if(isExtendedQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await extendedManagementSources(question)};
  if(isSeoQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await seoManagementSources(question)};
  if(isMarketingQuestion(question))return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:await liveMarketingSources(question)};
  const results=await Promise.all([
   ["today","urgent","opportunities","priorities"].includes(question)?mailboxSources(staff._id,today,question):Promise.resolve([]),
   ["followups","priorities"].includes(question)?followUps(today).then(x=>[x]):Promise.resolve([]),
   ["quotations","priorities"].includes(question)?quoteSources():Promise.resolve([])
  ]);
  return {status:"ok",question,ukDate:today,asOf:new Date().toISOString(),sources:results.flat()};
 }catch{return {status:"unavailable"};}
}
