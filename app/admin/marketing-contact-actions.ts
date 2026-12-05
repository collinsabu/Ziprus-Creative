"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {marketingContacts} from "@/lib/marketing-contacts";
import {normaliseContact,parseContactCsv} from "@/lib/marketing-contact-types";
import {revalidatePath} from "next/cache";
export type ContactResult={status:"idle"|"ok"|"invalid"|"forbidden"|"limited"|"unavailable";added?:number;existing?:number;errors?:string[]};
const val=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)):"";
export async function saveMarketingContacts(_previous:ContactResult,f:FormData):Promise<ContactResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const mode=val(f,"mode");
 if(f.get("confirmed")!=="on"||!["single","csv","edit"].includes(mode))return {status:"invalid"};
 try{
  if(!await throttle("marketing-contacts:"+staff._id))return {status:"limited"};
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
