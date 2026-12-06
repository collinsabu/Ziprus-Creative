import "server-only";
import {createHash,timingSafeEqual} from "node:crypto";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {campaignDeliveryEnabled,campaignManualLiveEnabled,dispatchCampaignOne} from "@/lib/marketing-campaign-delivery";
import {ukToday} from "@/lib/creative-finance";
const secret=()=>process.env.NEWSLETTER_CRON_SECRET?.trim()||"";
export function schedulerSecretConfigured(){return secret().length>=32;}
export function campaignSchedulingEnabled(){return campaignDeliveryEnabled()&&process.env.NEWSLETTER_SCHEDULE_ENABLED==="true"&&secret().length>=32;}
export function validSchedulerAuth(header:string|null){
 if(secret().length<32||!header||!header.startsWith("Bearer ")||header.length>1024)return false;
 const digest=(v:string)=>createHash("sha256").update(v).digest();
 return timingSafeEqual(digest(header.slice(7)),digest(secret()));
}
// ISO UTC times selected explicitly; no browser timezone conversion or DST ambiguity.
export function scheduleWindow(start:string,end:string,now=new Date()){
 const pattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
 if(!pattern.test(start)||!pattern.test(end))return null;
 const a=new Date(start+":00Z"),b=new Date(end+":00Z");
 if(!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||a.toISOString().slice(0,16)!==start||b.toISOString().slice(0,16)!==end)return null;
 if(a.getTime()<now.getTime()+60000||a.getTime()>now.getTime()+30*86400000||b<=a||b.getTime()-a.getTime()>7*86400000)return null;
 return {notBefore:a.toISOString(),notAfter:b.toISOString()};
}
function approvedQueueModes(){return campaignManualLiveEnabled()?[{"dispatch.pilot":true,"dispatch.live":{$ne:true}},{"dispatch.live":true,"dispatch.pilot":{$ne:true}}]:[{"dispatch.pilot":true,"dispatch.live":{$ne:true}}];}
export async function setCampaignSchedule(id:string,revision:number,staffId:string,start:string,end:string){
 if(!campaignSchedulingEnabled())return "disabled";
 const window=scheduleWindow(start,end);if(!window)return "invalid-window";
 const col=await newsletterCampaigns();
 const result=await col.updateOne({_id:id,revision,status:"reviewed-held",$or:approvedQueueModes(),"dispatch.revision":revision,"dispatch.state":"queued","dispatch.schedule.enabled":{$ne:true},$and:[{"dispatch.recipients":{$elemMatch:{state:"queued"}}},{"dispatch.recipients":{$not:{$elemMatch:{state:{$in:["sending","uncertain"]}}}}}]},{$set:{"dispatch.schedule":{...window,enabled:true,authorisedBy:staffId,authorisedAt:new Date()},updatedAt:new Date(),updatedBy:staffId}});
 return result.modifiedCount===1?"scheduled":"blocked";
}
export async function stopCampaignSchedule(id:string,revision:number,staffId:string){
 const result=await (await newsletterCampaigns()).updateOne({_id:id,revision,"dispatch.schedule.enabled":true},{$set:{"dispatch.schedule.enabled":false,updatedAt:new Date(),updatedBy:staffId}});
 return result.modifiedCount===1?"schedule-stopped":"blocked";
}
export async function runScheduledCampaign(){
 if(!campaignSchedulingEnabled())return {status:"disabled"};
 const due=await findDueScheduledCampaign();
 if(!due)return {status:"no-due-campaign"};
 const status=await dispatchCampaignOne(due._id,due.revision,"campaign-scheduler",true);
 return {status};
}

/** Shared read-only due selector; diagnostic callers never dispatch. */
export async function findDueScheduledCampaign(){
 const now=new Date().toISOString(),col=await newsletterCampaigns();
 return col.findOne({status:"reviewed-held","dispatch.state":"queued","dispatch.schedule.enabled":true,"dispatch.schedule.notBefore":{$lte:now},"dispatch.schedule.notAfter":{$gt:now},$and:[{$or:approvedQueueModes()},{$or:[{plannedDate:""},{plannedDate:{$lte:ukToday()}}]},{"dispatch.recipients":{$elemMatch:{state:"queued"}}},{"dispatch.recipients":{$not:{$elemMatch:{state:{$in:["sending","uncertain"]}}}}}]},{sort:{"dispatch.schedule.notBefore":1,_id:1},projection:{_id:1,revision:1}});
}
