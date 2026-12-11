"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {seoInventory} from "@/lib/creative-seo";
import {proposalCollection,sourceId,sameSource} from "@/lib/hannah-seo-actions";
const root="/admin?section=communication&view=seo&kind=hannah-actions";
const value=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)).trim():"";
export async function saveHannahSeoProposal(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const path=value(f,"path"),source=value(f,"source"),title=value(f,"title"),description=value(f,"description"),reason=value(f,"reason"),revision=Number(value(f,"revision")),id=value(f,"id");
 let result="failed",selected=id;
 try{
  if(!await throttle("hannah-seo-proposal:"+staff._id))throw Error("limited");
  if(!path||path.length>300||!title||title.length>65||!description||description.length>165||!reason||reason.length>1000||!Number.isSafeInteger(revision)||revision<0)throw Error("invalid");
  const p=(await seoInventory()).find(p=>p.path===path);if(!p||sourceId(p)!==source){result="stale";throw Error("stale");}
  if(title===p.title&&description===p.description){result="unchanged";throw Error("unchanged");}
  const c=await proposalCollection(),now=new Date();
  if(!id&&revision===0){
   selected=sourceId(p);
   const r=await c.updateOne({_id:selected},{$setOnInsert:{path,beforeTitle:p.title,beforeDescription:p.description,title,description,reason,status:"draft",revision:1,createdAt:now,updatedAt:now,updatedBy:staff._id}},{upsert:true});
   result=r.upsertedCount===1?"saved":"exists";
  }else if(/^[a-f0-9]{64}$/.test(id)&&id===source&&revision>0){
   const r=await c.updateOne({_id:id,path,revision,status:"draft"},{$set:{title,description,reason,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});
   result=r.modifiedCount===1?"saved":"stale";
  }
 }catch{}
 revalidatePath("/admin");redirect(root+( /^[a-f0-9]{64}$/.test(selected)?"&item="+selected:"&q="+encodeURIComponent(path))+"&status="+result+"#seo-proposal");
}
export async function reviewHannahSeoProposal(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect("/admin?error=forbidden");
 const id=value(f,"id"),mode=value(f,"mode"),revision=Number(value(f,"revision"));let result="failed";
 try{
 if(!/^[a-f0-9]{64}$/.test(id)||!Number.isSafeInteger(revision)||revision<=0||f.get("confirmed")!=="on"||!await throttle("hannah-seo-review:"+staff._id))throw Error("invalid");
 const c=await proposalCollection(),old=await c.findOne({_id:id,revision});if(!old){result="stale";throw Error("stale");}
 const now=new Date(),p=(await seoInventory()).find(p=>p.path===old.path);
 if(mode==="approve"&&old.status==="draft"){
  if(!p||!sameSource(p,old)){result="stale";throw Error("stale");}
  const r=await c.updateOne({_id:id,revision,status:"draft"},{$set:{status:"approved",approvedAt:now,approvedBy:staff._id,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});result=r.modifiedCount===1?"approved":"stale";
 }else if(mode==="reject"&&(old.status==="draft"||old.status==="approved")){
  const r=await c.updateOne({_id:id,revision,status:old.status},{$set:{status:"rejected",updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});result=r.modifiedCount===1?"rejected":"stale";
 }else if(mode==="verify"&&old.status==="approved"){
  if(!p||p.title!==old.title||p.description!==old.description){result="not-matched";throw Error("not-matched");}
  const r=await c.updateOne({_id:id,revision,status:"approved"},{$set:{status:"verified",verifiedAt:now,verifiedBy:staff._id,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});result=r.modifiedCount===1?"verified":"stale";
 }
 }catch{}
 revalidatePath("/admin");redirect(root+(/^[a-f0-9]{64}$/.test(id)?"&item="+id:"")+"&status="+result+"#seo-proposal");
}
