"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {marketingContacts} from "@/lib/marketing-contacts";
import {normaliseContact,parseContactCsv} from "@/lib/marketing-contact-types";
import {revalidatePath} from "next/cache";
import {randomBytes,createHash} from "node:crypto";
import {subscribers} from "@/lib/blog-settings";
import {CONSENT_VERSION} from "@/lib/newsletter-consent";
export type ContactResult={status:"idle"|"ok"|"invalid"|"forbidden"|"limited"|"unavailable";added?:number;existing?:number;errors?:string[]};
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
