import "server-only";
import {ImapFlow} from "imapflow";

const host="server196.web-hosting.com";
const user="info@zipruscreative.co.uk";
export function mailboxConfigured(){
 return process.env.CREATIVE_IMAP_HOST?.trim().toLowerCase()===host
   &&process.env.CREATIVE_IMAP_PORT?.trim()==="993"
   &&process.env.CREATIVE_EMAIL_USER?.trim().toLowerCase()===user
   &&Boolean(process.env.CREATIVE_EMAIL_PASSWORD);
}
export type MailboxHeader={uid:number;sender:string;subject:string;receivedAt:string|null;seen:boolean};
export type MailboxSnapshot={total:number;headers:MailboxHeader[];checkedAt:string};
export type MailboxResult={status:"idle"|"ok"|"unconfigured"|"forbidden"|"limited"|"unavailable";snapshot?:MailboxSnapshot};
// Headers are untrusted text; strip control/bidi characters and limit presentation size.
function plain(value:unknown,max:number){return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,max):"";}
export async function readMailboxHeaders():Promise<MailboxSnapshot>{
 if(!mailboxConfigured())throw new Error("Mailbox is not configured");
 const client=new ImapFlow({
   host,port:993,secure:true,auth:{user,pass:process.env.CREATIVE_EMAIL_PASSWORD!},
   tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},
   logger:false,logRaw:false,disableAutoIdle:true,
   connectionTimeout:4000,greetingTimeout:4000,socketTimeout:5000,
 });
 // No provider error strings, credentials or raw messages are logged.
 client.on("error",()=>{});
 let expired=false;
 const deadline=setTimeout(()=>{expired=true;client.close();},12000);
 try{
   await client.connect();
   if(expired)throw new Error("Mailbox timed out");
   const lock=await client.getMailboxLock("INBOX",{readOnly:true});
   try{
     if(!client.mailbox||expired)throw new Error("Mailbox unavailable");
     const total=client.mailbox.exists;
     const headers:MailboxHeader[]=[];
     if(total>0){
       // Sequence range is scoped to this connection; UID is informational only.
       for await(const m of client.fetch(`${Math.max(1,total-29)}:${total}`,{uid:true,envelope:true,flags:true,internalDate:true})){
         if(expired)throw new Error("Mailbox timed out");
         if(headers.length>=30)break;
         const sender=m.envelope?.from?.[0];
         const address=plain(sender?.address,254),name=plain(sender?.name,160);
         const date=m.internalDate;
         headers.push({uid:m.uid,sender:[name,address].filter(Boolean).join(" · ")||"Unknown sender",subject:plain(m.envelope?.subject,300)||"(No subject)",receivedAt:date instanceof Date&&Number.isFinite(date.getTime())?date.toISOString():null,seen:m.flags?.has("\\Seen")===true});
       }
     }
     if(expired)throw new Error("Mailbox timed out");
     return {total,headers:headers.sort((a,b)=>b.uid-a.uid),checkedAt:new Date().toISOString()};
   }finally{lock.release();}
 }finally{
   clearTimeout(deadline);
   // End the bounded request without keeping a serverless connection alive.
   client.close();
 }
}
