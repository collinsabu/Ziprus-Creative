"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {normaliseAddress} from "@/lib/creative-email";
import {validProjectId} from "@/lib/customer-projects";
import {validDueDate} from "@/lib/creative-jobs";
import {smsPlans,smsSuppressions,smsPurposes,type SmsPlan} from "@/lib/creative-sms";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export async function saveSmsPlan(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),mode=val(f,"mode"),revision=Number(val(f,"revision"));let ok=false,resultId=id;
 try{const col=await smsPlans(),now=new Date();
 if(mode==="suppress"){const phone=normaliseAddress("sms",val(f,"phone")),reason=val(f,"reason");if(phone&&reason.length>0&&reason.length<=300&&f.get("confirmed")==="on"){await (await smsSuppressions()).updateOne({_id:phone},{$setOnInsert:{_id:phone,recordedAt:now,recordedBy:staff._id,reason}},{upsert:true});ok=true;}}
 else if(mode==="archive"&&validProjectId(id)&&Number.isSafeInteger(revision)&&revision>0&&f.get("confirmed")==="on"){const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:{status:"archived",updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
 else if(mode==="save"&&Number.isSafeInteger(revision)){
 const name=val(f,"name"),body=val(f,"body"),purpose=val(f,"purpose") as SmsPlan["purpose"],plannedDate=val(f,"plannedDate");
 if(name.length>0&&name.length<=120&&body.length>0&&body.length<=480&&smsPurposes.includes(purpose)&&validDueDate(plannedDate)&&(!plannedDate||plannedDate>="2000-01-01"&&plannedDate<="2099-12-31")){
 const data={name,body,purpose,plannedDate,status:plannedDate?"planned" as const:"draft" as const,updatedAt:now,updatedBy:staff._id};
 if(!id&&revision===0){resultId=randomUUID();await col.insertOne({_id:resultId,...data,revision:1,createdAt:now});ok=true;}
 else if(validProjectId(id)&&revision>0){const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }
 }
 }catch{console.error("SMS preparation save failed");}
 revalidatePath("/admin");redirect("/admin?section=communication&view=campaigns&kind=sms"+(validProjectId(resultId)?"&item="+encodeURIComponent(resultId):"")+"&"+(ok?"notice=sms-saved":"error=sms"));
}
