import "server-only";
import {randomBytes,randomUUID,createHmac} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import type {Subscriber} from "@/lib/blog-settings";
import type {NewsletterCampaign} from "@/lib/creative-newsletter";
import {eligibleNewsletterFilter,unsubscribeToken,unsubscribeFromCollection,CONSENT_VERSION} from "@/lib/newsletter-consent";
import {handleOneClick} from "@/lib/marketing-one-click-handler";
import {handleMarketingWebhook} from "@/lib/marketing-webhook-handler";
import {applyMarketingEvent} from "@/lib/marketing-delivery-events";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {campaignDeliveryEnabled} from "@/lib/marketing-campaign-delivery";
export const safetyCheckIds=["one-click","bounce","complaint","duplicate","invalid"] as const;
export type SafetyCheckId=typeof safetyCheckIds[number];
export type SafetyResult={id:SafetyCheckId;passed:boolean;detail:string};
type SafetyRecord={_id:string;checkedAt:Date;checkedBy:string;results:SafetyResult[];cleanup:boolean};
export async function safetyRecords(){return (await getDatabase()).collection<SafetyRecord>("creative_marketing_safety_results");}
function requireCheck(value:unknown,message:string){if(!value)throw Error(message);}
export async function runMarketingSafetyChecks(staffId:string){
 if(campaignDeliveryEnabled())throw Error("Disable live campaign delivery before diagnostics");
 if(!marketingWebhookConfigured())throw Error("Webhook secret not configured");
 const db=await getDatabase(),sub=db.collection<Subscriber>("creative_safety_fixture_subscribers"),campaigns=db.collection<NewsletterCampaign>("creative_safety_fixture_campaigns");
 const run=randomUUID(),ids:string[]=[],campaignIds:string[]=[],results:SafetyResult[]=[];
 let cleanup=true;
 const now=new Date(),filter=eligibleNewsletterFilter();
 async function fixture(){
  const email="diagnostic-"+randomUUID()+"@example.invalid",id=randomUUID(),providerId=randomUUID(),unsubscribeId=randomBytes(24).toString("hex");
  ids.push(email);campaignIds.push(id);
  await sub.insertOne({_id:email,status:"confirmed",requestedAt:now,confirmedAt:now,consentVersion:CONSENT_VERSION,withdrawalHash:randomBytes(32).toString("hex"),unsubscribeId});
  const row:NewsletterCampaign={_id:id,name:"Isolated safety fixture",subject:"Diagnostic only",preheader:"",theme:"news",headline:"Diagnostic only",body:"No sending",artworkUrl:"",artworkAlt:"",ctaLabel:"",ctaPath:"/contact",plannedDate:"",status:"reviewed-held",revision:1,createdAt:now,updatedAt:now,updatedBy:"safety-test",dispatch:{revision:1,audience:"all",approvedAt:now,approvedBy:"safety-test",state:"complete",recipients:[{email,state:"accepted",providerId}]}};
  await campaigns.insertOne(row);
  const token=unsubscribeToken({unsubscribeId});if(!token)throw Error("Token configuration unavailable");
  requireCheck(await sub.countDocuments({...filter,_id:email})===1,"Initial eligibility check failed");
  return {email,id,providerId,token};
 }
 const unsubscribe=(token:string)=>unsubscribeFromCollection(token,sub);
 const apply=(payload:unknown)=>applyMarketingEvent(payload,{campaigns,subscribers:sub});
 function one(token:string,method="POST",body="List-Unsubscribe=One-Click"){
  return handleOneClick(new Request("https://zipruscreative.co.uk/api/newsletter/one-click?token="+token,{method,headers:{"Content-Type":"application/x-www-form-urlencoded"},...(method==="POST"?{body}:{})}),unsubscribe);
 }
 function event(f:Awaited<ReturnType<typeof fixture>>,kind:string,date=now,providerId=f.providerId){
  return {type:"email."+kind,created_at:date.toISOString(),data:{email_id:providerId,to:[f.email],tags:{category:"creative_marketing_campaign",campaign:f.id,revision:"1"}}};
 }
 function signed(payload:unknown,mode:"valid"|"invalid"|"stale"="valid"){
  const raw=JSON.stringify(payload),id="msg_"+randomUUID(),ts=String(Math.floor(Date.now()/1000)-(mode==="stale"?600:0)),secret=Buffer.from(process.env.NEWSLETTER_RESEND_WEBHOOK_SECRET!.trim().slice(6),"base64"),mac=createHmac("sha256",secret).update(id+"."+ts+"."+raw).digest("base64");
  return handleMarketingWebhook(new Request("https://zipruscreative.co.uk/api/marketing/resend-webhook",{method:"POST",headers:{"content-type":"application/json","svix-id":id,"svix-timestamp":ts,"svix-signature":"v1,"+(mode==="invalid"?Buffer.alloc(32).toString("base64"):mac)},body:raw}),apply);
 }
 async function check(id:SafetyCheckId,fn:()=>Promise<string>){
  try{results.push({id,passed:true,detail:await fn()});}catch{results.push({id,passed:false,detail:"One or more required assertions failed. Review configuration and retry the isolated checks."});}
 }
 try{
 await check("one-click",async()=>{const f=await fixture();requireCheck((await one(f.token,"GET")).status===405,"GET");requireCheck(await sub.countDocuments({...filter,_id:f.email})===1,"GET changed consent");requireCheck((await one(f.token)).status===204,"POST");const row=await sub.findOne({_id:f.email});requireCheck(row?.status==="unsubscribed"&&row.withdrawalSource==="subscriber"&&row.withdrawnAt,"Withdrawal");requireCheck(await sub.countDocuments({...filter,_id:f.email})===0,"Eligibility");requireCheck((await one(f.token)).status===204,"Repeat");return "GET rejected; valid POST returned 204, withdrew confirmed consent, removed eligibility and accepted repeat opt-out safely.";});
 await check("bounce",async()=>{const f=await fixture();requireCheck((await signed(event(f,"bounced"))).status===200,"Webhook");const row=await sub.findOne({_id:f.email}),c=await campaigns.findOne({_id:f.id});requireCheck(row?.suppressionReason==="bounced"&&row.suppressedAt&&c?.dispatch?.recipients[0].events?.bounced,"Bounce not recorded");requireCheck(await sub.countDocuments({...filter,_id:f.email})===0,"Eligibility");return "Signed simulated bounce recorded and fixture excluded by the actual consent filter.";});
 await check("complaint",async()=>{const f=await fixture();requireCheck((await signed(event(f,"delivered"))).status===200,"Delivered");requireCheck((await signed(event(f,"complained"))).status===200,"Complaint");const row=await sub.findOne({_id:f.email}),c=await campaigns.findOne({_id:f.id});requireCheck(row?.suppressionReason==="complained"&&row.suppressedAt&&c?.dispatch?.recipients[0].events?.delivered&&c.dispatch.recipients[0].events?.complained,"Complaint not recorded");requireCheck(await sub.countDocuments({...filter,_id:f.email})===0,"Eligibility");return "Signed simulated complaint suppressed fixture while preserving the earlier delivered event.";});
 await check("duplicate",async()=>{const f=await fixture(),payload=event(f,"bounced");requireCheck((await signed(payload)).status===200,"First");requireCheck((await signed(payload)).status===200,"Duplicate");requireCheck((await signed(event(f,"bounced",new Date(now.getTime()+1000)))).status===200,"Later");const row=await sub.findOne({_id:f.email}),c=await campaigns.findOne({_id:f.id});requireCheck(row?.suppressedAt?.getTime()===now.getTime()&&c?.dispatch?.recipients[0].events?.bounced?.getTime()===now.getTime(),"Original timestamps");requireCheck(await sub.countDocuments({...filter,_id:f.email})===0,"Eligibility");return "Repeated signed events remained idempotent; earliest event and suppression timestamps retained.";});
 await check("invalid",async()=>{const f=await fixture(),bad=f.token.slice(0,-1)+(f.token.endsWith("0")?"1":"0"),payload=event(f,"bounced");requireCheck((await one(bad)).status===400,"Invalid token");requireCheck((await one(f.token,"POST","List-Unsubscribe=wrong")).status===400,"Bad form");requireCheck((await signed(payload,"invalid")).status===401,"Invalid signature");requireCheck((await signed(payload,"stale")).status===401,"Stale signature");requireCheck((await signed(event(f,"bounced",now,randomUUID()))).status===503,"Unknown provider ID");const row=await sub.findOne({_id:f.email}),c=await campaigns.findOne({_id:f.id});requireCheck(row?.status==="confirmed"&&!row.suppressedAt&&!c?.dispatch?.recipients[0].events,"Unexpected mutation");requireCheck(await sub.countDocuments({...filter,_id:f.email})===1,"Eligibility");return "Invalid token, form, signature and stale signature rejected; unmatched provider ID deferred without changing consent.";});
 }finally{
  const deleted=await Promise.allSettled([sub.deleteMany({_id:{$in:ids}}),campaigns.deleteMany({_id:{$in:campaignIds}})]);
  cleanup=deleted.every(x=>x.status==="fulfilled");
 }
 await (await safetyRecords()).replaceOne({_id:"latest"},{_id:"latest",checkedAt:new Date(),checkedBy:staffId,results,cleanup},{upsert:true});
 return {results,cleanup};
}
