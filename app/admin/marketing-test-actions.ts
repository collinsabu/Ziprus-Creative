"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {validProjectId} from "@/lib/customer-projects";
import {campaignTestEnabled,sendCampaignTest,internalTestRecipients,type TestRecipient} from "@/lib/marketing-test-delivery";
import {revalidatePath} from "next/cache";
export type CampaignTestResult={status:"idle"|"accepted"|"existing"|"uncertain"|"invalid"|"disabled"|"forbidden"|"limited"|"unavailable"};
export async function requestCampaignTest(_previous:CampaignTestResult,f:FormData):Promise<CampaignTestResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 if(!campaignTestEnabled())return {status:"disabled"};
 const id=String(f.get("id")||""),revision=Number(f.get("revision")),recipient=f.get("recipient") as TestRecipient;
 if(!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1||!internalTestRecipients.includes(recipient)||f.get("confirmed")!=="on")return {status:"invalid"};
 try{
  if(!await throttle("creative-campaign-test:"+staff._id)||!await throttle("creative-campaign-test-global"))return {status:"limited"};
  const c=await (await newsletterCampaigns()).findOne({_id:id,revision,status:{$in:["draft","planned","reviewed-held"]}});
  if(!c)return {status:"invalid"};
  const result=await sendCampaignTest(c,recipient,staff._id);
  revalidatePath("/admin");return result;
 }catch{return {status:"unavailable"};}
}
