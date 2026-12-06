import "server-only";
import {newsletterCampaigns,type NewsletterCampaign} from "@/lib/creative-newsletter";
import type {Collection} from "mongodb";
import {subscribers,type Subscriber} from "@/lib/blog-settings";
import {campaignTests,internalTestRecipients,type TestRecipient} from "@/lib/marketing-test-delivery";
import {providerTests,providerTestKind} from "@/lib/marketing-provider-tests";
export const deliveryEventNames=["sent","delivered","delivery_delayed","bounced","complained","failed","suppressed"] as const;
export type DeliveryEvent=typeof deliveryEventNames[number];
// Signed, single-recipient events. Internal campaign tests are recorded separately; no subscriber changes.
export async function applyMarketingEvent(payload:unknown,fixtures?:{campaigns:Collection<NewsletterCampaign>;subscribers:Collection<Subscriber>}):Promise<"applied"|"ignored"|"retry">{
 if(!payload||typeof payload!=="object")return "ignored";
 const p=payload as {type?:unknown;created_at?:unknown;data?:{email_id?:unknown;to?:unknown;tags?:Record<string,unknown>}};
 const kind=typeof p.type==="string"&&p.type.startsWith("email.")?p.type.slice(6):"";
 if(!deliveryEventNames.some(v=>v===kind))return "ignored";
 const event=kind as DeliveryEvent,d=p.data;
 if(!d)return "ignored";
 if(d.tags?.category==="creative_provider_test"){
  if(fixtures)return "ignored";
  const key=d.tags.test,providerId=d.email_id;
  if(typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key)||typeof providerId!=="string"||!/^[0-9a-f-]{36}$/i.test(providerId)||!Array.isArray(d.to)||d.to.length!==1||typeof d.to[0]!=="string")return "ignored";
  const recipient=d.to[0].trim().toLowerCase(),kind=providerTestKind(recipient.split("@")[0]),date=new Date(typeof p.created_at==="string"?p.created_at:"");
  if(!kind||recipient!==kind+"@resend.dev"||!Number.isFinite(date.getTime())||date.getTime()>Date.now()+300000)return "ignored";
  const tests=await providerTests(),match={_id:key,kind,recipient,providerId,state:"accepted" as const};
  const row=await tests.findOne(match,{projection:{_id:1}});
  if(!row)return "retry";
  await tests.updateOne(match,{$min:{["events."+event]:date}});
  return "applied";
 }
 if(d.tags?.category==="creative_campaign_test"){
  if(fixtures)return "ignored";
  const key=d.tags.test,providerId=d.email_id;
  if(typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key)||typeof providerId!=="string"||!/^[0-9a-f-]{36}$/i.test(providerId)||!Array.isArray(d.to)||d.to.length!==1||typeof d.to[0]!=="string")return "ignored";
  const recipient=d.to[0].trim().toLowerCase() as TestRecipient,date=new Date(typeof p.created_at==="string"?p.created_at:"");
  if(!internalTestRecipients.includes(recipient)||!Number.isFinite(date.getTime())||date.getTime()>Date.now()+300000)return "ignored";
  const tests=await campaignTests(),match={_id:key,recipient,providerId,state:"accepted" as const};
  const row=await tests.findOne(match,{projection:{_id:1}});
  if(!row)return "retry";
  await tests.updateOne(match,{$min:{["events."+event]:date}});
  return "applied";
 }
 if(d.tags?.category!=="creative_marketing_campaign")return "ignored";
 const campaignId=d.tags.campaign,revisionRaw=d.tags.revision,providerId=d.email_id;
 if(typeof campaignId!=="string"||!/^[0-9a-f-]{36}$/i.test(campaignId)||typeof revisionRaw!=="string"||!/^\d{1,9}$/.test(revisionRaw)||typeof providerId!=="string"||!/^[0-9a-f-]{36}$/i.test(providerId)||!Array.isArray(d.to)||d.to.length!==1||typeof d.to[0]!=="string")return "ignored";
 const email=d.to[0].trim().toLowerCase(),revision=Number(revisionRaw),date=new Date(typeof p.created_at==="string"?p.created_at:"");
 if(!Number.isFinite(date.getTime())||date.getTime()>Date.now()+300000||email.length>254)return "ignored";
 const col=fixtures?fixtures.campaigns:await newsletterCampaigns();
 const match={_id:campaignId,revision,"dispatch.revision":revision,"dispatch.recipients":{$elemMatch:{email,providerId,state:"accepted" as const}}};
 const row=await col.findOne(match,{projection:{_id:1}});
 // A webhook may arrive before the API response is saved. Request a retry, never infer acceptance from an unbound ID.
 if(!row)return "retry";
 if(["bounced","complained","suppressed"].includes(event)){
  await (fixtures?fixtures.subscribers:await subscribers()).updateOne({_id:email,suppressedAt:{$exists:false}},{$set:{suppressedAt:date,suppressionReason:event as "bounced"|"complained"|"suppressed"}});
 }
 // Independent event timestamps preserve delivered + later complaint; replay is idempotent.
 await col.updateOne(match,{$min:{["dispatch.recipients.$.events."+event]:date}});
 return "applied";
}
