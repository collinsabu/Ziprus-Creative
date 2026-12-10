import "server-only";
import nodemailer from "nodemailer";
import {randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {saveSentCopy,validThreadId,type SentCopyStatus} from "@/lib/creative-mailbox";
import {MAX_EMAIL_ATTACHMENTS,MAX_EMAIL_ATTACHMENT_BYTES,MAX_EMAIL_SOURCE_BYTES} from "@/lib/creative-email-templates";
import {mailHost as host,mailboxAddress,mailboxPassword,smtpConfigured,type MailboxKey} from "@/lib/creative-mailbox-config";
export const smtpEnabled=smtpConfigured;
export type MailDiagnostic={code:string;stage:"compose"|"smtp"|"verify";responseCode?:number;command?:string};
export type SmtpDiagnosticResult={status:"idle"|"ok"|"disabled"|"limited"|"forbidden"|"failed";diagnostic?:MailDiagnostic};
function transportFor(account:MailboxKey){
 return nodemailer.createTransport({host,port:465,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true});
}
function diagnosticFor(error:unknown,stage:MailDiagnostic["stage"]):MailDiagnostic{
 const e=error&&typeof error==="object"?error as Record<string,unknown>:{};
 const codes=["EAUTH","ECONNECTION","ECONNREFUSED","ECONNRESET","ETIMEDOUT","EDNS","ENOTFOUND","EAI_AGAIN","ETLS","ESOCKET","EENVELOPE","EMESSAGE","EPROTOCOL","CERT_HAS_EXPIRED","ERR_TLS_CERT_ALTNAME_INVALID","UNABLE_TO_VERIFY_LEAF_SIGNATURE","SELF_SIGNED_CERT_IN_CHAIN"];
 const code=stage==="compose"?"COMPOSE":typeof e.code==="string"&&codes.includes(e.code)?e.code:"UNKNOWN";
 const commands=["CONN","AUTH","AUTH PLAIN","AUTH LOGIN","AUTH XOAUTH2","EHLO","HELO","STARTTLS","MAIL FROM","RCPT TO","DATA"];
 const command=typeof e.command==="string"&&commands.includes(e.command)?e.command:undefined;
 const responseCode=typeof e.responseCode==="number"&&Number.isInteger(e.responseCode)&&e.responseCode>=400&&e.responseCode<=599?e.responseCode:undefined;
 return {code,stage,...(command?{command}:{}),...(responseCode?{responseCode}:{})};
}
function definiteFailure(d:MailDiagnostic){
 return d.stage==="compose"||d.code==="EAUTH"||["CONN","AUTH","AUTH PLAIN","AUTH LOGIN","AUTH XOAUTH2","EHLO","HELO","STARTTLS"].includes(d.command||"")||!!d.responseCode&&["MAIL FROM","RCPT TO"].includes(d.command||"");
}
export async function verifyOutgoingMailbox(account:MailboxKey):Promise<SmtpDiagnosticResult>{
 if(!smtpEnabled(account))return {status:"disabled"};
 const transport=transportFor(account);
 try{await transport.verify();return {status:"ok"};}
 catch(error){const diagnostic=diagnosticFor(error,"verify");console.warn("Creative SMTP verification failed",{account,...diagnostic});return {status:"failed",diagnostic};}
 finally{transport.close();}
}
function accountFilter(account:MailboxKey){
 return account==="info"?{$or:[{account:"info" as const},{account:{$exists:false}}]}:{account};
}
type StoredAttachment={name:string;size:number;base64:string};
type AttachmentSummary=Pick<StoredAttachment,"name"|"size">;
export type ReplyThread={messageId:string;references:string[]};
type Draft={_id:string;actor:string;account?:MailboxKey;to:string;cc?:string[];bcc?:string[];thread?:ReplyThread;subject:string;body:string;format?:"plain"|"branded";state:"draft"|"sending"|"accepted"|"partial"|"uncertain"|"failed";diagnostic?:MailDiagnostic;createdAt:Date;expiresAt:Date;sentAt?:Date;messageId?:string;attachments?:StoredAttachment[];attachmentCount?:number;sentCopy?:SentCopyStatus;acceptedCount?:number;recipientCount?:number};
export type DraftResult={status:"idle"|"ready"|"accepted"|"partial"|"disabled"|"invalid"|"forbidden"|"limited"|"unavailable"|"uncertain"|"failed"|"already-used";diagnostic?:MailDiagnostic;sentCopy?:SentCopyStatus;acceptedCount?:number;recipientCount?:number;draft?:(Pick<Draft,"_id"|"account"|"to"|"cc"|"bcc"|"subject"|"body"|"thread"|"format">&{attachments?:AttachmentSummary[]})};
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
 const transport=transportFor(account);
 let stage:MailDiagnostic["stage"]="compose";
 try{
  const composer=nodemailer.createTransport({streamTransport:true,buffer:true,newline:"windows",disableFileAccess:true,disableUrlAccess:true});
  const recipients=[draft.to,...(draft.cc||[]),...(draft.bcc||[])];
  // BCC recipients are included only in the SMTP envelope, never the MIME or shared Sent copy.
  const composed=await composer.sendMail({from:{name:"Ziprus Creative",address:user},to:{address:draft.to,name:""},cc:(draft.cc||[]).map(address=>({address,name:""})),subject:draft.subject,text:draft.body,...(draft.format==="branded"?{html:brandedHtml(draft.body)}:{}),messageId,...(draft.thread?{inReplyTo:draft.thread.messageId,references:[...new Set([...draft.thread.references,draft.thread.messageId])]}:{}),attachments:(draft.attachments||[]).map(a=>({filename:a.name,content:Buffer.from(a.base64,"base64"),contentType:"application/octet-stream",contentDisposition:"attachment"})),disableFileAccess:true,disableUrlAccess:true});
  const raw=composed.message;
  if(!Buffer.isBuffer(raw)||raw.length>MAX_EMAIL_SOURCE_BYTES)throw Error("Invalid message source");
  stage="smtp";
  const result=await transport.sendMail({raw,envelope:{from:user,to:recipients},disableFileAccess:true,disableUrlAccess:true});
  const acceptedCount=Array.isArray(result.accepted)?result.accepted.length:0,recipientCount=recipients.length;
  if(!acceptedCount||acceptedCount>recipientCount)throw Error("Unconfirmed acceptance");
  const state=acceptedCount===recipientCount&&!(result.rejected?.length||0)?"accepted" as const:"partial" as const;
  // Once accepted, never convert a Sent-copy or database failure into a retryable send.
  const savedAt=new Date();
  await c.updateOne({_id:id,actor,...accountFilter(account),state:"sending"},{$set:{state,acceptedCount,recipientCount,sentAt:savedAt,body:"",sentCopy:"unconfirmed"},$unset:{attachments:""}}).catch(()=>{});
  const sentCopy=await saveSentCopy(raw,messageId,account).catch(()=>"unconfirmed" as const);
  await c.updateOne({_id:id,actor,...accountFilter(account),state:{$in:["sending","accepted","partial"]}},{$set:{state,acceptedCount,recipientCount,sentAt:savedAt,body:"",sentCopy},$unset:{attachments:""}}).catch(()=>{});
  return {status:state,sentCopy,acceptedCount,recipientCount};
 }catch(error){
  const diagnostic=diagnosticFor(error,stage),state=definiteFailure(diagnostic)?"failed" as const:"uncertain" as const;
  console.warn("Creative SMTP send issue",{account,attemptId:id,state,...diagnostic});
  // Keep history without retaining email content for 90 days. Confirmed failures can be recovered from the reviewed message in the current UI; never auto-retry.
  await c.updateOne({_id:id,actor,...accountFilter(account),state:"sending"},{$set:{state,diagnostic,body:""},$unset:{attachments:""}}).catch(()=>{});
  return {status:state,diagnostic};
 }finally{transport.close();}
}

export type SendHistoryResult={status:"idle"|"ok"|"forbidden"|"limited"|"unavailable";items?:{id:string;to:string;cc?:string[];bcc?:string[];subject:string;state:"sending"|"accepted"|"partial"|"uncertain"|"failed";diagnostic?:MailDiagnostic;at:string;messageId?:string;sentCopy?:SentCopyStatus;attachmentCount?:number;acceptedCount?:number;recipientCount?:number}[]};
export async function readSendHistory(actor:string,account:MailboxKey="info"):Promise<SendHistoryResult>{
 const rows=await (await col()).find({actor,...accountFilter(account),state:{ $in:["sending","accepted","partial","uncertain","failed"]},expiresAt:{$gt:new Date()}},{projection:{_id:1,to:1,cc:1,bcc:1,subject:1,state:1,diagnostic:1,createdAt:1,sentAt:1,messageId:1,sentCopy:1,attachmentCount:1,acceptedCount:1,recipientCount:1}}).sort({createdAt:-1}).limit(30).toArray();
 return {status:"ok",items:rows.flatMap(r=>r.state==="draft"?[]:[{id:r._id,to:r.to,cc:r.cc,bcc:r.bcc,subject:r.subject,state:r.state,diagnostic:r.diagnostic,at:(r.sentAt||r.createdAt).toISOString(),messageId:r.messageId,sentCopy:r.sentCopy,attachmentCount:r.attachmentCount,acceptedCount:r.acceptedCount,recipientCount:r.recipientCount}])};
}
