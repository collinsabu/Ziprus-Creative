"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {verifyIndexNowKey,submitIndexNowUrl} from "@/lib/creative-indexnow";
export async function indexNowAction(f:FormData){
 const actor=await communicationStaff();if(!actor)redirect("/admin?error=forbidden");
 let ok=false;try{const mode=String(f.get("mode")||"");
 if(!await throttle("creative-indexnow:"+actor._id)||!await throttle("creative-indexnow-global"))throw Error("limited");
 if(mode==="verify")ok=await verifyIndexNowKey();
 else if(mode==="submit"&&f.get("confirmed")==="on")ok=(await submitIndexNowUrl(String(f.get("url")||"").trim()))!=="failed";
 }catch{}
 revalidatePath("/admin");redirect("/admin?section=communication&view=connections"+(ok?"":"&error=marketing&notification="+randomUUID())+"#connection-bing");
}
