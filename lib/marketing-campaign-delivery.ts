import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {newsletterCampaigns,type NewsletterCampaign,type CampaignRecipient} from "@/lib/creative-newsletter";
import {newsletterReadiness,eligibleNewsletterFilter,unsubscribeToken} from "@/lib/newsletter-consent";
import {subscribers} from "@/lib/blog-settings";
import {marketingOrigin} from "@/lib/creative-marketing";
import {audienceContactFilter,eligibleAudienceEmails,marketingContacts} from "@/lib/marketing-contacts";
import {eligiblePilotRecipients,pilotRecipients} from "@/lib/marketing-pilot";
import {resolveSelection,selectionIncludes} from "@/lib/newsletter-studio";
import {parseCampaignAudience} from "@/lib/marketing-contact-types";
import {campaignTests} from "@/lib/marketing-test-delivery";
import {newsletterRenderCheck,renderCampaignDelivery} from "@/lib/newsletter-render";
import {ukToday} from "@/lib/creative-finance";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
export const campaignPilotLimit=1;
export const campaignManualLiveLimit=1000;
export function campaignDailyLimit(){const raw=process.env.NEWSLETTER_DAILY_SEND_LIMIT?.trim();const n=Number(raw||100);return Number.isSafeInteger(n)&&n>=1?n:100;}
export function campaignManualLiveEnabled(){return campaignDeliveryEnabled()&&process.env.NEWSLETTER_MANUAL_LIVE_ENABLED==="true";}
export function campaignDeliveryEnabled(){
 const sender=process.env.NEWSLETTER_EMAIL_FROM?.trim()||"";
 return process.env.NEWSLETTER_CAMPAIGN_SEND_ENABLED==="true"&&marketingWebhookConfigured()&&process.env.NEWSLETTER_DELIVERY_CHECKS_CONFIRMED==="true"&&newsletterReadiness().verificationReady&&marketingOrigin()==="https://zipruscreative.co.uk"&&/^(?:[a-z0-9._+-]+@zipruscreative\.co\.uk|[a-z0-9 .&_-]+ <[a-z0-9._+-]+@zipruscreative\.co\.uk>)$/i.test(sender);
}
const safeEmail=(v:string)=>v.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)&&!/[\x00-\x1f\x7f]/.test(v);
export async function reviewCampaignAudience(c:NewsletterCampaign){
 const a=parseCampaignAudience(c.audience??"all");
 if(!a||c.status!=="reviewed-held"||c.review?.revision!==c.revision||(c.review.audience??"all")!==a||c.dispatch||newsletterRenderCheck(c).length)return null;
 const live=campaignManualLiveEnabled();
 const cap=Math.min(live?campaignManualLiveLimit:campaignPilotLimit,c.review.maxRecipients);
 if(!Number.isSafeInteger(cap)||cap<1)return null;
 const emails=live?(c.selection?await resolveSelection(c.selection,cap+1):await eligibleAudienceEmails(a,cap+1)):await eligiblePilotRecipients(a);
 return {audience:a,cap,emails,live,overflow:(live&&emails.length>cap)||emails.some(e=>!safeEmail(e))};
}
export async function approveCampaignQueue(c:NewsletterCampaign,staffId:string,expectedHash:string,selectedEmail:string){
 const review=await reviewCampaignAudience(c);
 if(!review||review.overflow||!review.emails.length||audienceHash(review.emails)!==expectedHash||(review.live?selectedEmail!=="__all__":!review.emails.includes(selectedEmail)))return "changed" as const;
 if(!review.live){const test=await (await campaignTests()).findOne({campaignId:c._id,revision:c.revision,state:"accepted"});if(!test)return "test-required" as const;}
 const now=new Date(),recipients:CampaignRecipient[]=(review.live?review.emails:[selectedEmail]).map(email=>({email,state:"queued"}));
 const r=await (await newsletterCampaigns()).updateOne({_id:c._id,revision:c.revision,status:"reviewed-held",dispatch:{$exists:false}},{$set:{dispatch:{...(review.live?{live:true}:{pilot:true}),revision:c.revision,audience:review.audience,approvedAt:now,approvedBy:staffId,state:"queued",recipients},updatedAt:now,updatedBy:staffId}});
 return r.modifiedCount===1?"queued" as const:"changed" as const;
}
export function audienceHash(emails:string[]){return createHash("sha256").update(JSON.stringify(emails)).digest("hex");}
async function reserveQuota(live:boolean){
 const col=(await getDatabase()).collection<{_id:string;count:number}>("newsletter_limits");
 const id="campaign-pilot:"+ukToday();
 const limit=live?campaignDailyLimit():2;
 await col.updateOne({_id:id},{$setOnInsert:{count:0}},{upsert:true});
 const r=await col.findOneAndUpdate({_id:id,count:{$lt:limit}},{$inc:{count:1}},{returnDocument:"after"});
 return !!r;
}
export async function dispatchCampaignOne(id:string,revision:number,staffId:string,scheduled=false){
 if(!campaignDeliveryEnabled())return "disabled" as const;
 const col=await newsletterCampaigns(),c=await col.findOne({_id:id,revision,status:"reviewed-held","dispatch.revision":revision,"dispatch.state":"queued"});
 if(!c?.dispatch)return "blocked" as const;
 const pilot=c.dispatch.pilot===true&&c.dispatch.live!==true,live=c.dispatch.live===true&&c.dispatch.pilot!==true;
 if((!pilot&&!live)||(pilot&&c.dispatch.recipients.length!==1)||(live&&(!campaignManualLiveEnabled()||c.dispatch.recipients.length<1||c.dispatch.recipients.length>campaignManualLiveLimit))||(scheduled?(!c.dispatch.schedule?.enabled||c.dispatch.schedule.notBefore>new Date().toISOString()||c.dispatch.schedule.notAfter<=new Date().toISOString()):c.dispatch.schedule?.enabled)||c.dispatch.recipients.some(r=>r.state==="sending"||r.state==="uncertain"))return "blocked" as const;
 if(c.plannedDate&&c.plannedDate>ukToday())return "too-early" as const;
 const recipient=c.dispatch.recipients.find(r=>r.state==="queued");
 if(!recipient)return "complete" as const;
 if(pilot&&!(await pilotRecipients()).includes(recipient.email))return "blocked" as const;
 if(!await reserveQuota(live))return "quota" as const;
 const email=recipient.email,now=new Date();
 // One active claim per campaign; concurrent requests cannot claim a different recipient.
 const scheduledFilter=scheduled?{"dispatch.schedule.enabled":true,"dispatch.schedule.notBefore":{$lte:now.toISOString()},"dispatch.schedule.notAfter":{$gt:now.toISOString()}}:{"dispatch.schedule.enabled":{$ne:true}};
 const claimed=await col.updateOne({_id:id,revision,status:"reviewed-held",...(pilot?{"dispatch.pilot":true,"dispatch.live":{$ne:true}}:{"dispatch.live":true,"dispatch.pilot":{$ne:true}}),"dispatch.state":"queued",...scheduledFilter,$and:[{"dispatch.recipients":{$elemMatch:{email,state:"queued"}}},{"dispatch.recipients":{$not:{$elemMatch:{state:{$in:["sending","uncertain"]}}}}}]},{$set:{"dispatch.recipients.$[r].state":"sending","dispatch.recipients.$[r].at":now,updatedAt:now,updatedBy:staffId}},{arrayFilters:[{"r.email":email,"r.state":"queued"}]});
 if(!claimed.modifiedCount)return "blocked" as const;
 const filter={_id:id,revision,"dispatch.recipients":{$elemMatch:{email,state:"sending"}}};
 async function finish(state:CampaignRecipient["state"],providerId?:string){
  const result=await col.updateOne(filter,{$set:{"dispatch.recipients.$.state":state,"dispatch.recipients.$.at":new Date(),...(providerId?{"dispatch.recipients.$.providerId":providerId}:{}),...(state==="uncertain"?{"dispatch.state":"paused" as const}:{}),updatedAt:new Date(),updatedBy:staffId}});
  if(result.modifiedCount!==1)throw Error("Attempt outcome not persisted");
  if(state!=="uncertain")await col.updateOne({_id:id,revision,"dispatch.state":"queued","dispatch.recipients":{$not:{$elemMatch:{state:{$in:["queued","sending","uncertain"]}}}}},{$set:{"dispatch.state":"complete",updatedAt:new Date()}});
 }
 try{
  // Recheck current group and consent immediately before every individual provider call.
  if(c.selection?!await selectionIncludes(c.selection,email):c.dispatch.audience!=="all"&&!await (await marketingContacts()).findOne({_id:email,...audienceContactFilter(c.dispatch.audience)},{projection:{_id:1}})){await finish("skipped");return "skipped" as const;}
  const sub=await (await subscribers()).findOne({...eligibleNewsletterFilter(),_id:email},{projection:{_id:1,unsubscribeId:1}});
  const token=sub?unsubscribeToken(sub):null;
  if(!token||!safeEmail(email)){await finish("skipped");return "skipped" as const;}
  const content=renderCampaignDelivery(c,token);
  if(!campaignDeliveryEnabled()||(scheduled&&process.env.NEWSLETTER_SCHEDULE_ENABLED!=="true")||(pilot&&!(await pilotRecipients()).includes(email))||(live&&!campaignManualLiveEnabled())){await finish("skipped");return "skipped" as const;}
  const key=createHash("sha256").update(id+":"+revision+":"+email).digest("hex");
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.NEWSLETTER_RESEND_API_KEY,"Idempotency-Key":"creative-campaign-"+key},body:JSON.stringify({from:process.env.NEWSLETTER_EMAIL_FROM,to:[email],subject:content.subject,html:content.html,text:content.text,headers:{"List-Unsubscribe":"<"+marketingOrigin()+"/api/newsletter/one-click?token="+token+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"},tags:[{name:"category",value:"creative_marketing_campaign"},{name:"campaign",value:id},{name:"revision",value:String(revision)}]}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("Provider acceptance unconfirmed");
  const data=await response.json(),providerId=typeof data?.id==="string"?data.id.slice(0,150):"";
  if(!/^[0-9a-f-]{36}$/i.test(providerId))throw Error("Invalid provider id");
  await finish("accepted",providerId);return "accepted" as const;
 }catch{await finish("uncertain").catch(()=>{});return "uncertain" as const;}
}
export async function cancelCampaignQueue(id:string,revision:number,staffId:string){
 const r=await (await newsletterCampaigns()).updateOne({_id:id,revision,"dispatch.state":{$in:["queued","paused"]},"dispatch.recipients":{$not:{$elemMatch:{state:"sending"}}}},{$set:{"dispatch.state":"cancelled",updatedAt:new Date(),updatedBy:staffId}});
 return r.modifiedCount===1;
}
