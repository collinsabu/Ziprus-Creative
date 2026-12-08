import "server-only";
import {randomUUID} from "node:crypto";
import {communicationStaff,contentDrafts} from "@/lib/creative-communication";
import {validProjectId} from "@/lib/customer-projects";
import {prepareSocialPublication,socialPublishEnabled,socialPublishIssue} from "@/lib/creative-social-publish";
export type SocialResult="facebook-published"|"instagram-published"|"social-publish-uncertain"|"social-publish-preparation"|"social-publish-blocked";
export async function publishSavedSocialDraft(id:string,revision:number):Promise<SocialResult>{
 const staff=await communicationStaff();if(!staff)return "social-publish-blocked";
 const attempt=randomUUID();
 if(!validProjectId(id)||!Number.isInteger(revision)||revision<1||!socialPublishEnabled())return "social-publish-blocked";
 const col=await contentDrafts(),d=await col.findOne({_id:id,revision,status:{$in:["draft","planned","scheduled"]}});
 if(!d||socialPublishIssue(d))return "social-publish-blocked";
 const now=new Date();
 const lock=await col.updateOne({_id:id,revision,status:{$in:["draft","planned","scheduled"]}},{$set:{status:"publishing",publicationStartedAt:now,publicationAttemptId:attempt,updatedAt:now,updatedBy:staff._id},$unset:{schedule:""},$inc:{revision:1}});
 if(lock.modifiedCount!==1)return "social-publish-blocked";
 const filter={_id:id,status:"publishing" as const,publicationAttemptId:attempt};
 let publish:()=>Promise<string>;
 try{publish=await prepareSocialPublication(d);}catch{
  // No final publishing request was made; a failed preparation can safely be corrected.
  try{await col.updateOne(filter,{$set:{status:d.plannedDate?"planned":"draft",publicationIssue:"Preparation failed. Check Meta access and image requirements, then retry.",updatedAt:new Date()},$unset:{publicationAttemptId:"",publicationStartedAt:""},$inc:{revision:1}});}catch{}
  return "social-publish-preparation";
 }
 let result:SocialResult="social-publish-uncertain";
 try{
  const providerPostId=await publish();
  const saved=await col.updateOne(filter,{$set:{status:"published-api",providerPostId,publishedAt:new Date(),updatedAt:new Date()},$unset:{publicationIssue:""},$inc:{revision:1}});
  if(saved.modifiedCount===1)result=d.channel==="facebook"?"facebook-published":"instagram-published";
 }catch{
  try{await col.updateOne(filter,{$set:{status:"publication-uncertain",publicationIssue:"Meta did not return a confirmed publication result. Check the actual Page or Instagram account before posting again.",updatedAt:new Date()},$inc:{revision:1}});}catch{}
 }
 return result;
}
