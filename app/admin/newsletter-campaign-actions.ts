"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff,safeSocialArtwork} from "@/lib/creative-communication";
import {newsletterCampaigns,newsletterThemes,newsletterDestinations,type NewsletterCampaign} from "@/lib/creative-newsletter";
import {validDueDate} from "@/lib/creative-jobs";
import {validProjectId} from "@/lib/customer-projects";
import {parseCampaignAudience} from "@/lib/marketing-contact-types";
import {throttle} from "@/lib/cms-auth";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export async function saveNewsletterCampaign(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),mode=val(f,"mode");let resultId=id,ok=false;
 try{const col=await newsletterCampaigns(),now=new Date();
 if(mode==="duplicate"&&validProjectId(id)&&Number.isSafeInteger(revision)&&revision>0&&f.get("confirmed")==="on"&&await throttle("campaign-duplicate:"+staff._id)){
 const original=await col.findOne({_id:id,revision});
 if(original){resultId=randomUUID();const {subject,preheader,theme,headline,body,artworkUrl,artworkAlt,ctaLabel,ctaPath}=original;await col.insertOne({_id:resultId,name:(original.name.slice(0,113)+" (copy)"),audience:original.audience||"all",...(original.selection?{selection:original.selection}:{}),subject,preheader,theme,headline,body,artworkUrl,artworkAlt,ctaLabel,ctaPath,plannedDate:"",status:"draft",revision:1,createdAt:now,updatedAt:now,updatedBy:staff._id});ok=true;}
 }else if(mode==="archive"&&validProjectId(id)&&Number.isInteger(revision)&&revision>0&&f.get("confirmed")==="on"){
 const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:{status:"archived",updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;
 }else if(mode==="save"&&Number.isInteger(revision)){
 const audience=parseCampaignAudience(f.get("audience")),name=val(f,"name"),subject=val(f,"subject"),preheader=val(f,"preheader"),theme=val(f,"theme") as NewsletterCampaign["theme"],headline=val(f,"headline"),body=val(f,"body"),artworkUrl=val(f,"artworkUrl"),artworkAlt=val(f,"artworkAlt"),ctaLabel=val(f,"ctaLabel"),ctaPath=val(f,"ctaPath"),plannedDate=val(f,"plannedDate");
 if(audience&&name.length>0&&name.length<=120&&subject.length>0&&subject.length<=150&&!/[\r\n]/.test(subject)&&preheader.length<=180&&newsletterThemes.includes(theme)&&headline.length>0&&headline.length<=160&&body.length>0&&body.length<=10000&&safeSocialArtwork(artworkUrl)&&artworkAlt.length<=180&&(!artworkUrl||!!artworkAlt)&&ctaLabel.length<=60&&((!ctaLabel&&!ctaPath)||(!!ctaLabel&&newsletterDestinations.some(d=>d.path===ctaPath)))&&validDueDate(plannedDate)&&(!plannedDate||plannedDate>="2000-01-01"&&plannedDate<="2099-12-31")){
 const data={name,audience,subject,preheader,theme,headline,body,artworkUrl,artworkAlt,ctaLabel,ctaPath,plannedDate,status:plannedDate?"planned" as const:"draft" as const,updatedAt:now,updatedBy:staff._id};
 if(!id&&revision===0){resultId=randomUUID();await col.insertOne({_id:resultId,...data,revision:1,createdAt:now});ok=true;}
 else if(validProjectId(id)&&revision>0){const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }
 }
 }catch{console.error("Newsletter campaign save failed");}
 revalidatePath("/admin");redirect("/admin?section=communication&view=campaigns"+(validProjectId(resultId)?"&item="+encodeURIComponent(resultId):"")+"&"+(ok?"notice=newsletter-campaign-saved":"error=newsletter-campaign")+(ok?"#sales-detail":""));
}
