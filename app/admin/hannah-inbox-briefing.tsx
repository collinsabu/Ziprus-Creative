"use client";
import {useActionToast} from "./admin-toasts";
import {useActionState,useState} from "react";
import Link from "next/link";
import {reviewEmail} from "@/lib/hannah-email-review";
import type {MailboxSnapshot} from "@/lib/creative-mailbox";
import {loadRecordedFollowUps,type FollowUpBrief} from "./hannah-email-management-actions";
import {AdminIcon} from "./admin-icon";
const ukDate=(s:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(s));
const root="/admin?section=communication&view=inbox&kind=email";
export function HannahInboxBriefing({snapshot}:{snapshot?:MailboxSnapshot}){
 const [expanded,setExpanded]=useState(false);
 const [followups,load,pending]=useActionState(loadRecordedFollowUps,{status:"idle"} as FollowUpBrief);
 useActionToast(followups,followups.status==="idle"?null:{kind:followups.status==="ok"?"success":"error",title:followups.status==="ok"?"Follow-up briefing ready":"Follow-up records unavailable"});
 const inbox=snapshot?.folder==="inbox"?snapshot:undefined;
 const rows=inbox?.headers.map(h=>({h,review:reviewEmail(h.subject,"",false)}))||[];
 const today=inbox?ukDate(inbox.checkedAt):"";
 const todayCount=rows.filter(({h})=>h.receivedAt&&ukDate(h.receivedAt)===today).length;
 const unread=rows.filter(({h})=>!h.seen).length;
 const possible=rows.filter(({review})=>review.opportunity.startsWith("Possible"));
 const urgent=rows.filter(({review})=>review.signals.length>0);
 return <section className="zc-mail-compose"><div className="zc-mail-tools"><AdminIcon kind="sparkles"/><h2>Hannah · Inbox briefing</h2><button type="button" className="zc-mail-quiet" onClick={()=>setExpanded(v=>!v)}>{expanded?"Hide briefing":"Show briefing"}</button></div>
 {expanded&&<div className="zc-hannah-review">
 <h3>Current mailbox · daily snapshot</h3>{inbox?<><p>Page {inbox.page} of {inbox.pages} · {rows.length} loaded messages of {inbox.total}. Counts below are for this page only, as at the last refresh.</p><div className="zc-hannah-facts">{[{label:"Arrived today (UK)",n:todayCount},{label:"Unread on page",n:unread},{label:"Possible enquiries",n:possible.length},{label:"Attention keywords",n:urgent.length}].map(x=><div key={x.label}><small>{x.label}</small><strong>{x.n}</strong></div>)}</div><p>Subject-line signals only, not confirmed opportunities or urgency. Open each message in the inbox for a full preview review.</p>
 <h3>Possible sales enquiries</h3>{possible.length?possible.map(({h,review})=><p key={h.uid}><strong>{h.subject}</strong> · {review.category}</p>):<p>No matching sales keywords on this page.</p>}
 <h3>Messages needing attention</h3>{urgent.length?urgent.map(({h})=><p key={h.uid}>{h.subject}</p>):<p>No attention keywords found on this page.</p>}</>:<p>Load the Inbox to review a current page. No mailbox data has been estimated.</p>}
 <h3>Recorded follow-ups · all email conversations</h3><p>These are internal reminders across recorded email conversations, not inferred from read status or the live mailbox.</p><form action={load}><button className="zc-mail-quiet" disabled={pending}>{pending?"Loading…":"Load recorded follow-ups"}</button></form>
 {followups.status==="ok"&&<><div className="zc-hannah-facts">{[{label:"Due / overdue",n:followups.due},{label:"Open",n:followups.open},{label:"Waiting",n:followups.waiting}].map(x=><div key={x.label}><small>{x.label}</small><strong>{x.n}</strong></div>)}</div>{followups.items?.map(r=><p key={r.id}><Link href={root+"&item="+encodeURIComponent(r.id)+"#email-thread"}>{r.subject}</Link> · {r.date}</p>)}<Link href={root+"&status=due"}>View all due follow-ups →</Link></>}
 {followups.status!=="ok"&&followups.status!=="idle"&&<p role="alert">Follow-up records unavailable; no totals assumed.</p>}
 <Link href="/admin?section=assistant#hannah-ask">Ask Hannah about business communications →</Link>
 </div>}</section>;
}
