"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {marketingContacts} from "@/lib/marketing-contacts";
import {normaliseContact,parseContactCsv,normaliseEventName,parseEventEmails} from "@/lib/marketing-contact-types";
import {revalidatePath} from "next/cache";
import {randomBytes,createHash} from "node:crypto";
import {subscribers} from "@/lib/blog-settings";
import {CONSENT_VERSION,eligibleNewsletterFilter} from "@/lib/newsletter-consent";
export type ContactResult={status:"idle"|"ok"|"invalid"|"forbidden"|"limited"|"unavailable";added?:number;existing?:number;eligible?:number;event?:string;errors?:string[]};
const val=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)):"";
export async function saveMarketingContacts(_previous:ContactResult,f:FormData):Promise<ContactResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const mode=val(f,"mode");
 if(f.get("confirmed")!=="on"||!["single","csv","edit","remove","suppress"].includes(mode))return {status:"invalid"};
 try{
  if(!await throttle("marketing-contacts:"+staff._id))return {status:"limited"};
  if(mode==="remove"||mode==="suppress"){
   const email=val(f,"email").trim().toLowerCase(),col=await marketingContacts();
   if(!email||email.length>254||!await col.findOne({_id:email},{projection:{_id:1}}))return {status:"invalid"};
   if(mode==="remove"){
    await (await subscribers()).updateOne({_id:email},{$set:{directoryExcludedAt:new Date()}});
    await col.deleteOne({_id:email});
   }else{
    const sub=await subscribers(),now=new Date();
    // Preserve prior suppression and consent records. Directory-only addresses receive a minimal opt-out record.
    await sub.updateOne({_id:email},{$setOnInsert:{status:"unsubscribed",requestedAt:now,consentVersion:CONSENT_VERSION,withdrawalHash:createHash("sha256").update(randomBytes(32)).digest("hex"),withdrawnAt:now,withdrawalSource:"staff"}},{upsert:true});
    await sub.updateOne({_id:email,suppressedAt:{$exists:false}},{$set:{suppressedAt:now,suppressionReason:"staff",suppressedBy:staff._id},$unset:{verificationHash:"",verificationExpiresAt:""}});
   }
   revalidatePath("/admin");return {status:"ok"};
  }
  const parsed=mode==="csv"?parseContactCsv(val(f,"csv"),val(f,"source")):(()=>{const row=normaliseContact({email:val(f,"email"),name:val(f,"name"),organisation:val(f,"organisation"),group:f.get("group"),source:val(f,"source")});return {rows:row?[row]:[],errors:row?[]:["Invalid contact fields."]};})();
  if(parsed.errors.length||!parsed.rows.length)return {status:"invalid",errors:parsed.errors.slice(0,20)};
  const col=await marketingContacts(),now=new Date();
  if(mode==="edit"){
   const r=parsed.rows[0];
   const changed=await col.updateOne({_id:r.email},{$set:{name:r.name,organisation:r.organisation,group:r.group,source:r.source,updatedAt:now,updatedBy:staff._id}});
   if(!changed.matchedCount)return {status:"invalid"};
   revalidatePath("/admin");return {status:"ok",added:0,existing:1};
  }
  const result=await col.bulkWrite(parsed.rows.map(r=>({updateOne:{filter:{_id:r.email},update:{$setOnInsert:{_id:r.email,name:r.name,organisation:r.organisation,group:r.group,source:r.source,createdAt:now,createdBy:staff._id,updatedAt:now,updatedBy:staff._id}},upsert:true}})),{ordered:false});
  revalidatePath("/admin");
  return {status:"ok",added:result.upsertedCount,existing:result.matchedCount};
 }catch{return {status:"unavailable"};}
}

/** Add event membership and optionally record explicitly documented offline opt-in. Never override a withdrawal or suppression. */
export async function saveEventContacts(_previous:ContactResult,f:FormData):Promise<ContactResult>{
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")return {status:"forbidden",errors:["Sign in as the owner to add event contacts."]};
 const name=normaliseEventName(val(f,"event")),parsed=parseEventEmails(val(f,"emails")),consented=f.get("optIn")==="on",evidence=val(f,"evidence").trim(),date=val(f,"consentDate");
 if(f.get("confirmed")!=="on")return {status:"invalid",errors:["Confirm the contact source before saving."]};
 if(!name)return {status:"invalid",errors:["Enter an event name (1–120 characters)."]};
 if(parsed.errors.length||!parsed.emails.length)return {status:"invalid",errors:parsed.errors.length?parsed.errors:["Enter at least one valid email address."]};
 const captured=new Date(date+"T00:00:00Z"),now=new Date();
 if(consented&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(captured.getTime())||captured.toISOString().slice(0,10)!==date||captured>now))return {status:"invalid",errors:["Choose the actual date consent was collected; it cannot be in the future."]};
 if(consented&&(evidence.length<3||evidence.length>500||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(evidence)))return {status:"invalid",errors:["Describe where the opt-in is recorded, e.g. signed event form (3–500 characters)."]};
 let stage="rate-limit";
 try{
  if(!await throttle("event-contacts:"+staff._id))return {status:"limited",errors:["Too many attempts. Try again after the 15-minute rate-limit window."]};
  stage="directory";
  const col=await marketingContacts(),sub=await subscribers();
  const result=await col.bulkWrite(parsed.emails.map(email=>({updateOne:{filter:{_id:email},update:{$setOnInsert:{_id:email,name:"",organisation:"",group:"general",source:"Event: "+name,createdAt:now,createdBy:staff._id},$addToSet:{eventNames:name},$set:{updatedAt:now,updatedBy:staff._id}},upsert:true}})),{ordered:false});
  if(consented){
   stage="consent";
   // Only new records or still-pending, never withdrawn/suppressed/removed. An existing confirmed record remains authoritative.
   const metadata={status:"confirmed" as const,consentVersion:CONSENT_VERSION,confirmedAt:captured,consentMethod:"event-opt-in" as const,consentSource:name,consentEvidence:evidence,consentRecordedAt:now,consentRecordedBy:staff._id};
   await sub.bulkWrite(parsed.emails.map(email=>({updateOne:{filter:{_id:email},update:{$setOnInsert:{...metadata,requestedAt:now,withdrawalHash:createHash("sha256").update(randomBytes(32)).digest("hex"),unsubscribeId:randomBytes(24).toString("hex")}},upsert:true}})),{ordered:false});
   await sub.bulkWrite(parsed.emails.map(email=>({updateOne:{filter:{_id:email,status:"pending" as const,withdrawnAt:{$exists:false},suppressedAt:{$exists:false},directoryExcludedAt:{$exists:false}},update:{$set:{...metadata,unsubscribeId:randomBytes(24).toString("hex")},$unset:{verificationHash:"",verificationExpiresAt:""}}}})),{ordered:false});
  }
  stage="eligibility";
  const eligible=await sub.countDocuments({...eligibleNewsletterFilter(),_id:{$in:parsed.emails}});
  revalidatePath("/admin");return {status:"ok",added:result.upsertedCount,existing:result.matchedCount,eligible,event:name};
 }catch(e){const code=typeof e==="object"&&e!==null&&"code" in e&&typeof e.code==="number"?e.code:undefined;console.error("Event contact import failed",{stage,code});return {status:"unavailable",errors:[stage==="directory"?"Could not save event membership. Check the directory before retrying.":stage==="consent"?"Contacts may be saved, but permission could not be recorded. Check their marketing status before sending.":"Could not confirm the import. Check saved contacts before retrying."]};}
}

/** Record an actual offline marketing opt-in for an existing directory contact, never override withdrawal or suppression. */
export async function recordContactPermission(_previous:ContactResult,f:FormData):Promise<ContactResult>{
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")return {status:"forbidden",errors:["Owner access is required."]};
 const email=val(f,"email").trim().toLowerCase(),date=val(f,"consentDate"),evidence=val(f,"evidence").trim(),now=new Date(),captured=new Date(date+"T00:00:00Z");
 if(f.get("confirmed")!=="on"||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(captured.getTime())||captured.toISOString().slice(0,10)!==date||captured>now||evidence.length<3||evidence.length>500||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(evidence))return {status:"invalid",errors:["Confirm the actual permission, date and source/evidence."]};
 try{
  if(!await throttle("contact-permission:"+staff._id))return {status:"limited",errors:["Too many attempts. Try again after the 15-minute rate-limit window."]};
  const contact=await (await marketingContacts()).findOne({_id:email});if(!contact)return {status:"invalid",errors:["Contact not found."]};
  const sub=await subscribers(),existing=await sub.findOne({_id:email});
  if(existing&&(existing.status==="unsubscribed"||existing.withdrawnAt||existing.suppressedAt||existing.directoryExcludedAt))return {status:"invalid",errors:["This address has withdrawn, is suppressed or was removed. It cannot be enabled using this form."]};
  const metadata={status:"confirmed" as const,consentVersion:CONSENT_VERSION,confirmedAt:captured,consentMethod:"event-opt-in" as const,consentSource:contact.eventNames?.[0]||contact.source,consentEvidence:evidence,consentRecordedAt:now,consentRecordedBy:staff._id};
  if(!existing)await sub.updateOne({_id:email},{$setOnInsert:{...metadata,requestedAt:now,withdrawalHash:createHash("sha256").update(randomBytes(32)).digest("hex"),unsubscribeId:randomBytes(24).toString("hex")}}, {upsert:true});
  else if(existing.status==="pending")await sub.updateOne({_id:email,status:"pending",withdrawnAt:{$exists:false},suppressedAt:{$exists:false},directoryExcludedAt:{$exists:false}},{$set:{...metadata,unsubscribeId:randomBytes(24).toString("hex")},$unset:{verificationHash:"",verificationExpiresAt:""}});
  const eligible=await sub.countDocuments({...eligibleNewsletterFilter(),_id:email});
  revalidatePath("/admin");return eligible?{status:"ok",eligible:1}:{status:"invalid",errors:["The contact is still not eligible. Review the subscription record."]};
 }catch(e){console.error("Contact permission save failed",{code:typeof e==="object"&&e!==null&&"code" in e?e.code:undefined});return {status:"unavailable",errors:["Could not confirm permission was saved. Refresh before retrying."]};}
}
