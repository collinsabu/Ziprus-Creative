import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {newsletterReadiness} from "@/lib/newsletter-consent";
import {marketingOrigin} from "@/lib/creative-marketing";
import {renderCampaignDeliveryTest} from "@/lib/newsletter-render";
import type {NewsletterCampaign} from "@/lib/creative-newsletter";
export const internalTestRecipients=["info@zipruscreative.co.uk","sales@zipruscreative.co.uk"] as const;
export type TestRecipient=typeof internalTestRecipients[number];
export type CampaignTest={_id:string;campaignId:string;revision:number;recipient:TestRecipient;state:"sending"|"accepted"|"uncertain";providerId?:string;events?:Partial<Record<"sent"|"delivered"|"delivery_delayed"|"bounced"|"complained"|"failed"|"suppressed",Date>>;createdAt:Date;createdBy:string;updatedAt:Date};
export function campaignTestEnabled(){return process.env.NEWSLETTER_TEST_SEND_ENABLED==="true"&&newsletterReadiness().verificationReady&&marketingOrigin()==="https://zipruscreative.co.uk";}
export async function campaignTests(){return (await getDatabase()).collection<CampaignTest>("creative_campaign_tests");}
export async function sendCampaignTest(c:NewsletterCampaign,recipient:TestRecipient,staffId:string){
 if(!campaignTestEnabled()||!internalTestRecipients.includes(recipient)||c.status==="archived")return {status:"disabled" as const};
 const content=renderCampaignDeliveryTest(c),col=await campaignTests(),now=new Date();
 const key=createHash("sha256").update(c._id+":"+c.revision+":"+recipient).digest("hex");
 const row:CampaignTest={_id:key,campaignId:c._id,revision:c.revision,recipient,state:"sending",createdAt:now,updatedAt:now,createdBy:staffId};
 const claim=await col.updateOne({_id:key},{$setOnInsert:row},{upsert:true});
 if(!claim.upsertedCount)return {status:"existing" as const};
 try{
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.NEWSLETTER_RESEND_API_KEY,"Idempotency-Key":"creative-campaign-test-"+key},body:JSON.stringify({from:process.env.NEWSLETTER_EMAIL_FROM,to:[recipient],subject:content.subject,html:content.html,text:content.text,tags:[{name:"category",value:"creative_campaign_test"},{name:"test",value:key}]}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error("Provider response not accepted");
  const data=await response.json(),id=typeof data?.id==="string"?data.id.slice(0,150):"";
  if(!id)throw Error("Missing provider ID");
  await col.updateOne({_id:key,state:"sending"},{$set:{state:"accepted",providerId:id,updatedAt:new Date()}});
  return {status:"accepted" as const};
 }catch{
  await col.updateOne({_id:key,state:"sending"},{$set:{state:"uncertain",updatedAt:new Date()}}).catch(()=>{});
  return {status:"uncertain" as const};
 }
}
