import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {mailboxFolder,readMailboxAttachment} from "@/lib/creative-mailbox";
import {parseMailboxKey,imapConfigured} from "@/lib/creative-mailbox-config";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const fail=(status:number)=>new Response("Attachment unavailable. Return to the mailbox or use webmail.",{status,headers});
export async function POST(request:Request){
 if(request.headers.get("origin")!=="https://zipruscreative.co.uk")return fail(403);
 const actor=await communicationStaff();if(!actor)return fail(403);
 try{
  const f=await request.formData(),account=parseMailboxKey(f.get("account"));if(!account||!imapConfigured(account))return fail(400);
  if(!await throttle("creative-mailbox-user:"+actor._id)||!await throttle("creative-mailbox-"+account))return fail(429);
  const folder=mailboxFolder(f.get("folder")),uid=String(f.get("uid")||""),validity=String(f.get("validity")||""),index=String(f.get("index")||"");
  if(!folder||!/^\d{1,10}$/.test(uid)||!/^\d{1,2}$/.test(index))return fail(400);
  const a=await readMailboxAttachment(Number(uid),validity,folder,Number(index),account);if(!a)return fail(404);
  return new Response(new Uint8Array(a.content),{headers:{...headers,"Content-Type":"application/octet-stream","Content-Disposition":'attachment; filename="'+a.name+'"',"Content-Security-Policy":"sandbox; default-src 'none'"}});
 }catch{return fail(503);}
}
