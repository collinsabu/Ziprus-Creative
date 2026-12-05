"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {mailboxConfigured,readMailboxHeaders,type MailboxResult} from "@/lib/creative-mailbox";
export async function loadLiveMailbox(_previous:MailboxResult,_form:FormData):Promise<MailboxResult>{
 const actor=await communicationStaff();
 if(!actor)return {status:"forbidden"};
 if(!mailboxConfigured())return {status:"unconfigured"};
 try{
   // Bound failed authentication attempts against the external mailbox, across staff.
   if(!await throttle("creative-mailbox-user:"+actor._id)||!await throttle("creative-mailbox-info"))return {status:"limited"};
   return {status:"ok",snapshot:await readMailboxHeaders()};
 }catch{
   console.warn("Live mailbox read unavailable");
   return {status:"unavailable"};
 }
}
