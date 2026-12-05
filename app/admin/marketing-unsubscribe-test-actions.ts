"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {internalTestRecipients,type TestRecipient} from "@/lib/marketing-test-delivery";
import {sendUnsubscribeTest,type UnsubscribeTestState} from "@/lib/marketing-unsubscribe-test";
import {revalidatePath} from "next/cache";
export type UnsubscribeTestResult={status:UnsubscribeTestState|"idle"|"forbidden"|"limited"|"unavailable"};
export async function requestUnsubscribeTest(_previous:UnsubscribeTestResult,f:FormData):Promise<UnsubscribeTestResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const recipient=f.get("recipient") as TestRecipient;
 if(!internalTestRecipients.includes(recipient)||f.get("confirmed")!=="on")return {status:"invalid"};
 try{
  if(!await throttle("creative-unsubscribe-test:"+staff._id)||!await throttle("creative-unsubscribe-test-global"))return {status:"limited"};
  const status=await sendUnsubscribeTest(recipient,staff._id);revalidatePath("/admin");return {status};
 }catch{return {status:"unavailable"};}
}
