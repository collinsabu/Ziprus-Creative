"use client";
import {useActionState} from "react";
import Link from "next/link";
import {loadLiveMailbox} from "./live-mailbox-actions";
import type {MailboxResult} from "@/lib/creative-mailbox";
const initial:MailboxResult={status:"idle"};
const messages:Record<MailboxResult["status"],string>={
 idle:"Click Load inbox to test the connection and retrieve current message headers.",
 ok:"Connected securely to the mailbox.",
 unconfigured:"Mailbox configuration is missing or does not match the approved info@ server.",
 forbidden:"Your session has expired or you do not have permission.",
 limited:"Connection test limit reached. Please try again after the next 15-minute window.",
 unavailable:"Could not read the mailbox. Check the credentials, server availability and network access.",
};
const format=(value:string|null)=>value?new Date(value).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"}):"Unknown";
export function LiveMailbox({configured}:{configured:boolean}){
 const [state,action,pending]=useActionState(loadLiveMailbox,initial);
 const snapshot=state.status==="ok"&&!pending?state.snapshot:undefined;
 return <><div className="catalogue-page-heading"><div><h2>Live email · Info mailbox</h2><p>info@zipruscreative.co.uk · Namecheap cPanel</p></div><Link className="action secondary" href="/admin?section=communication&view=inbox&kind=email">Private email drafts</Link></div>
 <section className="cms-media-card"><h2>Read-only connection pilot</h2><p>{configured?"Server configuration present. Connection not confirmed until a successful read.":"Mailbox settings are incomplete or do not match the approved server."}</p><p className="overview-note">Loads up to 30 latest inbox message headers on request. No messages are marked read, changed, deleted, copied into the CRM or sent. Message bodies and attachments are not retrieved.</p><form action={action}><button className="action" disabled={!configured||pending}>{pending?"Connecting…":"Load inbox"}</button></form><p role="status" aria-live="polite">{pending?"Connecting securely to Namecheap…":messages[state.status]}</p></section>
 {snapshot&&<section className="cms-media-card"><h2>Inbox · {snapshot.total} messages</h2><p>Showing {snapshot.headers.length} latest headers · checked {format(snapshot.checkedAt)} UK time.</p><div className="email-thread-list">{snapshot.headers.map(m=><article className="email-thread" key={m.uid}><div><strong>{m.subject}</strong><span>{m.sender}</span><small>{format(m.receivedAt)} · {m.seen?"Read":"Unread"}</small></div></article>)}{!snapshot.headers.length&&<p className="catalogue-empty">Inbox is empty.</p>}</div></section>}
 <p className="overview-note">Use cPanel webmail for full messages and replies until live sending and message detail have been separately tested.</p></>;
}
