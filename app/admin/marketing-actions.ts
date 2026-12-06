"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {connectionDefinitions,connectionRegister,setupStates,campaignLinks,campaignSources,campaignMedia,publishedDestinations,safeCampaignPath,type SetupRecord,type CampaignLink} from "@/lib/creative-marketing";
import {validProjectId} from "@/lib/customer-projects";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(view:string,ok:boolean,id=""){revalidatePath("/admin");redirect("/admin?section=communication&view="+view+(view==="seo"?"&kind=links":"")+(id?"&item="+encodeURIComponent(id):"")+"&notification="+randomUUID()+"&"+(ok?"notice=marketing-saved":"error=marketing"));}
export async function saveConnectionProgress(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),status=val(f,"status") as SetupRecord["status"],revision=Number(val(f,"revision"));let ok=false;
 try{if(connectionDefinitions.some(c=>c.id===id)&&setupStates.includes(status)&&Number.isInteger(revision)&&revision>=0){const col=await connectionRegister(),now=new Date();
 if(revision===0){const r=await col.updateOne({_id:id},{$setOnInsert:{_id:id,status,revision:1,updatedAt:now,updatedBy:staff._id}},{upsert:true});ok=r.upsertedCount===1;}
 else{const r=await col.updateOne({_id:id,revision},{$set:{status,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
 }}catch{console.error("Connection preparation save failed");}back("connections",ok);
}
export async function saveCampaignLink(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),mode=val(f,"mode");let ok=false,resultId=id;
 try{const col=await campaignLinks(),now=new Date();
 if((mode==="disable"||mode==="enable")&&validProjectId(id)&&revision>0&&f.get("confirmed")==="on"){const r=await col.updateOne({_id:id,revision,archived:false},{$set:{disabled:mode==="disable",updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
 else if(mode==="archive"&&validProjectId(id)&&revision>0&&f.get("confirmed")==="on"){const r=await col.updateOne({_id:id,revision,archived:false},{$set:{archived:true,disabled:true,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
 else if(mode==="save"&&Number.isInteger(revision)){
 const name=val(f,"name"),source=val(f,"source"),medium=val(f,"medium") as CampaignLink["medium"],campaign=val(f,"campaign").toLowerCase()||name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80),content=val(f,"content").toLowerCase(),destination=val(f,"destination");
 const slug=/^[a-z0-9][a-z0-9_-]{0,79}$/;
 if(name.length>0&&name.length<=120&&campaignSources.some(s=>s.id===source)&&campaignMedia.includes(medium)&&slug.test(campaign)&&(!content||slug.test(content))&&safeCampaignPath(destination)&&(await publishedDestinations()).some(d=>d.path===destination)){
 const data={name,source,medium,campaign,content,destination,archived:false,updatedAt:now,updatedBy:staff._id};
 if(!id&&revision===0){resultId=randomUUID();await col.insertOne({_id:resultId,...data,revision:1,createdAt:now});ok=true;}
 else if(validProjectId(id)&&revision>0){const r=await col.updateOne({_id:id,revision,archived:false,source,medium,campaign,content},{$set:{name,destination,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
 }
 }
 }catch{console.error("Campaign link save failed");}back("seo",ok,validProjectId(resultId)?resultId:"");
}
