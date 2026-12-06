"use client";
import {useActionToast} from "./admin-toasts";
import Link from "next/link";
import {useActionState} from "react";
import {manageSelectedEmail,type MailManagementResult} from "./hannah-email-management-actions";
import type {MailboxAccount} from "@/lib/creative-mailbox-config";
import type {MessageDetail} from "@/lib/creative-mailbox";
const root="/admin?section=communication&view=inbox&kind=email";
const link=(id:string)=>root+"&item="+encodeURIComponent(id)+"#email-thread";
export function HannahEmailManagement({account,message,validity}:{account:MailboxAccount;message:MessageDetail;validity:string}){
 const [state,action,pending]=useActionState(manageSelectedEmail,{status:"idle"} as MailManagementResult);
 useActionToast(state,state.status==="idle"||state.status==="ok"?null:state.status==="saved"?{kind:state.existing?"info":"success",title:state.existing?"Conversation already exists":"Private conversation created"}:{kind:"error",title:"Conversation could not be saved",message:"Check the mailbox and try again."});
 const hidden=<><input type="hidden" name="account" value={account.key}/><input type="hidden" name="uid" value={message.uid}/><input type="hidden" name="validity" value={validity}/></>;
 return <details className="zc-mail-compose"><summary>Customer conversation &amp; follow-up</summary><div className="zc-hannah-review">
 <p>Find private conversation records matching the original sender's email address. A match does not establish identity or link a verified customer account.</p>
 <form action={action}>{hidden}<button name="mode" value="lookup" className="zc-mail-quiet" disabled={pending}>{pending?"Checking…":"Find existing conversations"}</button></form>
 {state.status==="ok"&&<div>{state.matches?.length?state.matches.map(r=><p key={r.id}><Link href={link(r.id)}>{r.subject}</Link> · {r.status}{r.followUpDate?" · follow-up "+r.followUpDate:""}</p>):<p>No exact-email conversation matches found.</p>}</div>}
 <form action={action} className="staff-form">{hidden}<input type="hidden" name="mode" value="create"/><h3>Create private follow-up record</h3><p>Sender: {message.senderAddress||"Unavailable"}. This saves the original subject and sender address, not the full email or attachments. It does not create a customer login, quotation or order.</p><label>Follow-up date (optional, UK)<input type="date" name="date"/></label><label>Internal action / note<textarea name="note" maxLength={400} rows={3}/></label><label><span><input type="checkbox" name="confirmed" required/> I checked existing records and want to create a private conversation for this email.</span></label><button className="action" disabled={pending||!message.senderAddress||state.status==="saved"}>{pending?"Working…":"Create conversation"}</button></form>
 {state.status==="saved"&&state.id&&<p role="status">{state.existing?"This email already has a saved record; it was not changed.":"Private conversation created."} <Link href={link(state.id)}>Open conversation →</Link></p>}
 {state.status!=="idle"&&state.status!=="ok"&&state.status!=="saved"&&<p role="alert">{state.status==="limited"?"Request limit reached. Try again later.":state.status==="stale"?"Original email changed or moved. Reload the inbox.":"Could not confirm the request. Check the sender and mailbox before trying again."}</p>}
 <p><Link href="/admin?section=customers">Review verified customer accounts →</Link> · <Link href="/admin?section=pipeline">Review sales requests and quotations →</Link></p>
 </div></details>;
}
