"use server";
import {createHash} from "node:crypto";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {parseMailboxKey,imapConfigured} from "@/lib/creative-mailbox-config";
import {readMailboxMessage} from "@/lib/creative-mailbox";
import {emailConversations,channelFilter,normaliseAddress,type EmailConversation} from "@/lib/creative-email";
import {validDueDate} from "@/lib/creative-jobs";
import {ukToday} from "@/lib/creative-finance";

export type MailManagementResult={status:"idle"|"ok"|"saved"|"forbidden"|"invalid"|"limited"|"unavailable"|"stale";matches?:{id:string;subject:string;status:string;followUpDate?:string}[];id?:string;existing?:boolean};
export type FollowUpBrief={status:"idle"|"ok"|"forbidden"|"limited"|"unavailable";due?:number;open?:number;waiting?:number;today?:string;items?:{id:string;subject:string;date:string}[]};
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();

export async function loadRecordedFollowUps(_previous:FollowUpBrief,_form:FormData):Promise<FollowUpBrief>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 try{
  if(!await throttle("hannah-followups:"+staff._id))return {status:"limited"};
  const col=await emailConversations(),today=ukToday(),email=channelFilter("email");
  const filter={...email,status:{$in:["open","waiting"] as EmailConversation["status"][]},followUpDate:{$gte:"2000-01-01",$lte:today}};
  const [due,open,waiting,items]=await Promise.all([col.countDocuments(filter),col.countDocuments({...email,status:"open"}),col.countDocuments({...email,status:"waiting"}),col.find(filter,{projection:{_id:1,subject:1,followUpDate:1}}).sort({followUpDate:1,_id:1}).limit(10).toArray()]);
  return {status:"ok",today,due,open,waiting,items:items.map(r=>({id:r._id,subject:r.subject,date:r.followUpDate||""}))};
 }catch{return {status:"unavailable"};}
}
export async function manageSelectedEmail(_previous:MailManagementResult,f:FormData):Promise<MailManagementResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const account=parseMailboxKey(f.get("account")),uid=val(f,"uid"),validity=val(f,"validity"),mode=val(f,"mode");
 if(!account||!imapConfigured(account)||!/^\d{1,10}$/.test(uid)||!/^\d{1,20}$/.test(validity)||!["lookup","create"].includes(mode))return {status:"invalid"};
 if(mode==="create"&&f.get("confirmed")!=="on")return {status:"invalid"};
 try{
  if(!await throttle("creative-mailbox-user:"+staff._id)||!await throttle("creative-mailbox-"+account))return {status:"limited"};
  const result=await readMailboxMessage(Number(uid),validity,"inbox",account);
  if(result.status!=="ok"||!result.message)return {status:result.status==="stale"?"stale":"unavailable"};
  const m=result.message,address=normaliseAddress("email",m.senderAddress||"");
  if(!address||address.endsWith("@zipruscreative.co.uk"))return {status:"invalid"};
  const col=await emailConversations();
  const filter={...channelFilter("email"),email:address};
  if(mode==="lookup"){
   const rows=await col.find(filter,{projection:{_id:1,subject:1,status:1,followUpDate:1}}).sort({updatedAt:-1}).limit(10).toArray();
   return {status:"ok",matches:rows.map(r=>({id:r._id,subject:r.subject,status:r.status,followUpDate:r.followUpDate}))};
  }
  const note=val(f,"note"),date=val(f,"date");
  if(note.length>400||!validDueDate(date)||(date&&(date<ukToday()||date>"2099-12-31")))return {status:"invalid"};
  const hex=createHash("sha256").update("creative-live-inbox:"+account+":"+validity+":"+uid).digest("hex").slice(0,32);
  const id=hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
  const now=new Date();
  const data:EmailConversation={_id:id,channel:"email",email:address,contactAddress:address,name:"",subject:m.subject.slice(0,180)||"Customer email",status:"open",draft:"",entries:note?[{id:hex,kind:"note",body:note,at:now,by:staff._id}]:[],revision:1,createdAt:now,updatedAt:now,updatedBy:staff._id,liveMailReference:{account,folder:"inbox",uid:Number(uid),validity},...(date?{followUpDate:date,followUpNote:note}: {})};
  const saved=await col.updateOne({_id:id},{$setOnInsert:data},{upsert:true});
  return {status:"saved",id,existing:saved.upsertedCount===0};
 }catch{return {status:"unavailable"};}
}
