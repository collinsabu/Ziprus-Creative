import "server-only";
import {ImapFlow} from "imapflow";
import {simpleParser} from "mailparser";
import {sanitiseMailboxHtml,type MailHtml} from "@/lib/creative-mail-html";
import {MAX_EMAIL_SOURCE_BYTES} from "@/lib/creative-email-templates";

import {mailHost as host,mailboxAddress,mailboxPassword,imapConfigured,type MailboxKey} from "@/lib/creative-mailbox-config";
export const mailboxConfigured=imapConfigured;
export const mailboxFolders=["inbox","sent","drafts","archive","junk","trash"] as const;
export type MailboxFolder=typeof mailboxFolders[number];
export function mailboxFolder(value:unknown):MailboxFolder|null{return typeof value==="string"&&mailboxFolders.some(f=>f===value)?value as MailboxFolder:null;}
const specialUse={sent:"\\Sent",drafts:"\\Drafts",archive:"\\Archive",junk:"\\Junk",trash:"\\Trash"};
async function resolveFolder(client:ImapFlow,folder:MailboxFolder){
 if(folder==="inbox")return "INBOX";
 const folders=await client.list();
 const match=folders.find(f=>f.specialUse===specialUse[folder]&&!f.flags.has("\\Noselect"));
 if(!match)throw Error("Folder not available");
 return match.path;
}
export type MailboxHeader={uid:number;sender:string;subject:string;receivedAt:string|null;seen:boolean};
export type MailboxSnapshot={total:number;folder:MailboxFolder;page:number;pages:number;uidValidity:string;headers:MailboxHeader[];checkedAt:string};
export type MailboxResult={status:"idle"|"ok"|"unconfigured"|"forbidden"|"limited"|"unavailable";snapshot?:MailboxSnapshot};
// Headers are untrusted text; strip control/bidi characters and limit presentation size.
function plain(value:unknown,max:number){return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,max):"";}
export async function readMailboxHeaders(folder:MailboxFolder="inbox",requestedPage=1,account:MailboxKey="info"):Promise<MailboxSnapshot>{
 if(!mailboxConfigured(account))throw new Error("Mailbox is not configured");
 const client=new ImapFlow({
   host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},
   tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},
   logger:false,logRaw:false,disableAutoIdle:true,
   connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024,
 });
 // No provider error strings, credentials or raw messages are logged.
 client.on("error",()=>{});
 let expired=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{
   await client.connect();
   if(expired)throw new Error("Mailbox timed out");
   const path=await resolveFolder(client,folder);
   const lock=await client.getMailboxLock(path,{readOnly:true});
   try{
     if(!client.mailbox||expired)throw new Error("Mailbox unavailable");
     const total=client.mailbox.exists;
     const pages=Math.max(1,Math.ceil(total/30)),page=Math.max(1,Math.min(pages,requestedPage)),end=total-(page-1)*30;
     const headers:MailboxHeader[]=[];
     if(end>0){
       // Sequence range is scoped to this connection; UID is informational only.
       for await(const m of client.fetch(`${Math.max(1,end-29)}:${end}`,{uid:true,envelope:true,flags:true,internalDate:true})){
         if(expired)throw new Error("Mailbox timed out");
         if(headers.length>=30)break;
         const sender=folder==="sent"?m.envelope?.to?.[0]:m.envelope?.from?.[0];
         const address=plain(sender?.address,254),name=plain(sender?.name,160);
         const date=m.internalDate;
         headers.push({uid:m.uid,sender:[name,address].filter(Boolean).join(" · ")||(folder==="sent"?"Unknown recipient":"Unknown sender"),subject:plain(m.envelope?.subject,300)||"(No subject)",receivedAt:date instanceof Date&&Number.isFinite(date.getTime())?date.toISOString():null,seen:m.flags?.has("\\Seen")===true});
       }
     }
     if(expired)throw new Error("Mailbox timed out");
     return {total,folder,page,pages,uidValidity:String(client.mailbox.uidValidity),headers:headers.sort((a,b)=>b.uid-a.uid),checkedAt:new Date().toISOString()};
   }finally{lock.release();}
 }finally{
   clearTimeout(deadline);
   // End the bounded request without keeping a serverless connection alive.
   client.close();
 }
}

export async function verifyIncomingMailbox(account:MailboxKey):Promise<boolean>{
 if(!imapConfigured(account))return false;
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});let expired=false;const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{await client.connect();if(expired)return false;const lock=await client.getMailboxLock("INBOX",{readOnly:true});try{return !!client.mailbox&&!expired;}finally{lock.release();}}catch{return false;}finally{clearTimeout(deadline);client.close();}
}

export type MessageDetail={uid:number;receivedAt:string|null;subject:string;sender:string;senderAddress?:string;replyAddress:string;recipient:string;messageId?:string;references?:string[];inReplyTo?:string;body:string;bodyLimited:boolean;html?:MailHtml;attachments:{name:string;size:number}[];attachmentCount:number};
export type DetailResult={status:"idle"|"ok"|"forbidden"|"unconfigured"|"limited"|"unavailable"|"stale"|"too-large";message?:MessageDetail};
const maxSource=MAX_EMAIL_SOURCE_BYTES;
async function parsedMailboxMessage<T>(uid:number,validity:string,folder:MailboxFolder,account:MailboxKey,read:(parsed:{text?:string;html?:string|false;references?:string|string[];inReplyTo?:string;attachments:{filename?:string;size:number;content:Buffer}[]},envelope:import("imapflow").FetchMessageObject["envelope"],receivedAt:string|null)=>T):Promise<{status:"ok";value:T}|{status:"unconfigured"|"stale"|"too-large"}>{
 if(!mailboxConfigured(account))return {status:"unconfigured"};
 if(!Number.isSafeInteger(uid)||uid<1||uid>4294967295||!/^\d{1,20}$/.test(validity))return {status:"stale"};
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});
 let expired=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{
  await client.connect();
  const path=await resolveFolder(client,folder);
  const lock=await client.getMailboxLock(path,{readOnly:true});
  try{
   if(!client.mailbox||expired||String(client.mailbox.uidValidity)!==validity)return {status:"stale"};
   const meta=await client.fetchOne(uid,{uid:true,size:true,envelope:true,internalDate:true},{uid:true});
   if(!meta||meta.uid!==uid)return {status:"stale"};
   if(typeof meta.size!=="number"||meta.size>maxSource)return {status:"too-large"};
   const row=await client.fetchOne(uid,{uid:true,source:{start:0,maxLength:maxSource+1}},{uid:true});
   if(!row||row.uid!==uid||!row.source||expired)return {status:"stale"};
   if(row.source.length>maxSource||row.source.length!==meta.size)return {status:"too-large"};
   const parsed=await simpleParser(row.source,{skipHtmlToText:true,skipTextToHtml:true,skipImageLinks:true});
   if(expired)throw Error("Timeout");
   const date=meta.internalDate;
   return {status:"ok",value:read(parsed,meta.envelope,date instanceof Date&&Number.isFinite(date.getTime())?date.toISOString():null)};
  }finally{lock.release();}
 }finally{clearTimeout(deadline);client.close();}
}

export function validThreadId(value:unknown):value is string{
 return typeof value==="string"&&value.length<=254&&/^<[!-~]+@[!-~]+>$/.test(value)&&!/[<>"\\]/.test(value.slice(1,-1));
}
export async function readMailboxMessage(uid:number,validity:string,folder:MailboxFolder="inbox",account:MailboxKey="info"):Promise<DetailResult>{
 const result=await parsedMailboxMessage(uid,validity,folder,account,(parsed,envelope,receivedAt):MessageDetail=>{
 const sender=envelope?.from?.[0],reply=envelope?.replyTo?.[0]||sender;
 const refs=Array.isArray(parsed.references)?parsed.references:typeof parsed.references==="string"?parsed.references.split(/\s+/):[];
 const references=refs.filter(validThreadId).slice(-9);
 const messageId=validThreadId(envelope?.messageId)?envelope.messageId:undefined;
 const text=(parsed.text||"").replace(/[\u0000\u202a-\u202e\u2066-\u2069]/g,"");
 return {uid,receivedAt,messageId,references,inReplyTo:validThreadId(parsed.inReplyTo)?parsed.inReplyTo:undefined,subject:plain(envelope?.subject,300)||"(No subject)",sender:[plain(sender?.name,160),plain(sender?.address,254)].filter(Boolean).join(" · ")||"Unknown sender",senderAddress:plain(sender?.address,254),replyAddress:plain(reply?.address,254),recipient:(envelope?.to||[]).slice(0,10).map(a=>plain(a.address,254)).filter(Boolean).join(", "),body:text.slice(0,24000),html:typeof parsed.html==="string"?sanitiseMailboxHtml(parsed.html)||undefined:undefined,bodyLimited:text.length>24000||(!text&&!!parsed.html),attachments:parsed.attachments.slice(0,25).map(a=>({name:plain(a.filename,180)||"Unnamed attachment",size:a.size})),attachmentCount:parsed.attachments.length};
 });
 return result.status==="ok"?{status:"ok",message:result.value}:result;
}
export async function readMailboxAttachment(uid:number,validity:string,folder:MailboxFolder,index:number,account:MailboxKey="info"){
 if(!Number.isInteger(index)||index<0||index>=25)return null;
 const result=await parsedMailboxMessage(uid,validity,folder,account,parsed=>{
 const a=parsed.attachments[index];
 if(!a||!Buffer.isBuffer(a.content)||a.content.length>maxSource)return null;
 const name=(plain(a.filename,120)||"attachment").replace(/[^a-zA-Z0-9._-]/g,"_").replace(/^\.+/,"")||"attachment";
 return {name,content:a.content};
 });
 return result.status==="ok"?result.value:null;
}

export type SeenResult={status:"idle"|"ok"|"forbidden"|"unconfigured"|"limited"|"unavailable"|"stale";uid?:number;seen?:boolean};
export async function setMailboxSeen(uid:number,validity:string,folder:MailboxFolder,seen:boolean,account:MailboxKey="info"):Promise<SeenResult>{
 if(!mailboxConfigured(account))return {status:"unconfigured"};
 if(!Number.isSafeInteger(uid)||uid<1||uid>4294967295||!/^\d{1,20}$/.test(validity))return {status:"stale"};
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});
 let expired=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{
  await client.connect();
  const path=await resolveFolder(client,folder);
  const lock=await client.getMailboxLock(path,{readOnly:false});
  try{
   if(!client.mailbox||expired||String(client.mailbox.uidValidity)!==validity)return {status:"stale"};
   const before=await client.fetchOne(uid,{uid:true,flags:true},{uid:true});
   if(!before||before.uid!==uid||!before.flags)return {status:"stale"};
   if(before.flags.has("\\Seen")!==seen){
    if(seen)await client.messageFlagsAdd(uid,["\\Seen"],{uid:true});
    else await client.messageFlagsRemove(uid,["\\Seen"],{uid:true});
   }
   const after=await client.fetchOne(uid,{uid:true,flags:true},{uid:true});
   if(!after||after.uid!==uid||!after.flags||expired||after.flags.has("\\Seen")!==seen)return {status:"unavailable"};
   return {status:"ok",uid,seen};
  }finally{lock.release();}
 }finally{clearTimeout(deadline);client.close();}
}

export type SentCopyStatus="saved"|"unconfirmed"|"not-configured";
export async function saveSentCopy(raw:Buffer,messageId:string,account:MailboxKey="info"):Promise<SentCopyStatus>{
 if(!mailboxConfigured(account))return "not-configured";
 if(raw.length>maxSource||!/^<[0-9a-f-]{36}@zipruscreative\.co\.uk>$/.test(messageId))return "unconfirmed";
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});
 let expired=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{
  await client.connect();
  const path=await resolveFolder(client,"sent");
  const lock=await client.getMailboxLock(path,{readOnly:false});
  try{
   if(!client.mailbox||expired)return "unconfirmed";
   const matches=await client.search({header:{"Message-ID":messageId}},{uid:true});
   if(!Array.isArray(matches)||expired)return "unconfirmed";
   if(matches.length)return "saved";
   const result=await client.append(path,raw,["\\Seen"],new Date());
   return result&&!expired?"saved":"unconfirmed";
  }finally{lock.release();}
 }catch{return "unconfirmed";}
 finally{clearTimeout(deadline);client.close();}
}

export const moveDestinations=["inbox","archive","junk","trash"] as const;
export type MoveDestination=typeof moveDestinations[number];
export type MoveResult={status:"idle"|"ok"|"forbidden"|"unconfigured"|"limited"|"unavailable"|"unsupported"|"stale"|"invalid"|"uncertain";uid?:number;destination?:MoveDestination};
export function moveDestination(value:unknown):MoveDestination|null{
 return typeof value==="string"&&moveDestinations.some(f=>f===value)?value as MoveDestination:null;
}
export async function moveMailboxMessage(uid:number,validity:string,folder:MailboxFolder,destination:MoveDestination,account:MailboxKey="info"):Promise<MoveResult>{
 if(!mailboxConfigured(account))return {status:"unconfigured"};
 if(folder===destination||!moveDestination(destination)||folder==="sent"||folder==="drafts")return {status:"invalid"};
 if(!Number.isSafeInteger(uid)||uid<1||uid>4294967295||!/^\d{1,20}$/.test(validity))return {status:"stale"};
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});
 let expired=false,attempted=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{
  await client.connect();
  // Require native MOVE; do not fall back to COPY + DELETE/EXPUNGE.
  if(!client.capabilities.has("MOVE"))return {status:"unsupported"};
  const sourcePath=await resolveFolder(client,folder),targetPath=await resolveFolder(client,destination);
  if(sourcePath===targetPath)return {status:"invalid"};
  const lock=await client.getMailboxLock(sourcePath,{readOnly:false});
  try{
   if(!client.mailbox||expired||String(client.mailbox.uidValidity)!==validity)return {status:"stale"};
   const before=await client.fetchOne(uid,{uid:true},{uid:true});
   if(!before||before.uid!==uid||expired)return {status:"stale"};
   attempted=true;
   const moved=await client.messageMove(uid,targetPath,{uid:true});
   return moved&&!expired?{status:"ok",uid,destination}:{status:"uncertain"};
  }finally{lock.release();}
 }catch{return {status:attempted?"uncertain":"unavailable"};}
 finally{clearTimeout(deadline);client.close();}
}

export async function readTodaysInbox(account:MailboxKey,today:string){
 if(!mailboxConfigured(account))throw Error("Unconfigured");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today))throw Error("Invalid date");
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});
 let expired=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 const dateOf=(date:Date)=>new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 try{
  await client.connect();
  const lock=await client.getMailboxLock("INBOX",{readOnly:true});
  try{
   if(!client.mailbox||expired)throw Error("Unavailable");
   // IMAP SINCE compares calendar dates rather than exact timestamps. Search a day early,
   // then filter by the actual internal date in London to cover timezone boundaries.
   const since=new Date(new Date(today+"T12:00:00Z").getTime()-86400000);
   const matches=await client.search({since},{uid:true});
   if(!Array.isArray(matches)||expired)throw Error("Unavailable");
   const selected=matches.sort((a,b)=>b-a).slice(0,150),headers:MailboxHeader[]=[];
   let fetched=0,unknownDates=0;
   if(selected.length){
    for await(const m of client.fetch(selected,{uid:true,envelope:true,flags:true,internalDate:true},{uid:true})){
     if(expired)throw Error("Timed out");
     fetched++;
     const date=m.internalDate;if(!(date instanceof Date)||!Number.isFinite(date.getTime())){unknownDates++;continue;}
     const p=dateOf(date),get=(k:string)=>p.find(v=>v.type===k)?.value||"";
     if(get("year")+"-"+get("month")+"-"+get("day")!==today)continue;
     const from=m.envelope?.from?.[0];
     headers.push({uid:m.uid,sender:[plain(from?.name,160),plain(from?.address,254)].filter(Boolean).join(" · ")||"Unknown sender",subject:plain(m.envelope?.subject,300)||"(No subject)",receivedAt:date.toISOString(),seen:m.flags?.has("\\Seen")===true});
    }
   }
   if(expired)throw Error("Timed out");
   return {headers:headers.sort((a,b)=>(b.receivedAt||"").localeCompare(a.receivedAt||"")),partial:matches.length>selected.length||fetched!==selected.length||unknownDates>0};
  }finally{lock.release();}
 }finally{clearTimeout(deadline);client.close();}
}

export type ThreadHeader={uid:number;folder:MailboxFolder;validity:string;subject:string;sender:string;recipient:string;date:string|null;selected:boolean};
export type ThreadResult={status:"idle"|"ok"|"limited"|"forbidden"|"unavailable"|"stale"|"no-identifiers";items?:ThreadHeader[];partial?:boolean;folders?:string[]};
export async function readRelatedMail(account:MailboxKey,folder:MailboxFolder,uid:number,validity:string):Promise<ThreadResult>{
 const source=await readMailboxMessage(uid,validity,folder,account);
 if(source.status!=="ok"||!source.message)return {status:source.status==="stale"?"stale":"unavailable"};
 const m=source.message;
 const ids=new Set([m.messageId,m.inReplyTo,...(m.references||[])].filter(validThreadId));
 if(!ids.size)return {status:"no-identifiers"};
 const client=new ImapFlow({host,port:993,secure:true,auth:{user:mailboxAddress(account),pass:mailboxPassword(account)!},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},logger:false,logRaw:false,disableAutoIdle:true,connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,maxResponseSize:4*1024*1024});
 client.on("error",()=>{});
 let expired=false,partial=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 const items:ThreadHeader[]=[{uid,folder,validity,subject:m.subject,sender:m.sender,recipient:m.recipient,date:m.receivedAt,selected:true}],folders:string[]=[];
 try{
  await client.connect();
  for(const f of ["inbox","sent","archive"] as const){
   if(expired){partial=true;break;}
   try{
    const path=await resolveFolder(client,f),lock=await client.getMailboxLock(path,{readOnly:true});
    try{
     if(!client.mailbox||expired)throw Error("Unavailable");
     const currentValidity=String(client.mailbox.uidValidity),total=client.mailbox.exists;
     if(f===folder&&currentValidity!==validity)return {status:"stale"};
     // Bound each folder scan; no substring-based or subject-based grouping.
     if(total>100)partial=true;
     if(total){
      for await(const row of client.fetch(Math.max(1,total-99)+":"+total,{uid:true,envelope:true,headers:["References","In-Reply-To"],internalDate:true})){
       if(expired)throw Error("Timed out");
       if(f===folder&&row.uid===uid&&currentValidity===validity)continue;
       const headerText=Buffer.isBuffer(row.headers)?row.headers.toString("utf8").slice(0,16000):"";
       const refs=(headerText.match(/<[^<>\r\n]+>/g)||[]).filter(validThreadId);
       const related=[row.envelope?.messageId,row.envelope?.inReplyTo,...refs].some(id=>validThreadId(id)&&ids.has(id));
       if(!related)continue;
       const date=row.internalDate,from=row.envelope?.from?.[0];
       items.push({uid:row.uid,folder:f,validity:currentValidity,subject:plain(row.envelope?.subject,300)||"(No subject)",sender:[plain(from?.name,160),plain(from?.address,254)].filter(Boolean).join(" · ")||"Unknown sender",recipient:(row.envelope?.to||[]).slice(0,10).map(a=>plain(a.address,254)).filter(Boolean).join(", "),date:date instanceof Date&&Number.isFinite(date.getTime())?date.toISOString():null,selected:false});
      }
     }
     folders.push(f);
    }finally{lock.release();}
   }catch{partial=true;}
  }
  if(!folders.length)return {status:"unavailable"};
  if(items.length>40)partial=true;
  const sorted=items.filter(x=>!x.selected).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,39);
  return {status:"ok",partial,folders,items:[items[0],...sorted].sort((a,b)=>(a.date||"").localeCompare(b.date||""))};
 }catch{return {status:"unavailable"};}
 finally{clearTimeout(deadline);client.close();}
}
