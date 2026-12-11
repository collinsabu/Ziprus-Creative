"use server";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {runIndexNowAutomation} from "@/lib/creative-indexnow-automation";
export type AutomationState={message:string;error:boolean};
export async function runIndexNowCheck(_s:AutomationState,_f:FormData):Promise<AutomationState>{
 try{const actor=await communicationStaff();if(!actor)return {message:"Sign in with communication permissions.",error:true};
 if(!await throttle("creative-indexnow-automation:"+actor._id))return {message:"Too many checks. Try again later.",error:true};
 const r=await runIndexNowAutomation();revalidatePath("/admin");
 return {message:r.status==="baseline"?"Initial baseline saved. No existing pages resubmitted.":r.status==="idle"?"No changes due for submission.":r.status==="processed"?"Change check completed. Review the queue and history below.":r.status==="busy"?"Another check is running.":r.status==="key-check-failed"?"Ownership key unavailable. Queue retained.":"Automation check unavailable.",error:["unavailable","disabled","key-check-failed"].includes(r.status)};
 }catch{return {message:"Unable to complete the check.",error:true};}
}
