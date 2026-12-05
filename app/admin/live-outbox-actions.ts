"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {prepareDraft,sendPreparedDraft,type DraftResult,type SendHistoryResult,readSendHistory,smtpEnabled} from "@/lib/creative-outbox";
export async function prepareLiveEmail(_state:DraftResult,form:FormData):Promise<DraftResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 try{
 if(!await throttle("creative-draft:"+actor._id))return {status:"limited"};
 const files=form.getAll("attachments").filter((f):f is File=>typeof f!=="string"&&f.size>0);
 const text=String(form.get("body")||"").trim();
 if(!text)return {status:"invalid"};
 const signature=form.get("signature")==="on"?"\n\nKind regards,\nZiprus Creative\nPrint | Design | Technology | Digital Solutions\ninfo@zipruscreative.co.uk\nhttps://zipruscreative.co.uk":"";
 return await prepareDraft(actor._id,String(form.get("to")||"").trim(),String(form.get("subject")||"").trim(),text+signature,files);
 }catch{return {status:"unavailable"};}
}
export async function sendLiveEmail(_state:DraftResult,form:FormData):Promise<DraftResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 if(!smtpEnabled())return {status:"disabled"};
 if(form.get("confirmed")!=="on")return {status:"invalid"};
 try{
 if(!await throttle("creative-send-user:"+actor._id)||!await throttle("creative-send-info"))return {status:"limited"};
 return await sendPreparedDraft(actor._id,String(form.get("id")||""));
 }catch{return {status:"uncertain"};}
}

export async function loadLiveSendHistory(_state:SendHistoryResult,_form:FormData):Promise<SendHistoryResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 try{
  if(!await throttle("creative-history:"+actor._id))return {status:"limited"};
  return await readSendHistory(actor._id);
 }catch{return {status:"unavailable"};}
}
