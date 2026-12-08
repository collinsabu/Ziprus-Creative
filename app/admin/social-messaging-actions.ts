"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {messagingPlatform,conversationId,sendMetaReply} from "@/lib/creative-social-messaging";
export async function sendSocialMessage(f:FormData){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const platform=String(f.get("platform")||""),id=String(f.get("conversation")||""),message=String(f.get("message")||""),requestId=String(f.get("requestId")||"");let result="blocked";
 try{if(messagingPlatform(platform)&&conversationId(id))result=await sendMetaReply(platform,id,message,requestId);}catch{result="uncertain";}
 revalidatePath("/admin");redirect("/admin?section=communication&view=inbox&kind=meta-messages&category="+(messagingPlatform(platform)?platform:"facebook")+(conversationId(id)?"&request="+encodeURIComponent(id):"")+"&"+(result==="confirmed"?"notice=meta-message-sent":result==="uncertain"?"notice=meta-message-uncertain":"error=meta-message-blocked")+"&notification="+randomUUID());
}
