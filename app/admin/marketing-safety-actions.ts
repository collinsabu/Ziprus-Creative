"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {runMarketingSafetyChecks,type SafetyResult} from "@/lib/marketing-safety-checks";
import {revalidatePath} from "next/cache";
export type SafetyActionResult={status:"idle"|"completed"|"forbidden"|"limited"|"unavailable";results?:SafetyResult[];cleanup?:boolean};
export async function runSafetyChecks(_previous:SafetyActionResult,f:FormData):Promise<SafetyActionResult>{
 const staff=await communicationStaff();if(!staff||staff.role!=="owner"||f.get("confirmed")!=="on")return {status:"forbidden"};
 try{if(!await throttle("marketing-safety:"+staff._id)||!await throttle("marketing-safety-global"))return {status:"limited"};const result=await runMarketingSafetyChecks(staff._id);revalidatePath("/admin");return {status:"completed",...result};}catch{return {status:"unavailable"};}
}
