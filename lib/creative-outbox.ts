import "server-only";
import nodemailer from "nodemailer";
import {randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {saveSentCopy,validThreadId,type SentCopyStatus} from "@/lib/creative-mailbox";
import {MAX_EMAIL_ATTACHMENTS,MAX_EMAIL_ATTACHMENT_BYTES,MAX_EMAIL_SOURCE_BYTES} from "@/lib/creative-email-templates";
import {mailHost as host,mailboxAddress,mailboxPassword,smtpConfigured,type MailboxKey} from "@/lib/creative-mailbox-config";
export const smtpEnabled=smtpConfigured;
function accountFilter(account:MailboxKey){
 return account==="info"?{$or:[{account:"info" as const},{account:{$exists:false}}]}:{account};
}
type StoredAttachment={name:string;size:number;base64:string};
type AttachmentSummary=Pick<StoredAttachment,"name"|"size">;
export type ReplyThread={messageId:string;references:string[]};
type Draft={_id:string;actor:string;account?:MailboxKey;to:string;cc?:string[];bcc?:string[];thread?:ReplyThread;subject:string;body:string;format?:"plain"|"branded";state:"draft"|"sending"|"accepted"|"partial"|"uncertain";createdAt:Date;expiresAt:Date;sentAt?:Date;messageId?:string;attachments?:StoredAttachment[];attachmentCount?:number;sentCopy?:SentCopyStatus;acceptedCount?:number;recipientCount?:number};
export type DraftResult={status:"idle"|"ready"|"accepted"|"partial"|"disabled"|"invalid"|"forbidden"|"limited"|"unavailable"|"uncertain"|"already-used";sentCopy?:SentCopyStatus;acceptedCount?:number;recipientCount?:number;draft?:(Pick<Draft,"_id"|"account"|"to"|"cc"|"bcc"|"subject"|"body"|"thread"|"format">&{attachments?:AttachmentSummary[]})};
const col=async()=>{const c=(await getDatabase()).collection<Draft>("creative_live_mail_drafts");await c.createIndex({expiresAt:1},{expireAfterSeconds:0});return c;};
function validAddress(to:string){
 return to.length<=254&&/^[a-zA-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(to)&&!to.includes("..");
}
function parseCopies(raw:string):string[]|null{
 if(raw.length>1270||/[\r\n\x00-\x1f\x7f]/.test(raw))return null;
 if(!raw.trim())return [];
 const addresses=raw.split(/[;,]/).map(s=>s.trim());
 return addresses.length<=4&&addresses.every(validAddress)?addresses:null;
}
export async function prepareDraft(actor:string,to:string,subject:string,body:string,files:File[]=[],ccRaw="",bccRaw="",thread?:ReplyThread,format:"plain"|"branded"="plain",account:MailboxKey="info"):Promise<DraftResult>{
 const cc=parseCopies(ccRaw),bcc=parseCopies(bccRaw);
 if(!cc||!bcc||!validAddress(to)||1+cc.length+bcc.length>5||new Set([to,...cc,...bcc].map(a=>a.toLowerCase())).size!==1+cc.length+bcc.length||!subject||subject.length>200||/[\r\n\x00-\x1f\x7f]/.test(subject)||!body||body.length>12000||body.includes("\x00"))return {status:"invalid"};
 if(thread&&(!validThreadId(thread.messageId)||thread.references.length>9||!thread.references.every(validThreadId)))return {status:"invalid"};
 const attachments:StoredAttachment[]=[];
 if(files.length>MAX_EMAIL_ATTACHMENTS||files.reduce((n,f)=>n+f.size,0)>MAX_EMAIL_ATTACHMENT_BYTES)return {status:"invalid"};
 for(const f of files){
  const name=f.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);
  if(!f.size||!name||name.startsWith(".")||!/\.(pdf|png|jpe?g|docx|xlsx|txt)$/i.test(name))return {status:"invalid"};
  const bytes=Buffer.from(await f.arrayBuffer());
  if(bytes.length!==f.size)return {status:"invalid"};
  attachments.push({name,size:bytes.length,base64:bytes.toString("base64")});
 }
 const d:Draft={_id:randomUUID(),actor,account,to,cc,bcc,...(thread?{thread}:{}),subject,body,format,attachments,attachmentCount:attachments.length,state:"draft",createdAt:new Date(),expiresAt:new Date(Date.now()+30*60000)};
 await (await col()).insertOne(d);
 return {status:"ready",draft:{_id:d._id,account:d.account,to:d.to,cc:d.cc,bcc:d.bcc,thread:d.thread,subject:d.subject,body:d.body,format:d.format,attachments:attachments.map(({name,size})=>({name,size}))}};
}
function escapeHtml(text:string){const entities:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};return text.replace(/[&<>"']/g,c=>entities[c]||c);}
function brandedHtml(text:string){
 const paragraphs=text.replace(/\r\n?/g,"\n").split(/\n[ \t]*\n/).map(p=>'<p style="margin:0 0 16px;white-space:normal">'+escapeHtml(p).replace(/\n/g,"<br>")+"</p>").join("");
 return '<!doctype html><html lang="en-GB"><body style="margin:0;background:#f3f5f8;color:#172b49;font-family:Arial,sans-serif;font-size:15px;line-height:1.6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:white;border:1px solid #e0e6ed"><tr><td style="padding:20px 26px;border-top:4px solid #235b9a;border-bottom:1px solid #e0e6ed;font-weight:bold;font-size:22px;color:#172b49">Ziprus Creative</td></tr><tr><td style="padding:26px;overflow-wrap:anywhere">'+paragraphs+'</td></tr></table></td></tr></table></body></html>';
}
export async function sendPreparedDraft(actor:string,id:string,account:MailboxKey="info"):Promise<DraftResult>{
 if(!smtpEnabled(account))return {status:"disabled"};
 if(!/^[0-9a-f-]{36}$/.test(id))return {status:"invalid"};
 const user=mailboxAddress(account);
 const c=await col(),messageId="<"+id+"@zipruscreative.co.uk>";
 const draft=await c.findOneAndUpdate({_id:id,actor,...accountFilter(account),state:"draft",expiresAt:{$gt:new Date()}},{$set:{state:"sending",messageId,expiresAt:new Date(Date.now()+90*86400000)}},{returnDocument:"after"});
 if(!draft)return {status:"already-used"};
 const transport=nodemailer.createTransport({host,port:465,secure:true,auth:{user,pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true});
 try{
  const composer=nodemailer.createTransport({streamTransport:true,buffer:true,newline:"windows",disableFileAccess:true,disableUrlAccess:true});
  const recipients=[draft.to,...(draft.cc||[]),...(draft.bcc||[])];
  // BCC recipients are included only in the SMTP envelope, never the MIME or shared Sent copy.
  const composed=await composer.sendMail({from:{name:"Ziprus Creative",address:user},to:{address:draft.to,name:""},cc:(draft.cc||[]).map(address=>({address,name:""})),subject:draft.subject,text:draft.body,...(draft.format==="branded"?{html:brandedHtml(draft.body)}:{}),messageId,...(draft.thread?{inReplyTo:draft.thread.messageId,references:[...new Set([...draft.thread.references,draft.thread.messageId])]}:{}),attachments:(draft.attachments||[]).map(a=>({filename:a.name,content:Buffer.from(a.base64,"base64"),contentType:"application/octet-stream",contentDisposition:"attachment"})),disableFileAccess:true,disableUrlAccess:true});
  const raw=composed.message;
  if(!Buffer.isBuffer(raw)||raw.length>MAX_EMAIL_SOURCE_BYTES)throw Error("Invalid message source");
  const result=await transport.sendMail({raw,envelope:{from:user,to:recipients},disableFileAccess:true,disableUrlAccess:true});
  const acceptedCount=Array.isArray(result.accepted)?result.accepted.length:0,recipientCount=recipients.length;
  if(!acceptedCount||acceptedCount>recipientCount)throw Error("Unconfirmed acceptance");
  const state=acceptedCount===recipientCount&&!result.rejected.length?"accepted" as const:"partial" as const;
  // Once accepted, never convert a Sent-copy or database failure into a retryable send.
  const savedAt=new Date();
  await c.updateOne({_id:id,actor,...accountFilter(account),state:"sending"},{$set:{state,acceptedCount,recipientCount,sentAt:savedAt,body:"",sentCopy:"unconfirmed"},$unset:{attachments:""}}).catch(()=>{});
  const sentCopy=await saveSentCopy(raw,messageId,account).catch(()=>"unconfirmed" as const);
  await c.updateOne({_id:id,actor,...accountFilter(account),state:{$in:["sending","accepted","partial"]}},{$set:{state,acceptedCount,recipientCount,sentAt:savedAt,body:"",sentCopy},$unset:{attachments:""}}).catch(()=>{});
  return {status:state,sentCopy,acceptedCount,recipientCount};
 }catch{
  // SMTP may have accepted a message before the connection failed. Never automatically retry.
  await c.updateOne({_id:id,actor,...accountFilter(account),state:"sending"},{$set:{state:"uncertain",body:""},$unset:{attachments:""}}).catch(()=>{});
  return {status:"uncertain"};
 }finally{transport.close();}
}

export type SendHistoryResult={status:"idle"|"ok"|"forbidden"|"limited"|"unavailable";items?:{id:string;to:string;cc?:string[];bcc?:string[];subject:string;state:"sending"|"accepted"|"partial"|"uncertain";at:string;messageId?:string;sentCopy?:SentCopyStatus;attachmentCount?:number;acceptedCount?:number;recipientCount?:number}[]};
export async function readSendHistory(actor:string,account:MailboxKey="info"):Promise<SendHistoryResult>{
 const rows=await (await col()).find({actor,...accountFilter(account),state:{$in:["sending","accepted","partial","uncertain"]},expiresAt:{$gt:new Date()}},{projection:{_id:1,to:1,cc:1,bcc:1,subject:1,state:1,createdAt:1,sentAt:1,messageId:1,sentCopy:1,attachmentCount:1,acceptedCount:1,recipientCount:1}}).sort({createdAt:-1}).limit(30).toArray();
 return {status:"ok",items:rows.flatMap(r=>r.state==="draft"?[]:[{id:r._id,to:r.to,cc:r.cc,bcc:r.bcc,subject:r.subject,state:r.state,at:(r.sentAt||r.createdAt).toISOString(),messageId:r.messageId,sentCopy:r.sentCopy,attachmentCount:r.attachmentCount,acceptedCount:r.acceptedCount,recipientCount:r.recipientCount}])};
}
