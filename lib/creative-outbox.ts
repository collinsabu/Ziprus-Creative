import "server-only";
import nodemailer from "nodemailer";
import {randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
const host="server196.web-hosting.com",user="info@zipruscreative.co.uk";
export function smtpEnabled(){return process.env.CREATIVE_SMTP_SEND_ENABLED==="true"&&process.env.CREATIVE_SMTP_HOST?.trim().toLowerCase()===host&&process.env.CREATIVE_SMTP_PORT?.trim()==="465"&&process.env.CREATIVE_EMAIL_USER?.trim().toLowerCase()===user&&Boolean(process.env.CREATIVE_EMAIL_PASSWORD);}
type Draft={_id:string;actor:string;to:string;subject:string;body:string;state:"draft"|"sending"|"accepted"|"uncertain";createdAt:Date;expiresAt:Date;sentAt?:Date;messageId?:string};
export type DraftResult={status:"idle"|"ready"|"accepted"|"disabled"|"invalid"|"forbidden"|"limited"|"unavailable"|"uncertain"|"already-used";draft?:Pick<Draft,"_id"|"to"|"subject"|"body">};
const col=async()=>{const c=(await getDatabase()).collection<Draft>("creative_live_mail_drafts");await c.createIndex({expiresAt:1},{expireAfterSeconds:0});return c;};
export async function prepareDraft(actor:string,to:string,subject:string,body:string):Promise<DraftResult>{
 // One literal ASCII address; no address lists, display names, or header injection.
 if(to.length>254||!/^[a-zA-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(to)||to.includes("..")||!subject||subject.length>200||/[\r\n\x00-\x1f\x7f]/.test(subject)||!body||body.length>12000||body.includes("\x00"))return {status:"invalid"};
 const d:Draft={_id:randomUUID(),actor,to,subject,body,state:"draft",createdAt:new Date(),expiresAt:new Date(Date.now()+30*60000)};
 await (await col()).insertOne(d);
 return {status:"ready",draft:{_id:d._id,to:d.to,subject:d.subject,body:d.body}};
}
export async function sendPreparedDraft(actor:string,id:string):Promise<DraftResult>{
 if(!smtpEnabled())return {status:"disabled"};
 if(!/^[0-9a-f-]{36}$/.test(id))return {status:"invalid"};
 const c=await col(),messageId="<"+id+"@zipruscreative.co.uk>";
 const draft=await c.findOneAndUpdate({_id:id,actor,state:"draft",expiresAt:{$gt:new Date()}},{$set:{state:"sending",messageId,expiresAt:new Date(Date.now()+90*86400000)}},{returnDocument:"after"});
 if(!draft)return {status:"already-used"};
 const transport=nodemailer.createTransport({host,port:465,secure:true,auth:{user,pass:process.env.CREATIVE_EMAIL_PASSWORD!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true});
 try{
  const result=await transport.sendMail({from:{name:"Ziprus Creative",address:user},to:{address:draft.to,name:""},subject:draft.subject,text:draft.body,messageId,envelope:{from:user,to:[draft.to]},disableFileAccess:true,disableUrlAccess:true});
  if(result.accepted.length!==1||result.rejected.length)throw Error("Unconfirmed acceptance");
  await c.updateOne({_id:id,actor,state:"sending"},{$set:{state:"accepted",sentAt:new Date(),body:""}});
  return {status:"accepted"};
 }catch{
  // SMTP may have accepted a message before the connection failed. Never automatically retry.
  await c.updateOne({_id:id,actor,state:"sending"},{$set:{state:"uncertain",body:""}}).catch(()=>{});
  return {status:"uncertain"};
 }finally{transport.close();}
}

export type SendHistoryResult={status:"idle"|"ok"|"forbidden"|"limited"|"unavailable";items?:{id:string;to:string;subject:string;state:"sending"|"accepted"|"uncertain";at:string;messageId?:string}[]};
export async function readSendHistory(actor:string):Promise<SendHistoryResult>{
 const rows=await (await col()).find({actor,state:{$in:["sending","accepted","uncertain"]},expiresAt:{$gt:new Date()}},{projection:{_id:1,to:1,subject:1,state:1,createdAt:1,sentAt:1,messageId:1}}).sort({createdAt:-1}).limit(30).toArray();
 return {status:"ok",items:rows.flatMap(r=>r.state==="draft"?[]:[{id:r._id,to:r.to,subject:r.subject,state:r.state,at:(r.sentAt||r.createdAt).toISOString(),messageId:r.messageId}])};
}
