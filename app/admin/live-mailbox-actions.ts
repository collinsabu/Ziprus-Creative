"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {recordMailboxCheck} from "@/lib/creative-mail-connection-evidence";
import {throttle} from "@/lib/cms-auth";
import {mailboxConfigured,mailboxFolder,readMailboxHeaders,readMailboxMessage,setMailboxSeen,moveMailboxMessage,moveDestination,readRelatedMail,type ThreadResult,type MoveResult,type SeenResult,type MailboxResult,type DetailResult} from "@/lib/creative-mailbox";
import {parseMailboxKey,type MailboxKey} from "@/lib/creative-mailbox-config";
async function permitted(id:string,account:MailboxKey){return await throttle("creative-mailbox-user:"+id)&&await throttle("creative-mailbox-"+account);}
export async function loadLiveMailbox(_previous:MailboxResult,form:FormData):Promise<MailboxResult>{
 const actor=await communicationStaff();
 if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account"));if(!account||!mailboxConfigured(account))return {status:"unconfigured"};
 try{
   if(!await permitted(actor._id,account))return {status:"limited"};
   const folder=mailboxFolder(form.get("folder"))||"inbox";
   const raw=String(form.get("page")||"1"),page=/^\d{1,6}$/.test(raw)?Math.max(1,Number(raw)):1;
   const snapshot=await readMailboxHeaders(folder,page,account);await recordMailboxCheck(account,"imap",true,new Date(snapshot.checkedAt)).catch(()=>{});return {status:"ok",snapshot};
 }catch{console.warn("Live mailbox read unavailable");return {status:"unavailable"};}
}
export async function openLiveMessage(_previous:DetailResult,form:FormData):Promise<DetailResult>{
 const actor=await communicationStaff();
 if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account"));if(!account||!mailboxConfigured(account))return {status:"unconfigured"};
 try{
  if(!await permitted(actor._id,account))return {status:"limited"};
  const uid=String(form.get("uid")||""),validity=String(form.get("validity")||"");
  if(!/^\d{1,10}$/.test(uid))return {status:"stale"};
  const folder=mailboxFolder(form.get("folder"));if(!folder)return {status:"stale"};
  return await readMailboxMessage(Number(uid),validity,folder,account);
 }catch{console.warn("Live message read unavailable");return {status:"unavailable"};}
}

export async function changeLiveMessageSeen(_previous:SeenResult,form:FormData):Promise<SeenResult>{
 const actor=await communicationStaff();
 if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account"));if(!account||!mailboxConfigured(account))return {status:"unconfigured"};
 try{
  if(!await permitted(actor._id,account))return {status:"limited"};
  const uid=String(form.get("uid")||""),validity=String(form.get("validity")||"");
  const folder=mailboxFolder(form.get("folder")),seen=form.get("seen");
  if(!folder||!/^\d{1,10}$/.test(uid)||(seen!=="true"&&seen!=="false"))return {status:"stale"};
  return await setMailboxSeen(Number(uid),validity,folder,seen==="true",account);
 }catch{return {status:"unavailable"};}
}

export async function moveLiveMessage(_previous:MoveResult,form:FormData):Promise<MoveResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account"));if(!account||!mailboxConfigured(account))return {status:"unconfigured"};
 try{
  if(form.get("confirmed")!=="on")return {status:"invalid"};
  const uid=String(form.get("uid")||""),validity=String(form.get("validity")||"");
  const folder=mailboxFolder(form.get("folder")),destination=moveDestination(form.get("destination"));
  if(!folder||!destination||!/^\d{1,10}$/.test(uid))return {status:"invalid"};
  if(!await permitted(actor._id,account))return {status:"limited"};
  return await moveMailboxMessage(Number(uid),validity,folder,destination,account);
 }catch{return {status:"uncertain"};}
}

export async function loadLiveThread(_previous:ThreadResult,form:FormData):Promise<ThreadResult>{
 const actor=await communicationStaff();if(!actor)return {status:"forbidden"};
 const account=parseMailboxKey(form.get("account")),folder=mailboxFolder(form.get("folder")),uid=String(form.get("uid")||""),validity=String(form.get("validity")||"");
 if(!account||!mailboxConfigured(account)||!folder||!/^\d{1,10}$/.test(uid)||!/^\d{1,20}$/.test(validity))return {status:"stale"};
 try{
  if(!await permitted(actor._id,account))return {status:"limited"};
  return await readRelatedMail(account,folder,Number(uid),validity);
 }catch{return {status:"unavailable"};}
}
