"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {parseMailboxKey,imapConfigured,smtpConfigured} from "@/lib/creative-mailbox-config";
import {verifyIncomingMailbox} from "@/lib/creative-mailbox";
import {verifyOutgoingMailbox} from "@/lib/creative-outbox";
import {recordMailboxCheck} from "@/lib/creative-mail-connection-evidence";
import {verifyGoogleConnection} from "@/lib/creative-connection-health";
export async function checkGoogleIntegration(f:FormData){
 const actor=await communicationStaff();if(!actor)redirect("/admin?error=forbidden");
 const id=String(f.get("id")||"");
 if(id!=="ga4"&&id!=="search-console")redirect("/admin?section=communication&view=connections");
 let saved=true;try{if(!await throttle("creative-google-health:"+actor._id+":"+id))throw Error("limited");await verifyGoogleConnection(id);}catch{saved=false;}
 revalidatePath("/admin");
 redirect("/admin?section=communication&view=connections"+(saved?"":"&error=marketing&notification="+randomUUID())+"#connection-"+id);
}

export async function checkMailIntegration(f:FormData){
 const actor=await communicationStaff();if(!actor)redirect("/admin?error=forbidden");
 const account=parseMailboxKey(f.get("account"));if(!account)redirect("/admin?section=communication&view=connections#connection-sales-email");
 let saved=true;
 try{
  if(!await throttle("creative-mail-health:"+actor._id)||!await throttle("creative-mail-health-account:"+account))throw Error("limited");
  const jobs:Promise<void>[]=[];
  if(imapConfigured(account))jobs.push((async()=>{const ok=await verifyIncomingMailbox(account);await recordMailboxCheck(account,"imap",ok);})());
  if(smtpConfigured(account))jobs.push((async()=>{const result=await verifyOutgoingMailbox(account);if(result.status==="ok"||result.status==="failed")await recordMailboxCheck(account,"smtp",result.status==="ok");})());
  if(!jobs.length)throw Error("not-configured");
  await Promise.all(jobs);
 }catch{saved=false;}
 revalidatePath("/admin");
 redirect("/admin?section=communication&view=connections"+(saved?"":"&error=marketing&notification="+randomUUID())+"#connection-sales-email");
}
