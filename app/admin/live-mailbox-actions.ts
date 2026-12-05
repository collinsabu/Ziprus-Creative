"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {mailboxConfigured,readMailboxHeaders,readMailboxMessage,type MailboxResult,type DetailResult} from "@/lib/creative-mailbox";
async function permitted(id:string){return await throttle("creative-mailbox-user:"+id)&&await throttle("creative-mailbox-info");}
export async function loadLiveMailbox(_previous:MailboxResult,_form:FormData):Promise<MailboxResult>{
 const actor=await communicationStaff();
 if(!actor)return {status:"forbidden"};
 if(!mailboxConfigured())return {status:"unconfigured"};
 try{
   if(!await permitted(actor._id))return {status:"limited"};
   return {status:"ok",snapshot:await readMailboxHeaders()};
 }catch{console.warn("Live mailbox read unavailable");return {status:"unavailable"};}
}
export async function openLiveMessage(_previous:DetailResult,form:FormData):Promise<DetailResult>{
 const actor=await communicationStaff();
 if(!actor)return {status:"forbidden"};
 if(!mailboxConfigured())return {status:"unconfigured"};
 try{
  if(!await permitted(actor._id))return {status:"limited"};
  const uid=String(form.get("uid")||""),validity=String(form.get("validity")||"");
  if(!/^\d{1,10}$/.test(uid))return {status:"stale"};
  return await readMailboxMessage(Number(uid),validity);
 }catch{console.warn("Live message read unavailable");return {status:"unavailable"};}
}
