"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {validProjectId} from "@/lib/customer-projects";
import {communicationStaff} from "@/lib/creative-communication";
import {publishSavedSocialDraft,type SocialResult} from "@/lib/creative-social-manual";
export async function publishSocialDraft(f:FormData){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const id=String(f.get("id")||""),revision=Number(f.get("revision"));let result:SocialResult="social-publish-uncertain";
 try{result=await publishSavedSocialDraft(id,revision);}catch{}
 revalidatePath("/admin");
 const key=result==="social-publish-preparation"||result==="social-publish-blocked"?"error":"notice";
 redirect("/admin?section=communication&view=social"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+key+"="+result+"&notification="+randomUUID()+(validProjectId(id)?"#sales-detail":""));
}
