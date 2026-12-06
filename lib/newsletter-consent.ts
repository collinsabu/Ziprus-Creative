import "server-only";
import {createHash,createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {subscribers,type Subscriber} from "@/lib/blog-settings";
import type {Collection} from "mongodb";
import {marketingOrigin} from "@/lib/creative-marketing";
import {syncConfirmedContact} from "@/lib/marketing-subscriber-sync";
export const CONSENT_VERSION="newsletter-v1";
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
const secret=()=>process.env.NEWSLETTER_TOKEN_SECRET?.trim()||"";
export function newsletterReadiness(){
 const origin=marketingOrigin(),sender=(process.env.NEWSLETTER_EMAIL_FROM||"").trim(),key=!!process.env.NEWSLETTER_RESEND_API_KEY?.trim(),tokenSecret=secret().length>=32;
 const senderReady=!!sender&&sender.length<=254&&!/[\r\n]/.test(sender)&&!sender.toLowerCase().includes("onboarding@resend.dev");
 return {origin:!!origin,sender:senderReady,key,tokenSecret,enabled:process.env.NEWSLETTER_VERIFICATION_ENABLED==="true",verificationReady:!!origin&&senderReady&&key&&tokenSecret&&process.env.NEWSLETTER_VERIFICATION_ENABLED==="true"};
}
export async function recordNewsletterRequest(email:string){
 const col=await subscribers(),now=new Date();
 await col.updateOne({_id:email},{$setOnInsert:{status:"pending",requestedAt:now,consentVersion:CONSENT_VERSION,withdrawalHash:hash(randomBytes(32).toString("hex"))}},{upsert:true});
 if(!newsletterReadiness().verificationReady)return;
 // Reserve a bounded attempt before any provider request. Do not re-enable withdrawn subscribers.
 const token=randomBytes(32).toString("hex"),verificationHash=hash(token),unsubscribeId=randomBytes(24).toString("hex");
 const row=await col.findOneAndUpdate({_id:email,status:"pending",suppressedAt:{$exists:false},withdrawnAt:{$exists:false},$or:[{verificationRequestedAt:{$exists:false}},{verificationRequestedAt:{$lte:new Date(now.getTime()-60*60*1000)}}]},{$set:{requestedAt:now,consentVersion:CONSENT_VERSION,verificationHash,verificationExpiresAt:new Date(now.getTime()+24*60*60*1000),verificationRequestedAt:now,unsubscribeId},$unset:{verificationAcceptedAt:"",verificationFailedAt:""}},{returnDocument:"after"});
 if(!row)return;
 const day=Math.floor(now.getTime()/86400000),limits=(await getDatabase()).collection<{_id:string;count:number;expiresAt:Date}>("newsletter_limits");
 const quota=await limits.findOneAndUpdate({_id:"verification-global:"+day},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((day+2)*86400000)}},{upsert:true,returnDocument:"after"});
 if(!quota||quota.count>100){await col.updateOne({_id:email,verificationHash},{$set:{verificationFailedAt:new Date()},$unset:{verificationHash:"",verificationExpiresAt:""}});return;}
 const url=marketingOrigin()+"/newsletter/confirm#"+token;
 try{
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.NEWSLETTER_RESEND_API_KEY,"Idempotency-Key":"newsletter-verification-"+verificationHash},body:JSON.stringify({from:process.env.NEWSLETTER_EMAIL_FROM,to:[email],subject:"Confirm your Ziprus Creative newsletter subscription",text:"Please confirm your request to receive Ziprus Creative news and marketing emails.\n\n"+url+"\n\nThis link expires in 24 hours. If you did not request this, ignore this email. You will not be subscribed."}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Provider rejected confirmation");
 await col.updateOne({_id:email,status:"pending",verificationHash},{$set:{verificationAcceptedAt:new Date()}});
 }catch{console.error("Newsletter confirmation request failed");await col.updateOne({_id:email,status:"pending",verificationHash},{$set:{verificationFailedAt:new Date()}});}
}
export async function confirmNewsletter(token:string){
 if(!/^[a-f0-9]{64}$/.test(token))return false;
 const col=await subscribers(),now=new Date();
 const r=await col.findOneAndUpdate({status:"pending",suppressedAt:{$exists:false},withdrawnAt:{$exists:false},verificationHash:hash(token),verificationExpiresAt:{$gt:now},consentVersion:CONSENT_VERSION,unsubscribeId:{$type:"string"}},{$set:{status:"confirmed",confirmedAt:now}, $unset:{verificationHash:"",verificationExpiresAt:""}},{returnDocument:"after",projection:{_id:1}});
 if(!r)return false;
 // Consent is authoritative. A directory-sync failure must not undo a successful confirmation.
 await syncConfirmedContact(r._id).catch(()=>console.error("Newsletter directory sync deferred"));
 return true;
}
// Stable opt-out links for future campaign delivery, no email address in the URL.
export function unsubscribeToken(row:Pick<Subscriber,"unsubscribeId">){
 const id=row.unsubscribeId;if(!id||!/^[a-f0-9]{48}$/.test(id)||secret().length<32)return null;
 return id+"."+createHmac("sha256",secret()).update("newsletter-unsubscribe:"+id).digest("hex");
}
export async function unsubscribeNewsletter(token:string){return unsubscribeFromCollection(token,await subscribers());}
/** Shared opt-out operation; diagnostics supply only isolated fixture storage. */
export async function unsubscribeFromCollection(token:string,col:Collection<Subscriber>){
 const match=/^([a-f0-9]{48})\.([a-f0-9]{64})$/.exec(token);if(!match||secret().length<32)return false;
 const id=match[1],expected=unsubscribeToken({unsubscribeId:id});if(!expected||!timingSafeEqual(Buffer.from(expected),Buffer.from(token)))return false;
 const r=await col.updateOne({unsubscribeId:id,status:{$in:["pending","confirmed"]}},{$set:{status:"unsubscribed",withdrawnAt:new Date(),withdrawalSource:"subscriber"},$unset:{verificationHash:"",verificationExpiresAt:""}});
 return r.modifiedCount===1||!!await col.findOne({unsubscribeId:id,status:"unsubscribed"},{projection:{_id:1}});
}
export function eligibleNewsletterFilter(){return {status:"confirmed" as const,consentVersion:CONSENT_VERSION,confirmedAt:{$type:"date" as const},unsubscribeId:{$regex:/^[a-f0-9]{48}$/},withdrawnAt:{$exists:false},suppressedAt:{$exists:false}};}
export async function eligibleNewsletterCount(){return (await subscribers()).countDocuments(eligibleNewsletterFilter());}

