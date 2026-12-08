import "server-only";
import {communicationStaff} from "@/lib/creative-communication";
import {facebookPublishingCredential} from "@/lib/creative-facebook";
import {instagramPublishingCredential} from "@/lib/creative-meta";
import {getDatabase} from "@/lib/mongodb";
export type MessagingPlatform="facebook"|"instagram";
export const messagingPlatform=(v:unknown):v is MessagingPlatform=>v==="facebook"||v==="instagram";
export const conversationId=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_=-]{1,512}$/.test(v);
const personId=(v:unknown):v is string=>typeof v==="string"&&/^\d{1,40}$/.test(v);
const clean=(v:unknown,max=4000)=>typeof v==="string"?v.slice(0,max):"";
const graph="https://graph.facebook.com/v27.0";
type Credential={pageId:string;accountId:string;token:string};
type Person={id:string;name:string};
export type Thread={id:string;updated:string;customer:Person|null;snippet:string};
export type Message={id:string;text:string;time:string;direction:"in"|"out"|"unknown";attachment:boolean};
async function get(path:string,token:string,params:Record<string,string>){
 const u=new URL(graph+"/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});const d=await r.json().catch(()=>null);if(!r.ok||!d||d.error){console.warn("Meta inbox read failed",{operation:path.endsWith("/conversations")?"conversations":path.endsWith("/messages")?"messages":"account-link",httpStatus:r.status,code:typeof d?.error?.code==="number"?d.error.code:undefined,subcode:typeof d?.error?.error_subcode==="number"?d.error.error_subcode:undefined});throw Error("meta-unavailable");}return d;
}
function people(data:unknown):Person[]{if(!Array.isArray(data))return [];return data.filter(p=>p&&personId(p.id)).map(p=>({id:p.id,name:clean(p.name||p.username,150)||"Customer"}));}
async function credentials(platform:MessagingPlatform):Promise<Credential>{
 const page=await facebookPublishingCredential();
 if(platform==="facebook")return {pageId:page.id,accountId:page.id,token:page.token};
 const ig=await instagramPublishingCredential(),linked=await get(page.id,page.token,{fields:"instagram_business_account{id}"});
 if(linked.instagram_business_account?.id!==ig.id)throw Error("account-link-unverified");
 return {pageId:page.id,accountId:ig.id,token:page.token};
}
async function threads(platform:MessagingPlatform,c:Credential){
 const r=await get(c.pageId+"/conversations",c.token,{platform:platform==="instagram"?"instagram":"messenger",fields:"id,updated_time,participants",limit:"20"});
 if(!Array.isArray(r.data))throw Error("conversations-unavailable");
 const rows:Thread[]=r.data.filter((v:any)=>v&&conversationId(v.id)).slice(0,20).map((v:any)=>{const participants=people(v.participants?.data),own=participants.filter(p=>p.id===c.accountId||p.id===c.pageId),others=participants.filter(p=>p.id!==c.accountId&&p.id!==c.pageId);return {id:v.id,updated:clean(v.updated_time,80),snippet:"",customer:own.length===1&&others.length===1&&participants.length===2?others[0]:null};});
 return {rows,more:!!r.paging?.next};
}
async function messages(c:Credential,t:Thread){
 const r=await get(encodeURIComponent(t.id)+"/messages",c.token,{fields:"id,created_time,from,to,message,attachments",limit:"20"});
 if(!Array.isArray(r.data))throw Error("messages-unavailable");
 let latestInbound=0;
 const rows:Message[]=r.data.filter((v:any)=>v&&typeof v.id==="string").slice(0,20).map((v:any)=>{
  const sender=v.from?.id,receivers=people(v.to?.data),own=(id:unknown)=>id===c.accountId||id===c.pageId;
  const direction:Message["direction"]=own(sender)?"out":t.customer&&sender===t.customer.id&&receivers.some(p=>own(p.id))?"in":"unknown";
  const time=clean(v.created_time,80),ms=Date.parse(time);if(direction==="in"&&Number.isFinite(ms)&&ms<=Date.now())latestInbound=Math.max(latestInbound,ms);
  return {id:clean(v.id,512),text:clean(v.message),time,direction,attachment:Array.isArray(v.attachments?.data)&&v.attachments.data.length>0};
 }).sort((a:Message,b:Message)=>Date.parse(a.time)-Date.parse(b.time));
 // Conservative: never infer reply eligibility from outbound activity or unknown sender.
 return {rows,more:!!r.paging?.next,replyUntil:latestInbound?latestInbound+24*3600000:0};
}
export async function loadMetaInbox(platform:MessagingPlatform,requested?:string){
 if(!await communicationStaff())throw Error("forbidden");
 const c=await credentials(platform),list=await threads(platform,c),selected=list.rows.find(t=>t.id===requested)||list.rows[0]||null;
 if(!selected)return {...list,selected,messages:[] as Message[],moreMessages:false,replyUntil:0,available:true};
 try{const m=await messages(c,selected);return {...list,selected,messages:m.rows,moreMessages:m.more,replyUntil:m.replyUntil,available:true};}
 catch{return {...list,selected,messages:[] as Message[],moreMessages:false,replyUntil:0,available:false};}
}
export async function sendMetaReply(platform:MessagingPlatform,id:string,text:string,requestId:string){
 const staff=await communicationStaff();if(!staff||!conversationId(id)||!text.trim()||text.length>1000||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(requestId))return "blocked";
 let c:Credential,recipient:string,until:number;
 try{c=await credentials(platform);const list=await threads(platform,c),t=list.rows.find(x=>x.id===id);if(!t?.customer)return "blocked";recipient=t.customer.id;const m=await messages(c,t);until=m.replyUntil;if(until<=Date.now()+10000)return "blocked";}catch{return "blocked";}
 const col=(await getDatabase()).collection<{_id:string;platform:MessagingPlatform;conversationId:string;staffId:string;state:"sending"|"confirmed"|"uncertain";createdAt:Date;providerId?:string}>("creative_meta_message_attempts");
 try{await col.insertOne({_id:requestId,platform,conversationId:id,staffId:staff._id,state:"sending",createdAt:new Date()});}catch{return "uncertain";}
 try{
  if(until<=Date.now())throw Error("window-expired");
  const r=await fetch(graph+"/"+c.pageId+"/messages",{method:"POST",headers:{Authorization:"Bearer "+c.token,"Content-Type":"application/json"},body:JSON.stringify({recipient:{id:recipient},messaging_type:"RESPONSE",message:{text:text.trim()}}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok||d.error||d.recipient_id!==recipient||typeof d.message_id!=="string"||!d.message_id.trim())throw Error("unconfirmed");
  const u=await col.updateOne({_id:requestId,state:"sending"},{$set:{state:"confirmed",providerId:clean(d.message_id,512)}});return u.modifiedCount===1?"confirmed":"uncertain";
 }catch{try{await col.updateOne({_id:requestId,state:"sending"},{$set:{state:"uncertain"}});}catch{}return "uncertain";}
}

export type MetaInboxData=Awaited<ReturnType<typeof loadMetaInbox>>;
