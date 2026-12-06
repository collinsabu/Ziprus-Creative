import "server-only";
import {newsletterCampaigns,type NewsletterCampaign,type CampaignDispatch} from "@/lib/creative-newsletter";
import {campaignManualLiveEnabled,campaignManualLiveLimit,audienceHash,dispatchCampaignOne} from "@/lib/marketing-campaign-delivery";
import {campaignSchedulingEnabled,scheduleWindow} from "@/lib/marketing-campaign-scheduler";
import {parseCampaignAudience} from "@/lib/marketing-contact-types";
import {resolveSelection} from "@/lib/newsletter-studio";
import {eligibleAudienceEmails} from "@/lib/marketing-contacts";
import {newsletterRenderCheck,renderNewsletterTest} from "@/lib/newsletter-render";
export async function quickCampaignReview(c:NewsletterCampaign){
 const audience=parseCampaignAudience(c.audience??"all");
 if(!campaignManualLiveEnabled()||!audience||c.dispatch||!["draft","planned","reviewed-held"].includes(c.status)||newsletterRenderCheck(c).length)return null;
 const cap=Math.min(c.status==="reviewed-held"?c.review?.maxRecipients||0:campaignManualLiveLimit,campaignManualLiveLimit);
 if(!Number.isSafeInteger(cap)||cap<1)return null;
 const emails=c.selection?await resolveSelection(c.selection,cap+1):await eligibleAudienceEmails(audience,cap+1);
 return {audience,cap,emails,overflow:emails.length>cap||emails.some(e=>e.length>254||!/^\S+@\S+\.\S+$/.test(e)||/[\x00-\x1f\x7f<>]/.test(e))};
}
export async function quickLaunchCampaign(c:NewsletterCampaign,staffId:string,hash:string,mode:"now"|"schedule",start:string){
 if(!campaignSchedulingEnabled())return "disabled";
 const review=await quickCampaignReview(c);
 if(!review||review.overflow||!review.emails.length||audienceHash(review.emails)!==hash)return "changed";
 const rendered=renderNewsletterTest(c);if(!rendered.html||!rendered.text)return "invalid";
 const now=new Date(),revision=c.revision+1;
 const endForStart=(t:number)=>new Date(t+7*86400000).toISOString().slice(0,16);
 const scheduledStart=new Date(start+":00Z");
 const window=mode==="now"?{notBefore:now.toISOString(),notAfter:new Date(now.getTime()+7*86400000).toISOString()}:Number.isFinite(scheduledStart.getTime())?scheduleWindow(start,endForStart(scheduledStart.getTime()),now):null;
 if(!window)return "invalid-window";
 const dispatch:CampaignDispatch={live:true,revision,audience:review.audience,approvedAt:now,approvedBy:staffId,state:"queued",recipients:review.emails.map(email=>({email,state:"queued"})),schedule:{...window,enabled:true,authorisedBy:staffId,authorisedAt:now}};
 const r=await (await newsletterCampaigns()).updateOne({_id:c._id,revision:c.revision,status:c.status,dispatch:{$exists:false}},{$set:{status:"reviewed-held",plannedDate:"",revision,review:{audience:review.audience,revision,eligibleAtReview:review.emails.length,reviewedAt:now,reviewedBy:staffId,maxRecipients:review.cap,mode:"held"},dispatch,updatedAt:now,updatedBy:staffId},$push:{history:{$each:[{kind:"reviewed",at:now,by:staffId,revision,eligibleCount:review.emails.length,note:"Owner approved exact recipient list and "+(mode==="now"?"immediate":"scheduled")+" delivery in Review & Send."}],$slice:-100}}});
 if(!r.modifiedCount)return "changed";
 if(mode==="schedule")return "scheduled";
 const first=await dispatchCampaignOne(c._id,revision,staffId,true);
 return first==="accepted"?"started":first==="uncertain"?"uncertain":first==="skipped"?"started-skipped":"queued";
}
