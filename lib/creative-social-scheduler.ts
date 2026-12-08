import "server-only";
import {randomUUID} from "node:crypto";
import {contentDrafts,scheduledCommunicationStaff,type ContentDraft} from "@/lib/creative-communication";
import {prepareSocialPublication,socialPublishEnabled,socialPublishIssue} from "@/lib/creative-social-publish";
export function socialScheduleEnabled(){return socialPublishEnabled()&&process.env.CREATIVE_META_SCHEDULE_ENABLED==="true"&&(process.env.NEWSLETTER_CRON_SECRET?.trim().length||0)>=32;}
const local=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
/** Reject nonexistent and ambiguous UK wall times; do not silently choose a DST offset. */
export function ukScheduleTime(date:string,time:string):Date|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const base=new Date(date+"T"+time+":00Z");
 if(!Number.isFinite(base.getTime())||base.toISOString().slice(0,16)!==date+"T"+time)return null;
 const matches=[-60,0,60].map(m=>new Date(base.getTime()+m*60000)).filter(d=>{const p=Object.fromEntries(local.formatToParts(d).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day===date&&p.hour+":"+p.minute===time;});
 return matches.length===1?matches[0]:null;
}
export async function runScheduledSocialPost(){
 if(!socialScheduleEnabled())return {status:"disabled"};
 const col=await contentDrafts(),now=new Date();
 // Return missed posts to manual planning, never publish an unexpectedly late post.
 const expired=await col.updateMany({status:"scheduled","schedule.expiresAt":{$lte:now}},{$set:{status:"planned",publicationIssue:"Scheduled window expired without sending. Choose a new time.",updatedAt:now},$unset:{schedule:""},$inc:{revision:1}});
 const d=await col.findOne({status:"scheduled","schedule.at":{$lte:now},"schedule.expiresAt":{$gt:now}},{sort:{"schedule.at":1,_id:1}});
 if(!d||!d.schedule)return {status:"no-due-post",expired:expired.modifiedCount};
 const schedule=d.schedule,attempt=randomUUID();
 const claim=await col.updateOne({_id:d._id,revision:d.revision,status:"scheduled","schedule.at":{$lte:now},"schedule.expiresAt":{$gt:now}},{$set:{status:"publishing",publicationStartedAt:now,publicationAttemptId:attempt,updatedAt:now,updatedBy:schedule.by},$inc:{revision:1}});
 if(claim.modifiedCount!==1)return {status:"already-claimed",expired:expired.modifiedCount};
 const filter={_id:d._id,status:"publishing" as const,publicationAttemptId:attempt};
 async function release(issue:string){await col.updateOne(filter,{$set:{status:"planned",publicationIssue:issue,updatedAt:new Date()},$unset:{schedule:"",publicationAttemptId:"",publicationStartedAt:""},$inc:{revision:1}});}
 let publish:()=>Promise<string>;
 try{
  if(!await scheduledCommunicationStaff(schedule.by)||socialPublishIssue(d))throw Error("invalid");
  publish=await prepareSocialPublication(d,schedule.by);
  if(!socialScheduleEnabled()||!await scheduledCommunicationStaff(schedule.by)||Date.now()>=schedule.expiresAt.getTime())throw Error("expired");
 }catch{await release("Scheduled post was not sent. Check staff access, account connection and image requirements, then reschedule.");return {status:"preparation-failed",expired:expired.modifiedCount};}
 try{
  const providerPostId=await publish();
  const r=await col.updateOne(filter,{$set:{status:"published-api",providerPostId,publishedAt:new Date(),updatedAt:new Date()},$unset:{publicationIssue:""},$inc:{revision:1}});
  if(r.modifiedCount!==1)return {status:"publication-uncertain",expired:expired.modifiedCount};
  return {status:"published",expired:expired.modifiedCount};
 }catch{
  await col.updateOne(filter,{$set:{status:"publication-uncertain",publicationIssue:"Scheduled publication could not be confirmed. Check the actual platform before posting again.",updatedAt:new Date()},$inc:{revision:1}});
  return {status:"publication-uncertain",expired:expired.modifiedCount};
 }
}
