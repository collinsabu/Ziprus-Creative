"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff,contentDrafts} from "@/lib/creative-communication";
import {validProjectId} from "@/lib/customer-projects";
import {prepareSocialPublication,socialPublishEnabled,socialPublishIssue} from "@/lib/creative-social-publish";
type Result="facebook-published"|"instagram-published"|"social-publish-uncertain"|"social-publish-preparation"|"social-publish-blocked";
function finish(id:string,result:Result,notification:string){
 revalidatePath("/admin");
 const key=result==="social-publish-preparation"||result==="social-publish-blocked"?"error":"notice";
 redirect("/admin?section=communication&view=social"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+key+"="+result+"&notification="+notification+(validProjectId(id)?"#sales-detail":""));
}
export async function publishSocialDraft(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=String(f.get("id")||""),revision=Number(f.get("revision")),attempt=randomUUID();
 if(!validProjectId(id)||!Number.isInteger(revision)||revision<1||!socialPublishEnabled())finish(id,"social-publish-blocked",attempt);
 const col=await contentDrafts(),d=await col.findOne({_id:id,revision,status:{$in:["draft","planned"]}});
 if(!d||socialPublishIssue(d))return finish(id,"social-publish-blocked",attempt);
 const now=new Date();
 const lock=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:{status:"publishing",publicationStartedAt:now,publicationAttemptId:attempt,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});
 if(lock.modifiedCount!==1)return finish(id,"social-publish-blocked",attempt);
 const filter={_id:id,status:"publishing" as const,publicationAttemptId:attempt};
 let publish:()=>Promise<string>;
 try{publish=await prepareSocialPublication(d);}catch{
  // No final publishing request was made; a failed preparation can safely be corrected.
  try{await col.updateOne(filter,{$set:{status:d.status,publicationIssue:"Preparation failed. Check Meta access and image requirements, then retry.",updatedAt:new Date()},$unset:{publicationAttemptId:"",publicationStartedAt:""},$inc:{revision:1}});}catch{}
  return finish(id,"social-publish-preparation",attempt);
 }
 let result:Result="social-publish-uncertain";
 try{
  const providerPostId=await publish();
  const saved=await col.updateOne(filter,{$set:{status:"published-api",providerPostId,publishedAt:new Date(),updatedAt:new Date()},$unset:{publicationIssue:""},$inc:{revision:1}});
  if(saved.modifiedCount===1)result=d.channel==="facebook"?"facebook-published":"instagram-published";
 }catch{
  try{await col.updateOne(filter,{$set:{status:"publication-uncertain",publicationIssue:"Meta did not return a confirmed publication result. Check the actual Page or Instagram account before posting again.",updatedAt:new Date()},$inc:{revision:1}});}catch{}
 }
 finish(id,result,attempt);
}
