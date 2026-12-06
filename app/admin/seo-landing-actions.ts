"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {landingPages,landingSlug,validLandingSlug,pageReview,landingDestinations,landingPath,type LandingPage} from "@/lib/seo-landing-pages";
import {seoResearch} from "@/lib/creative-seo";
import {articleImage} from "@/lib/blog-settings";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {randomUUID} from "node:crypto";
const value=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export async function saveLanding(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=value(f,"id"),slug=id||landingSlug(value(f,"slug")||value(f,"title")),revision=Number(value(f,"revision")),mode=value(f,"mode");let ok=false;
 try{if(!validLandingSlug(slug)||!Number.isInteger(revision)||revision<0)throw Error("Invalid id");
 const col=await landingPages(),old=id?await col.findOne({_id:id,revision}):null,now=new Date();
 if(mode==="unpublish"){if(staff.role!=="owner"||!old||f.get("confirmed")!=="on")throw Error("Approval required");ok=(await col.updateOne({_id:slug,revision},{$set:{published:false,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}})).modifiedCount===1;}
 else if(mode==="save"||mode==="publish"){
 if(id&&!old||!id&&revision!==0||old?.published&&staff.role!=="owner")throw Error("Revision or permission");
 const keywordId=value(f,"keywordId"),keywordRecord=keywordId?await (await seoResearch()).findOne({_id:keywordId,kind:"keyword",status:{$ne:"archived"}}):null;
 if(keywordId&&!keywordRecord)throw Error("Invalid keyword");
 const data={title:value(f,"title"),keyword:value(f,"keyword"),keywordId,intro:value(f,"intro"),body:value(f,"body"),faq:value(f,"faq"),imageUrl:value(f,"imageUrl"),imageAlt:value(f,"imageAlt"),seoTitle:value(f,"seoTitle"),seoDescription:value(f,"seoDescription"),primaryPath:value(f,"primaryPath"),relatedPaths:[...new Set(f.getAll("relatedPaths").map(String))].slice(0,8)};
 const max:Record<string,number>={title:150,keyword:180,keywordId:100,intro:500,body:20000,faq:10000,imageUrl:1000,imageAlt:180,seoTitle:150,seoDescription:300,primaryPath:220};
 if(!data.title||!data.keyword||Object.entries(max).some(([k,n])=>String(data[k as keyof typeof data]).length>n)||data.imageUrl&&!articleImage(data.imageUrl))throw Error("Invalid content");
 const allowed=new Set((await landingDestinations()).map(v=>v.path));if(data.primaryPath&&!allowed.has(data.primaryPath)||data.relatedPaths.some(p=>!allowed.has(p)))throw Error("Invalid destination");
 if(mode==="publish"&&(staff.role!=="owner"||f.get("confirmed")!=="on"||pageReview(data).length||!data.primaryPath))throw Error("Publication review incomplete");
 // Saving an existing live page returns it to draft only on explicit unpublish. Edits to live pages require publication review.
 if(old?.published&&mode!=="publish")throw Error("Publish reviewed changes or unpublish first");
 const duplicate=await col.findOne({_id:{$ne:slug},keyword:{$regex:"^"+data.keyword.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"$",$options:"i"}},{projection:{_id:1}});if(duplicate)throw Error("Keyword already assigned");
 const published=mode==="publish",record={...data,published,publishedAt:published?(old?.publishedAt||now):old?.publishedAt||null,updatedAt:now,updatedBy:staff._id};
 if(!id){await col.insertOne({_id:slug,...record,revision:1,createdAt:now});ok=true;}else ok=(await col.updateOne({_id:slug,revision},{$set:record,$inc:{revision:1}})).modifiedCount===1;
 if(ok&&keywordRecord&&(!keywordRecord.target||keywordRecord.target===landingPath(slug)))await (await seoResearch()).updateOne({_id:keywordId,revision:keywordRecord.revision},{$set:{target:landingPath(slug),updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});
 }
 }catch{console.error("Landing page save or review failed");}
 revalidatePath("/admin");revalidatePath("/solutions");if(validLandingSlug(slug))revalidatePath(landingPath(slug));revalidatePath("/sitemap.xml");redirect("/admin?section=communication&view=seo&kind=landing"+(validLandingSlug(slug)?"&item="+encodeURIComponent(slug):"")+"&notification="+randomUUID()+"&"+(ok?"notice=seo-saved":"error=seo"));
}
