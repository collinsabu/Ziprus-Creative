"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {metaOwner} from "@/lib/creative-meta";
import {contentDrafts} from "@/lib/creative-communication";
import {validProjectId} from "@/lib/customer-projects";
import {prepareSocialPublication,socialPublishEnabled,socialPublishIssue} from "@/lib/creative-social-publish";
export async function publishSocialDraft(f:FormData){
 const owner=await metaOwner();if(!owner)redirect("/admin?error=forbidden");
 const id=String(f.get("id")||""),revision=Number(f.get("revision"));
 if(!validProjectId(id)||!Number.isInteger(revision)||revision<1||f.get("confirmed")!=="on"||!socialPublishEnabled())redirect("/admin?section=communication&view=social&error=communication");
 const back="/admin?section=communication&view=social&item="+encodeURIComponent(id)+"#sales-detail";
 const col=await contentDrafts(),d=await col.findOne({_id:id,revision,status:{$in:["draft","planned"]}});
 if(!d||socialPublishIssue(d))redirect(back);
 const attempt=randomUUID(),now=new Date();
 const lock=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:{status:"publishing",publicationStartedAt:now,publicationAttemptId:attempt,updatedAt:now,updatedBy:owner._id},$inc:{revision:1}});
 if(lock.modifiedCount!==1)redirect(back);
 const filter={_id:id,status:"publishing" as const,publicationAttemptId:attempt};
 let publish:()=>Promise<string>;
 try{publish=await prepareSocialPublication(d);}catch{
  // No final publishing request was made; a failed preparation can safely be corrected.
  await col.updateOne(filter,{$set:{status:d.status,publicationIssue:"Preparation failed. Check Meta access and image requirements, then retry.",updatedAt:new Date()},$unset:{publicationAttemptId:"",publicationStartedAt:""},$inc:{revision:1}});
  revalidatePath("/admin");redirect(back);
 }
 try{
  const providerPostId=await publish();
  await col.updateOne(filter,{$set:{status:"published-api",providerPostId,publishedAt:new Date(),updatedAt:new Date()},$unset:{publicationIssue:""},$inc:{revision:1}});
 }catch{
  await col.updateOne(filter,{$set:{status:"publication-uncertain",publicationIssue:"Meta did not return a confirmed publication result. Check the actual Page or Instagram account before posting again.",updatedAt:new Date()},$inc:{revision:1}});
 }
 revalidatePath("/admin");redirect(back);
}
