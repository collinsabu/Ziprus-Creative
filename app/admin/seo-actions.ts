"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {seoResearch,researchKinds,researchStates,safeResearchTarget,type SeoResearch} from "@/lib/creative-seo";
import {validProjectId} from "@/lib/customer-projects";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export async function saveSeoResearch(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),kind=val(f,"kind") as SeoResearch["kind"],name=val(f,"name"),division=val(f,"division") as SeoResearch["division"],intent=val(f,"intent") as SeoResearch["intent"],target=val(f,"target"),notes=val(f,"notes"),status=val(f,"status") as SeoResearch["status"];let ok=false,resultId=id;
 try{if(researchKinds.includes(kind)&&researchStates.includes(status)&&["shop","business","both"].includes(division)&&["commercial","informational","local","other"].includes(intent)&&name.length>0&&name.length<=180&&notes.length<=4000&&safeResearchTarget(kind,target)&&Number.isInteger(revision)){
 const col=await seoResearch(),now=new Date(),data={kind,name,division,intent,target,notes,status,updatedAt:now,updatedBy:staff._id};
 if(!id&&revision===0){resultId=randomUUID();await col.insertOne({_id:resultId,...data,revision:1,createdAt:now});ok=true;}
 else if(validProjectId(id)&&revision>0){const r=await col.updateOne({_id:id,revision,kind},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }}catch{console.error("SEO research save failed");}
 revalidatePath("/admin");redirect("/admin?section=communication&view=seo&kind="+(researchKinds.includes(kind)?kind:"keyword")+(validProjectId(resultId)?"&item="+encodeURIComponent(resultId):"")+"&"+(ok?"notice=seo-saved":"error=seo"));
}
