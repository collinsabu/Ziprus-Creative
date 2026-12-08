"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {isSocialPlatform,validSocialId,submitPublicReply} from "@/lib/creative-social-engagement";
export async function replySocialComment(form:FormData){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const platform=String(form.get("platform")||""),postId=String(form.get("postId")||""),commentId=String(form.get("commentId")||""),message=String(form.get("message")||"").trim(),requestId=String(form.get("requestId")||"");let result="blocked";
 try{if(isSocialPlatform(platform)&&validSocialId(postId)&&validSocialId(commentId))result=await submitPublicReply(platform,postId,commentId,message,requestId);}catch{result="uncertain";}
 revalidatePath("/admin");redirect("/admin?section=communication&view=social&kind=engagement&category="+(isSocialPlatform(platform)?platform:"facebook")+(validSocialId(postId)?"&request="+encodeURIComponent(postId):"")+"&"+(result==="confirmed"?"notice=social-comment-replied":result==="uncertain"?"notice=social-comment-uncertain":"error=social-comment-blocked")+"&notification="+randomUUID());
}
