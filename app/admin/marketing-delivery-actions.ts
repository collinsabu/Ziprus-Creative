"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {validProjectId} from "@/lib/customer-projects";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {approveCampaignQueue,dispatchCampaignOne,cancelCampaignQueue} from "@/lib/marketing-campaign-delivery";
import {revalidatePath} from "next/cache";
import {quickLaunchCampaign} from "@/lib/marketing-quick-launch";
import {setCampaignSchedule,stopCampaignSchedule} from "@/lib/marketing-campaign-scheduler";
export type CampaignDispatchResult={status:string};
export async function manageCampaignDelivery(_previous:CampaignDispatchResult,f:FormData):Promise<CampaignDispatchResult>{
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")return {status:"forbidden"};
 const id=String(f.get("id")||""),revision=Number(f.get("revision")),mode=f.get("mode"),hash=String(f.get("hash")||"");
 if(!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1||f.get("confirmed")!=="on"||!["approve","send","cancel","schedule","stop-schedule"].includes(String(mode)))return {status:"invalid"};
 try{
  if(!await throttle("campaign-dispatch:"+staff._id))return {status:"limited"};
  let status:string;
  if(mode==="approve"){
   if(!/^[a-f0-9]{64}$/.test(hash))return {status:"invalid"};
   const c=await (await newsletterCampaigns()).findOne({_id:id,revision,status:"reviewed-held"});
   if(!c)return {status:"changed"};
   status=await approveCampaignQueue(c,staff._id,hash,String(f.get("recipient")||""));
  }else if(mode==="send")status=await dispatchCampaignOne(id,revision,staff._id);
  else if(mode==="schedule")status=await setCampaignSchedule(id,revision,staff._id,String(f.get("start")||""),String(f.get("end")||""));
  else if(mode==="stop-schedule")status=await stopCampaignSchedule(id,revision,staff._id);
  else status=await cancelCampaignQueue(id,revision,staff._id)?"cancelled":"blocked";
  revalidatePath("/admin");return {status};
 }catch{return {status:"unavailable"};}
}

export async function quickSendCampaign(_previous:CampaignDispatchResult,f:FormData):Promise<CampaignDispatchResult>{
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")return {status:"forbidden"};
 const id=String(f.get("id")||""),revision=Number(f.get("revision")),hash=String(f.get("hash")||""),mode=f.get("sendMode");
 if(!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1||!/^[a-f0-9]{64}$/.test(hash)||f.get("confirmed")!=="on"||(mode!=="now"&&mode!=="schedule"))return {status:"invalid"};
 try{if(!await throttle("campaign-dispatch:"+staff._id))return {status:"limited"};const c=await (await newsletterCampaigns()).findOne({_id:id,revision});if(!c)return {status:"changed"};const status=await quickLaunchCampaign(c,staff._id,hash,mode,String(f.get("start")||""));revalidatePath("/admin");return {status};}catch{return {status:"unavailable"};}
}
