"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {recordMailboxCheck} from "@/lib/creative-mail-connection-evidence";
import {throttle} from "@/lib/cms-auth";
import {prepareDraft,sendPreparedDraft,type DraftResult,type SendHistoryResult,readSendHistory,smtpEnabled,type ReplyThread,verifyOutgoingMailbox,type SmtpDiagnosticResult} from "@/lib/creative-outbox";
import {mailboxFolder,readMailboxMessage} from "@/lib/creative-mailbox";
import {parseMailboxKey,mailboxAddress,imapConfigured} from "@/lib/creative-mailbox-config";
export async function prepareLiveEmail(_state:DraftResult,form:FormData):Promise<DraftResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 try{
 const account=parseMailboxKey(form.get("account"));if(!account||!imapConfigured(account))return {status:"invalid"};
 if(!await throttle("creative-draft:"+actor._id))return {status:"limited"};
 const files=form.getAll("attachments").filter((f):f is File=>typeof f!=="string"&&f.size>0);
 const text=String(form.get("body")||"").trim();
 if(!text)return {status:"invalid"};
 const signature=form.get("signature")==="on"?"\n\nKind regards,\nZiprus Creative\nPrint | Design | Technology | Digital Solutions\n"+mailboxAddress(account)+"\nhttps://zipruscreative.co.uk":"";
 const to=String(form.get("to")||"").trim();
 let thread:ReplyThread|undefined;
 if(form.get("replyUid")!==null){
  const uid=String(form.get("replyUid")||""),validity=String(form.get("replyValidity")||""),folder=mailboxFolder(form.get("replyFolder"));
  if(!folder||!/^\d{1,10}$/.test(uid)||!/^\d{1,20}$/.test(validity))return {status:"invalid"};
  if(!await throttle("creative-mailbox-user:"+actor._id)||!await throttle("creative-mailbox-"+account))return {status:"limited"};
  const original=await readMailboxMessage(Number(uid),validity,folder,account);
  if(original.status!=="ok"||!original.message)return {status:"unavailable"};
  if(original.message.replyAddress.toLowerCase()!==to.toLowerCase())return {status:"invalid"};
  if(original.message.messageId)thread={messageId:original.message.messageId,references:original.message.references||[]};
 }
 return await prepareDraft(actor._id,to,String(form.get("subject")||"").trim(),text+signature,files,String(form.get("cc")||""),String(form.get("bcc")||""),thread,form.get("format")==="branded"?"branded":"plain",account);
 }catch{return {status:"unavailable"};}
}
export async function sendLiveEmail(_state:DraftResult,form:FormData):Promise<DraftResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account"));if(!account||!smtpEnabled(account))return {status:"disabled"};
 if(form.get("confirmed")!=="on")return {status:"invalid"};
 try{
 if(!await throttle("creative-send-user:"+actor._id)||!await throttle("creative-send-"+account))return {status:"limited"};
 const result=await sendPreparedDraft(actor._id,String(form.get("id")||""),account);if(result.status==="accepted"||result.status==="partial")await recordMailboxCheck(account,"smtp",true).catch(()=>{});return result;
 }catch{return {status:"uncertain"};}
}

export async function loadLiveSendHistory(_state:SendHistoryResult,form:FormData):Promise<SendHistoryResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 try{
  const account=parseMailboxKey(form.get("account"));if(!account||!imapConfigured(account))return {status:"unavailable"};
 if(!await throttle("creative-history:"+actor._id))return {status:"limited"};
  return await readSendHistory(actor._id,account);
 }catch{return {status:"unavailable"};}
}

export async function checkOutgoingMailbox(_state:SmtpDiagnosticResult,form:FormData):Promise<SmtpDiagnosticResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account"));if(!account||!smtpEnabled(account))return {status:"disabled"};
 try{if(!await throttle("creative-smtp-check-user:"+actor._id)||!await throttle("creative-smtp-check-"+account))return {status:"limited"};const result=await verifyOutgoingMailbox(account);if(result.status==="ok"||result.status==="failed")await recordMailboxCheck(account,"smtp",result.status==="ok").catch(()=>{});return result;}catch{return {status:"failed",diagnostic:{code:"UNKNOWN",stage:"verify"}};}
}
