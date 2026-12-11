"use server";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {runSeoManagementReport} from "@/lib/hannah-seo-reports";
export async function generateSeoReport(_state:{message:string;error:boolean},_f:FormData){
 try{const staff=await communicationStaff();if(!staff||!await throttle("hannah-seo-report:"+staff._id))return {message:"Access denied or rate limited.",error:true};
 const r=await runSeoManagementReport();revalidatePath("/admin");
 return {message:r.status==="generated"?"Report saved.":r.status==="partial"?"Report saved with limited source coverage.":r.status==="already-generated"?"A recent report already exists.":r.status==="busy"?"A report is already running.":"Report unavailable.",error:r.status==="unavailable"};
 }catch{return {message:"Could not generate report. Check production connection settings and retry.",error:true};}
}
