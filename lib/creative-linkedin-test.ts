import "server-only";
import {randomUUID} from "node:crypto";
import {contentDrafts,safeSocialArtwork,type ContentDraft} from "@/lib/creative-communication";
import {validProjectId} from "@/lib/customer-projects";
import {linkedinOwner,linkedinTestEnabled,prepareLinkedInTextTest} from "@/lib/creative-linkedin";
export function linkedinTextTestIssue(d:ContentDraft){
 if(d.channel!=="linkedin"||!["draft","planned"].includes(d.status)||d.providerPostId||d.publishedUrl||d.publicationAttemptId)return "Only an unpublished saved LinkedIn draft can be tested.";
 if(!d.caption.trim()||d.caption.length>3000)return "Save a post with 1–3,000 characters first.";
 if(d.videoUrl)return "Video is available for manual publishing only during this test.";
 if(d.artworkUrl&&(!safeSocialArtwork(d.artworkUrl)||!d.artworkAlt?.trim()||d.artworkAlt.length>180))return "Use approved company artwork and add image alternative text.";
 return null;
}
export async function publishLinkedInTextTest(id:string,revision:number):Promise<"published"|"blocked"|"uncertain">{
 const owner=await linkedinOwner();
 if(!owner||!linkedinTestEnabled()||!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1)return "blocked";
 const col=await contentDrafts(),d=await col.findOne({_id:id,revision,channel:"linkedin",status:{$in:["draft","planned"]}});
 if(!d||linkedinTextTestIssue(d))return "blocked";
 let send:()=>Promise<string>;
 try{send=await prepareLinkedInTextTest(d.caption,d.artworkUrl?{url:d.artworkUrl,altText:d.artworkAlt||""}:undefined);}catch{return "blocked";}
 const current=await linkedinOwner();if(!current||current._id!==owner._id||!linkedinTestEnabled())return "blocked";
 const attempt=randomUUID(),now=new Date();
 const lock=await col.updateOne({_id:id,revision,channel:"linkedin",status:{$in:["draft","planned"]},publicationAttemptId:{$exists:false}},{$set:{status:"publishing",publicationStartedAt:now,publicationAttemptId:attempt,updatedAt:now,updatedBy:owner._id},$unset:{schedule:"",publicationIssue:""},$inc:{revision:1}});
 if(lock.modifiedCount!==1)return "blocked";
 const filter={_id:id,channel:"linkedin" as const,status:"publishing" as const,publicationAttemptId:attempt};
 try{
  const providerPostId=await send();
  const saved=await col.updateOne(filter,{$set:{status:"published-api",providerPostId,publishedUrl:"https://www.linkedin.com/feed/update/"+providerPostId+"/",publishedAt:new Date(),updatedAt:new Date()},$unset:{publicationIssue:""},$inc:{revision:1}});
  if(saved.modifiedCount===1)return "published";
 }catch{}
 try{await col.updateOne(filter,{$set:{status:"publication-uncertain",publicationIssue:"LinkedIn did not return a confirmed test publication. Check the company page before creating a replacement. No automatic retry.",updatedAt:new Date()},$inc:{revision:1}});}catch{}
 return "uncertain";
}
