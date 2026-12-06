import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {campaignTestEnabled} from "@/lib/marketing-test-delivery";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {campaignDeliveryEnabled} from "@/lib/marketing-campaign-delivery";
import type {DeliveryEvent} from "@/lib/marketing-delivery-events";
export const providerTestKinds=["bounced","complained","suppressed","delivered"] as const;
export type ProviderTestKind=typeof providerTestKinds[number];
export function providerTestKind(v:unknown):ProviderTestKind|null{return typeof v==="string"&&providerTestKinds.some(k=>k===v)?v as ProviderTestKind:null;}
export type ProviderTest={_id:string;kind:ProviderTestKind;recipient:string;state:"sending"|"accepted"|"uncertain";createdAt:Date;updatedAt:Date;createdBy:string;providerId?:string;events?:Partial<Record<DeliveryEvent,Date>>};
export async function providerTests(){return (await getDatabase()).collection<ProviderTest>("creative_provider_failure_tests");}
export function providerTestsEnabled(){return campaignTestEnabled()&&marketingWebhookConfigured()&&!campaignDeliveryEnabled();}
export async function sendProviderTest(kind:ProviderTestKind,staffId:string){
 if(!providerTestsEnabled())return "disabled" as const;
 if(!providerTestKind(kind))return "invalid" as const;
 const now=new Date(),recipient=kind+"@resend.dev",key=createHash("sha256").update("creative-provider-test:"+kind+":"+now.toISOString().slice(0,10)).digest("hex"),col=await providerTests();
 const row:ProviderTest={_id:key,kind,recipient,state:"sending",createdAt:now,updatedAt:now,createdBy:staffId};
 const claim=await col.updateOne({_id:key},{$setOnInsert:row},{upsert:true});
 if(!claim.upsertedCount)return "existing" as const;
 try{
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.NEWSLETTER_RESEND_API_KEY,"Idempotency-Key":"creative-provider-test-"+key},body:JSON.stringify({from:process.env.NEWSLETTER_EMAIL_FROM,to:[recipient],subject:"[TEST] Ziprus Creative provider event: "+kind,text:"Controlled Resend simulation. No customer or campaign delivery.",tags:[{name:"category",value:"creative_provider_test"},{name:"test",value:key}]}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("Provider acceptance not confirmed");
 const data=await response.json(),id=typeof data?.id==="string"?data.id:"";
 if(!/^[0-9a-f-]{36}$/i.test(id))throw Error("Invalid provider ID");
 const result=await col.updateOne({_id:key,state:"sending"},{$set:{state:"accepted",providerId:id,updatedAt:new Date()}});
 return result.modifiedCount===1?"accepted" as const:"uncertain" as const;
 }catch{await col.updateOne({_id:key,state:"sending"},{$set:{state:"uncertain",updatedAt:new Date()}}).catch(()=>{});return "uncertain" as const;}
}
