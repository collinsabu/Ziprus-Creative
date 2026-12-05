"use client";
import {useActionState,useState,useRef,useEffect} from "react";
import {AdminIcon} from "./admin-icon";
import "./live-mailbox.css";
import Link from "next/link";
import {loadLiveMailbox,openLiveMessage,changeLiveMessageSeen} from "./live-mailbox-actions";
import {prepareLiveEmail,sendLiveEmail,loadLiveSendHistory} from "./live-outbox-actions";
import type {MailboxResult,DetailResult,MessageDetail,MailboxFolder,SeenResult} from "@/lib/creative-mailbox";
import type {DraftResult,SendHistoryResult} from "@/lib/creative-outbox";
const folders:MailboxFolder[]=["inbox","sent","drafts","archive","junk","trash"];
const initial:MailboxResult={status:"idle"};
const messages:Record<MailboxResult["status"],string>={idle:"Load inbox to test the connection.",ok:"Connected securely to the mailbox.",unconfigured:"Mailbox configuration is incomplete.",forbidden:"Session expired or permission denied.",limited:"Connection limit reached. Try after the next 15-minute window.",unavailable:"Could not load folder. Check the connection or choose an available folder."};
const format=(value:string|null)=>value?new Date(value).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"}):"Unknown";
const detailMessages:Record<DetailResult["status"],string>={idle:"Select an email.",ok:"Message loaded.",forbidden:"Permission denied.",unconfigured:"Mailbox settings missing.",limited:"Connection limit reached.",unavailable:"Could not retrieve message.",stale:"Message no longer matches this folder. Refresh the list.", "too-large":"Message exceeds the 2 MB safe preview limit. Open it in webmail."};
const draftMessages:Record<DraftResult["status"],string>={idle:"",ready:"Draft prepared. Review all fields before sending.",accepted:"SMTP server accepted the message. Delivery is not guaranteed.",disabled:"Sending is disabled until approved.",invalid:"Check the address, subject, message and confirmation.",forbidden:"Permission denied.",limited:"Request limit reached.",unavailable:"Could not prepare the draft.",uncertain:"Sending outcome uncertain. Check webmail or delivery logs before attempting again.","already-used":"Draft expired or already processed. Do not resend without checking."};
function Compose({message,sending,forward=false}:{message?:MessageDetail;sending:boolean;forward?:boolean}){
 const forwardedText=forward&&message?["","---------- Forwarded message ----------","From: "+message.sender,"Date: "+format(message.receivedAt),"Subject: "+message.subject,"",message.body].join("\n"):"";
 const [draft,prepare,preparing]=useActionState(prepareLiveEmail,{status:"idle"} as DraftResult);
 const [sent,send,working]=useActionState(sendLiveEmail,{status:"idle"} as DraftResult);
 const locked=sent.status!=="idle"&&sent.status!=="invalid"&&sent.status!=="limited"&&sent.status!=="disabled";
 return <section className="zc-mail-compose"><h2>{forward?"Forward email":message?"Reply":"New email"}</h2><p>{forward?"Forwarding plain text only. Original attachments are not included. Review the complete message and recipient.":"One customer-service recipient only. No attachments, bulk email or automatic sending."}</p>
 <form action={prepare} className="staff-form"><label>To<input type="email" name="to" required maxLength={254} defaultValue={forward?"":message?.replyAddress||""}/></label><label>Subject<input name="subject" required maxLength={200} defaultValue={message?(forward?(/^fwd:/i.test(message.subject)?message.subject:"Fwd: "+message.subject):(/^re:/i.test(message.subject)?message.subject:"Re: "+message.subject)).slice(0,200):""}/></label><label>Message<textarea name="body" rows={6} required maxLength={12000} defaultValue={forwardedText}/></label><button className="action" disabled={preparing||working||locked}>{preparing?"Preparing…":"Prepare for review"}</button></form><p role="status">{draftMessages[draft.status]}</p>
 {draft.draft&&!locked&&<div><h3>Review exact message</h3><p>To: {draft.draft.to}</p><p>Subject: {draft.draft.subject}</p><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{draft.draft.body}</p><form action={send} className="staff-form"><input type="hidden" name="id" value={draft.draft._id}/><label><span><input type="checkbox" name="confirmed" required/> I have checked the recipient and message and authorise this send.</span></label><button className="action" disabled={!sending||working||preparing}>{working?"Sending…":"Send reviewed email"}</button></form>{!sending&&<p>SMTP sending is not enabled.</p>}</div>}
 <p role="status">{draftMessages[sent.status]}</p>{locked&&<p>Reload the workspace before preparing another message. Check uncertain outcomes before resending.</p>}</section>;
}

const folderNames:Record<MailboxFolder,string>={inbox:"Inbox",sent:"Sent",drafts:"Drafts",archive:"Archive",junk:"Junk",trash:"Trash"};
function initials(sender:string){return sender.split(" · ")[0].split(/[@.\s]+/).filter(Boolean).slice(0,2).map(p=>p.charAt(0).toUpperCase()).join("")||"?";}
function MessageBody({body}:{body:string}){
 // Present the original plain text without HTML interpretation. Compact only excess blank lines.
 const normalized=body.replace(/\r\n?/g,"\n").replace(/\n[ \t]*\n(?:[ \t]*\n)+/g,"\n\n").trim();
 return <div className="zc-mail-body">{normalized||"No plain-text content available. Open the original in webmail."}</div>;
}
function InboxDetail({snapshot,sending}:{snapshot:NonNullable<MailboxResult["snapshot"]>;sending:boolean}){
 const [detail,open,pending]=useActionState(openLiveMessage,{status:"idle"} as DetailResult);
 const [q,setQ]=useState(""),[reading,setReading]=useState(false),[mode,setMode]=useState<"reply"|"forward"|null>(null);
 const [seenOverrides,setSeenOverrides]=useState<Record<number,boolean>>({});
 const [seenState,changeSeen,changingSeen]=useActionState(async(previous:SeenResult,form:FormData)=>{
  const result=await changeLiveMessageSeen(previous,form);
  if(result.status==="ok"&&result.uid!==undefined&&result.seen!==undefined){const uid=result.uid,seen=result.seen;setSeenOverrides(old=>({...old,[uid]:seen}));}
  return result;
 },{status:"idle"} as SeenResult);
 const panel=useRef<HTMLElement>(null),list=useRef<HTMLElement>(null);
 const m=!pending&&detail.status==="ok"?detail.message:undefined;
 const isSeen=(uid:number)=>seenOverrides[uid]??snapshot.headers.find(h=>h.uid===uid)?.seen??false;
 const canForward=!!m&&!m.bodyLimited&&!!m.body.trim()&&m.body.length<=10000;
 const filtered=snapshot.headers.filter(h=>(h.subject+" "+h.sender).toLowerCase().includes(q.trim().toLowerCase()));
 useEffect(()=>{if(reading&&!pending&&detail.status!=="idle"&&window.matchMedia("(max-width: 900px)").matches){panel.current?.scrollIntoView({block:"start"});panel.current?.focus({preventScroll:true});}},[reading,pending,detail]);
 function back(){setReading(false);setMode(null);requestAnimationFrame(()=>{list.current?.scrollIntoView({block:"start"});list.current?.focus({preventScroll:true});});}
 return <div className={"zc-mail-grid"+(reading?" is-reading":"")}>
 <section className="zc-mail-list" ref={list} tabIndex={-1} aria-label="Message list">
 <div className="zc-mail-list-head"><div><h3>{folderNames[snapshot.folder]}</h3><span>{snapshot.total} {snapshot.total===1?"message":"messages"} · Page {snapshot.page} of {snapshot.pages}</span></div><label className="zc-mail-search"><span className="zc-mail-search-label">Search this page</span><input type="search" value={q} maxLength={120} onChange={e=>setQ(e.target.value)} placeholder="Sender or subject"/></label></div>
 <div className="zc-mail-rows">{filtered.map(h=><form key={h.uid} action={open} onSubmit={()=>{setReading(true);setMode(null);}}><input type="hidden" name="folder" value={snapshot.folder}/><input type="hidden" name="uid" value={h.uid}/><input type="hidden" name="validity" value={snapshot.uidValidity}/><button type="submit" aria-pressed={m?.uid===h.uid&&reading} className={"zc-mail-row"+(!isSeen(h.uid)?" unread":"")+(m?.uid===h.uid&&reading?" selected":"")} disabled={pending||changingSeen}><span className="zc-mail-avatar" aria-hidden="true">{initials(h.sender)}</span><span className="zc-mail-row-main"><span className="zc-mail-row-top"><strong>{h.sender.split(" · ")[0]}</strong>{!isSeen(h.uid)&&<span className="zc-mail-dot" aria-label="Unread"/>}</span><span className="zc-mail-subject">{h.subject}</span><small>{format(h.receivedAt)} · {isSeen(h.uid)?"Read":"Unread"}</small></span></button></form>)}{!filtered.length&&<p className="zc-mail-empty">{snapshot.headers.length?"No matches on this page.":"No messages in this folder."}</p>}</div>
 </section>
 <section className="zc-mail-reader" ref={panel} tabIndex={-1} aria-label="Message reading pane">
 {reading&&<div className="zc-mail-reader-toolbar"><button type="button" className="zc-mail-quiet" onClick={back}>← Back to messages</button>{m&&<div className="zc-mail-tools"><form action={changeSeen}><input type="hidden" name="folder" value={snapshot.folder}/><input type="hidden" name="uid" value={m.uid}/><input type="hidden" name="validity" value={snapshot.uidValidity}/><input type="hidden" name="seen" value={String(!isSeen(m.uid))}/><button className="zc-mail-quiet" disabled={changingSeen}>{changingSeen?"Updating…":isSeen(m.uid)?"Mark unread":"Mark read"}</button></form>{snapshot.folder==="inbox"&&<button type="button" className="zc-mail-quiet" onClick={()=>setMode(v=>v==="reply"?null:"reply")}>{mode==="reply"?"Close reply":"↩ Reply"}</button>}{canForward&&<button type="button" className="zc-mail-quiet" onClick={()=>setMode(v=>v==="forward"?null:"forward")}>{mode==="forward"?"Close forward":"Forward"}</button>}</div>}</div>}
 {!reading?<div className="zc-mail-empty"><AdminIcon kind="mail"/><h3>Select a message</h3><p>Choose an email to read it here.</p></div>:pending?<p className="zc-mail-empty" role="status">Opening email…</p>:!m?<p role="status" className="zc-mail-empty">{detailMessages[detail.status]}</p>:<>
 <header className="zc-mail-message-head"><h2>{m.subject}</h2><div className="zc-mail-sender"><span className="zc-mail-avatar" aria-hidden="true">{initials(m.sender)}</span><div><strong>{m.sender.split(" · ")[0]}</strong><span>{m.sender.includes(" · ")?m.sender.split(" · ").slice(1).join(" · "):""}</span><small>{format(m.receivedAt)}</small></div></div>{m.replyAddress&&<details className="zc-mail-meta"><summary>Message details</summary><p>From: {m.sender}</p><p>Reply address: {m.replyAddress}</p></details>}</header>
 {seenState.status!=="idle"&&seenState.status!=="ok"&&<p className="zc-mail-notice" role="status">Could not confirm read status ({seenState.status}). Refresh the folder before trying again.</p>}<MessageBody body={m.body}/>{m.bodyLimited&&<p className="zc-mail-notice">Preview limited. Use webmail for the complete original.</p>}
 {m.attachmentCount>0&&<section className="zc-mail-attachments"><h3>Attachments ({m.attachmentCount})</h3>{m.attachments.map((a,i)=><form key={i} method="post" action="/api/admin/mailbox/attachment" className="zc-mail-file"><input type="hidden" name="folder" value={snapshot.folder}/><input type="hidden" name="uid" value={m.uid}/><input type="hidden" name="validity" value={snapshot.uidValidity}/><input type="hidden" name="index" value={i}/><AdminIcon kind="document"/><div><strong>{a.name}</strong><small>{Math.ceil(a.size/1024)} KB</small></div><button type="submit" className="zc-mail-quiet">Download</button></form>)}{m.attachmentCount>25&&<p>Additional attachments not listed.</p>}<p className="zc-mail-notice">Only open attachments you trust. Files are not malware-scanned here.</p></section>}
 {mode&&<Compose key={m.uid+"-"+mode} message={m} sending={sending} forward={mode==="forward"}/>}
 </>}
 </section></div>;
}
function SendHistory(){
 const [history,load,pending]=useActionState(loadLiveSendHistory,{status:"idle"} as SendHistoryResult);
 return <section className="zc-mail-compose" aria-label="Sending history"><h2>My sending history</h2><p>Up to 30 recent send attempts from your account. SMTP acceptance does not prove inbox delivery.</p><form action={load}><button className="zc-mail-quiet" disabled={pending}>{pending?"Loading…":"Refresh sending history"}</button></form><p role="status">{history.status==="ok"?(history.items?.length?"":"No recorded sends.") : history.status==="idle"?"":history.status==="limited"?"Request limit reached.":"Could not load sending history."}</p>{history.items?.map(item=><div key={item.id} className="zc-mail-file"><div><strong>{item.subject}</strong><small>To: {item.to} · {format(item.at)}</small><small>{item.state==="accepted"?"Accepted by SMTP; delivery unverified":item.state==="sending"?"Sending or interrupted; check before retrying":"Outcome uncertain; check before retrying"}</small>{item.messageId&&<small>Message ID: {item.messageId}</small>}</div></div>)}</section>;
}
export function LiveMailbox({configured,sending}:{configured:boolean;sending:boolean}){
 const [state,action,pending]=useActionState(loadLiveMailbox,initial);
 const [composing,setComposing]=useState(false);
 const snapshot=state.status==="ok"&&!pending?state.snapshot:undefined;
 const current=state.snapshot?.folder||"inbox";
 return <section className="zc-mail" aria-label="Live email">
 <header className="zc-mail-top"><div><h2>Mail</h2><p>info@zipruscreative.co.uk</p><span className={"zc-mail-status"+(state.status==="ok"&&!pending?" connected":"")} role="status">{pending?"Connecting…":state.status==="ok"?"Connected":configured?"Ready to connect":"Not configured"}</span></div><div className="zc-mail-tools"><button type="button" className="action" onClick={()=>setComposing(v=>!v)}>{composing?"Close compose":"+ Compose"}</button><form action={action}><input type="hidden" name="folder" value={current}/><button className="zc-mail-quiet" disabled={!configured||pending}>↻ Refresh</button></form></div></header>
 <div className="zc-mail-toolbar"><nav aria-label="Mail folders">{folders.map(f=><form action={action} key={f}><input type="hidden" name="folder" value={f}/><button type="submit" disabled={!configured||pending} aria-current={current===f?"page":undefined}>{folderNames[f]}</button></form>)}</nav><Link href="/admin?section=communication&view=inbox&kind=email">Private drafts</Link></div>
 {state.status!=="ok"&&state.status!=="idle"&&!pending&&<p className="zc-mail-notice" role="status">{messages[state.status]}</p>}
 {composing&&<Compose sending={sending}/>}
 {current==="sent"&&<SendHistory/>}
 {snapshot?<><InboxDetail key={snapshot.checkedAt} snapshot={snapshot} sending={sending}/>{snapshot.pages>1&&<div className="zc-mail-pages">{[snapshot.page-1,snapshot.page+1].filter(p=>p>=1&&p<=snapshot.pages).map(p=><form key={p} action={action}><input type="hidden" name="folder" value={snapshot.folder}/><input type="hidden" name="page" value={p}/><button className="zc-mail-quiet" disabled={pending}>{p<snapshot.page?"← Newer":"Older →"}</button></form>)}</div>}</>:<div className="zc-mail-empty"><AdminIcon kind="mail"/><h3>{pending?"Loading messages…":"Your business inbox"}</h3>{!pending&&<><p>{configured?"Load the inbox to view your messages.":"Mailbox configuration is incomplete."}</p><form action={action}><input type="hidden" name="folder" value="inbox"/><button className="action" disabled={!configured}>Load inbox</button></form></>}</div>}
 <footer className="zc-mail-foot">Incoming mail supports explicit read/unread changes · {sending?"Sending enabled":"Sending disabled"} · Remote images blocked{state.snapshot&&" · Last checked "+format(state.snapshot.checkedAt)}</footer>
 </section>;
}
