"use server";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {refreshBing,bingReason} from "@/lib/creative-bing";
export type BingActionState={status:"idle"|"success"|"error";message:string};
export async function checkBing(_state:BingActionState,_form:FormData):Promise<BingActionState>{
 try{const actor=await communicationStaff();if(!actor)return {status:"error",message:"Sign in with communication management permission."};
 if(!await throttle("creative-bing:"+actor._id)||!await throttle("creative-bing-global"))return {status:"error",message:"Too many requests. Try again after the rate-limit window."};
 const result=await refreshBing();revalidatePath("/admin");
 return result.ok?{status:"success",message:result.partial?"Verified site access. Some reporting sections are unavailable.":"Verified site access and retrieved reports. Empty reports may reflect processing delays."}:{status:"error",message:bingReason(result.reason)};
 }catch{return {status:"error",message:"Connection check could not finish. Confirm production access and retry."};}
}
