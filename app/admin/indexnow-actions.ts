"use server";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {verifyIndexNowKey,submitIndexNowUrl,indexNowStatus} from "@/lib/creative-indexnow";
export type IndexNowActionState={status:"idle"|"success"|"pending"|"error";message:string};
export async function indexNowAction(_state:IndexNowActionState,f:FormData):Promise<IndexNowActionState>{
 const actor=await communicationStaff();if(!actor)return {status:"error",message:"Your session has expired or you do not have permission. Sign in again."};
 const mode=String(f.get("mode")||"");
 try{
  if(!await throttle("creative-indexnow:"+actor._id)||!await throttle("creative-indexnow-global"))return {status:"error",message:"Too many requests. Try again after the current rate-limit window."};
  if(mode==="verify"){
   const ok=await verifyIndexNowKey(),r=await indexNowStatus();
   revalidatePath("/admin");
   return {status:ok?"success":"error",message:r?.keyReason||(ok?"Ownership key verified successfully.":"Ownership key verification failed.")};
  }
  if(mode==="submit"&&f.get("confirmed")==="on"){
   const result=await submitIndexNowUrl(String(f.get("url")||"").trim()),r=await indexNowStatus();
   revalidatePath("/admin");
   return {status:result==="accepted"?"success":result==="pending"?"pending":"error",message:result==="accepted"?"URL accepted by IndexNow (HTTP 200). This does not confirm indexing.":result==="pending"?"URL received (HTTP 202). Ownership validation is pending.":"IndexNow submission failed"+(r?.submissionCode?" (HTTP "+r.submissionCode+").":". Check connectivity and retry later.")};
  }
  return {status:"error",message:"Select a valid action and confirm the URL submission if applicable."};
 }catch(e){
  const code=e instanceof Error?e.message:"";
  const messages:Record<string,string>={"not-authorised":"This action requires an authorised production session.","invalid-url":"Enter a canonical URL on https://zipruscreative.co.uk without a query or fragment.","Invalid URL":"Enter a complete HTTPS website URL.","not-in-sitemap":"This URL is not in the current public sitemap.","key-not-verified":"The ownership key could not be verified. Run the key check first."};
  console.warn("IndexNow action failed",{mode:mode==="verify"?"verify":mode==="submit"?"submit":"unknown",reason:Object.hasOwn(messages,code)?code:"unexpected"});
  return {status:"error",message:Object.hasOwn(messages,code)?messages[code]:"The connection check could not finish. Reload and retry; if it persists, check the server logs."};
 }
}
