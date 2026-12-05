import "server-only";
import nodemailer from "nodemailer";
import {randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {saveSentCopy,type SentCopyStatus} from "@/lib/creative-mailbox";
const host="server196.web-hosting.com",user="info@zipruscreative.co.uk";
export function smtpEnabled(){return process.env.CREATIVE_SMTP_SEND_ENABLED==="true"&&process.env.CREATIVE_SMTP_HOST?.trim().toLowerCase()===host&&process.env.CREATIVE_SMTP_PORT?.trim()==="465"&&process.env.CREATIVE_EMAIL_USER?.trim().toLowerCase()===user&&Boolean(process.env.CREATIVE_EMAIL_PASSWORD);}
type StoredAttachment={name:string;size:number;base64:string};
type AttachmentSummary=Pick<StoredAttachment,"name"|"size">;
type Draft={_id:string;actor:string;to:string;subject:string;body:string;state:"draft"|"sending"|"accepted"|"uncertain";createdAt:Date;expiresAt:Date;sentAt?:Date;messageId?:string;attachments?:StoredAttachment[];attachmentCount?:number;sentCopy?:SentCopyStatus};
export type DraftResult={status:"idle"|"ready"|"accepted"|"disabled"|"invalid"|"forbidden"|"limited"|"unavailable"|"uncertain"|"already-used";sentCopy?:SentCopyStatus;draft?:(Pick<Draft,"_id"|"to"|"subject"|"body">&{attachments?:AttachmentSummary[]})};
const col=async()=>{const c=(await getDatabase()).collection<Draft>("creative_live_mail_drafts");await c.createIndex({expiresAt:1},{expireAfterSeconds:0});return c;};
export async function prepareDraft(actor:string,to:string,subject:string,body:string,files:File[]=[]):Promise<DraftResult>{
 // One literal ASCII address; no address lists, display names, or header injection.
 if(to.length>254||!/^[a-zA-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(to)||to.includes("..")||!subject||subject.length>200||/[\r\n\x00-\x1f\x7f]/.test(subject)||!body||body.length>12000||body.includes("\x00"))return {status:"invalid"};
 const attachments:StoredAttachment[]=[];
 if(files.length>3||files.reduce((n,f)=>n+f.size,0)>600*1024)return {status:"invalid"};
 for(const f of files){
  const name=f.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);
  if(!f.size||!name||name.startsWith(".")||!/\.(pdf|png|jpe?g|docx|xlsx|txt)$/i.test(name))return {status:"invalid"};
  const bytes=Buffer.from(await f.arrayBuffer());
  if(bytes.length!==f.size)return {status:"invalid"};
  attachments.push({name,size:bytes.length,base64:bytes.toString("base64")});
 }
 const d:Draft={_id:randomUUID(),actor,to,subject,body,attachments,attachmentCount:attachments.length,state:"draft",createdAt:new Date(),expiresAt:new Date(Date.now()+30*60000)};
 await (await col()).insertOne(d);
 return {status:"ready",draft:{_id:d._id,to:d.to,subject:d.subject,body:d.body,attachments:attachments.map(({name,size})=>({name,size}))}};
}
export async function sendPreparedDraft(actor:string,id:string):Promise<DraftResult>{
 if(!smtpEnabled())return {status:"disabled"};
 if(!/^[0-9a-f-]{36}$/.test(id))return {status:"invalid"};
 const c=await col(),messageId="<"+id+"@zipruscreative.co.uk>";
 const draft=await c.findOneAndUpdate({_id:id,actor,state:"draft",expiresAt:{$gt:new Date()}},{$set:{state:"sending",messageId,expiresAt:new Date(Date.now()+90*86400000)}},{returnDocument:"after"});
 if(!draft)return {status:"already-used"};
 const transport=nodemailer.createTransport({host,port:465,secure:true,auth:{user,pass:process.env.CREATIVE_EMAIL_PASSWORD!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true});
 try{
  const composer=nodemailer.createTransport({streamTransport:true,buffer:true,newline:"windows",disableFileAccess:true,disableUrlAccess:true});
  const composed=await composer.sendMail({from:{name:"Ziprus Creative",address:user},to:{address:draft.to,name:""},subject:draft.subject,text:draft.body,messageId,attachments:(draft.attachments||[]).map(a=>({filename:a.name,content:Buffer.from(a.base64,"base64"),contentType:"application/octet-stream",contentDisposition:"attachment"})),disableFileAccess:true,disableUrlAccess:true});
  const raw=composed.message;
  if(!Buffer.isBuffer(raw)||raw.length>2*1024*1024)throw Error("Invalid message source");
  const result=await transport.sendMail({raw,envelope:{from:user,to:[draft.to]},disableFileAccess:true,disableUrlAccess:true});
  if(result.accepted.length!==1||result.rejected.length)throw Error("Unconfirmed acceptance");
  // Once accepted, never convert a Sent-copy or database failure into a retryable send.
  const savedAt=new Date();
  await c.updateOne({_id:id,actor,state:"sending"},{$set:{state:"accepted",sentAt:savedAt,body:"",sentCopy:"unconfirmed"},$unset:{attachments:""}}).catch(()=>{});
  const sentCopy=await saveSentCopy(raw,messageId).catch(()=>"unconfirmed" as const);
  await c.updateOne({_id:id,actor,state:{$in:["sending","accepted"]}},{$set:{state:"accepted",sentAt:savedAt,body:"",sentCopy},$unset:{attachments:""}}).catch(()=>{});
  return {status:"accepted",sentCopy};
 }catch{
  // SMTP may have accepted a message before the connection failed. Never automatically retry.
  await c.updateOne({_id:id,actor,state:"sending"},{$set:{state:"uncertain",body:""},$unset:{attachments:""}}).catch(()=>{});
  return {status:"uncertain"};
 }finally{transport.close();}
}

export type SendHistoryResult={status:"idle"|"ok"|"forbidden"|"limited"|"unavailable";items?:{id:string;to:string;subject:string;state:"sending"|"accepted"|"uncertain";at:string;messageId?:string;sentCopy?:SentCopyStatus;attachmentCount?:number}[]};
export async function readSendHistory(actor:string):Promise<SendHistoryResult>{
 const rows=await (await col()).find({actor,state:{$in:["sending","accepted","uncertain"]},expiresAt:{$gt:new Date()}},{projection:{_id:1,to:1,subject:1,state:1,createdAt:1,sentAt:1,messageId:1,sentCopy:1,attachmentCount:1}}).sort({createdAt:-1}).limit(30).toArray();
 return {status:"ok",items:rows.flatMap(r=>r.state==="draft"?[]:[{id:r._id,to:r.to,subject:r.subject,state:r.state,at:(r.sentAt||r.createdAt).toISOString(),messageId:r.messageId,sentCopy:r.sentCopy,attachmentCount:r.attachmentCount}])};
}
