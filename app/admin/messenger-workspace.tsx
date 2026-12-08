"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useRef,useState,useTransition} from "react";
import {useFormStatus} from "react-dom";
import type {MetaInboxData,MessagingPlatform} from "@/lib/creative-social-messaging";
import {sendSocialMessage} from "./social-messaging-actions";
import {AdminIcon,AdminColourIcon} from "./admin-icon";
const root="/admin?section=communication&view=inbox&kind=meta-messages";
const href=(channel:MessagingPlatform,id?:string)=>root+"&category="+channel+(id?"&request="+encodeURIComponent(id):"");
const initials=(s:string)=>s.trim().split(/\s+/).slice(0,2).map(x=>x.charAt(0).toUpperCase()).join("")||"C";
const time=(s:string|number,short=false)=>{const d=new Date(s);return Number.isFinite(d.getTime())?d.toLocaleString("en-GB",short?{timeZone:"Europe/London",hour:"2-digit",minute:"2-digit"}:{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"}):"";};
function SendButton(){const {pending}=useFormStatus();return <button className="zc-chat-send" type="submit" disabled={pending} aria-label={pending?"Sending message":"Send message"} title="Send message">{pending?"…":<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></svg>}</button>;}
function ReplyComposer({channel,id,requestId,until}:{channel:MessagingPlatform;id:string;requestId:string;until:number}){
 const [draft,setDraft]=useState("");
 return <form className="zc-chat-composer" action={sendSocialMessage}><input type="hidden" name="platform" value={channel}/><input type="hidden" name="conversation" value={id}/><input type="hidden" name="requestId" value={requestId}/><div className="zc-chat-compose-row"><textarea aria-label="Your reply" name="message" required maxLength={1000} rows={2} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…"/><SendButton/></div><small>Reply window ends {time(until)} UK · {draft.length}/1000</small></form>;
}
export function MessengerWorkspace({channel,name,requested,data,requestId}:{channel:MessagingPlatform;name:string;requested:string;data:MetaInboxData;requestId:string}){
 const router=useRouter();const [pending,startTransition]=useTransition();const [query,setQuery]=useState("");const log=useRef<HTMLDivElement>(null),prev=useRef(""),nearBottom=useRef(true);
 const selected=data.selected,selectedId=selected?.id||"",mobileOpen=!!requested&&requested===selectedId;
 const [newActivity,setNewActivity]=useState(false);
 const revision=useRef<number|null>(null);
 useEffect(()=>{
  if(channel!=="facebook")return;
  let stopped=false,busy=false;
  const check=async()=>{
   if(stopped||busy||document.visibilityState!=="visible")return;
   busy=true;
   try{
    const r=await fetch("/api/webhooks/meta?status=1",{cache:"no-store",signal:AbortSignal.timeout(8000)});
    if(!r.ok)return;
    const d=await r.json();
    if(stopped||!d.enabled||typeof d.revision!=="number")return;
    if(revision.current!==null&&d.revision!==revision.current)setNewActivity(true);
    revision.current=d.revision;
   }catch{}finally{busy=false;}
  };
  void check();
  const timer=window.setInterval(check,15000);
  document.addEventListener("visibilitychange",check);
  return ()=>{stopped=true;window.clearInterval(timer);document.removeEventListener("visibilitychange",check);};
 },[channel]);
 const refreshInbox=()=>{setNewActivity(false);startTransition(()=>router.refresh());};
 const canReply=!!selected?.customer&&data.available&&data.replyUntil>Date.now()+10000;
 const lastMessage=data.messages.at(-1)?.id||"";
 useEffect(()=>{if(log.current&&(prev.current!==selectedId||nearBottom.current)){log.current.scrollTop=log.current.scrollHeight;}prev.current=selectedId;},[selectedId,lastMessage,mobileOpen]);
 const rows=data.rows.filter(t=>(t.customer?.name||"Conversation").toLowerCase().includes(query.trim().toLowerCase()));
 return <section className={"zc-messenger"+(mobileOpen?" zc-chat-open":"")} aria-label={name+" live inbox"}>
 <aside className="zc-chat-list"><header className="zc-chat-list-header"><div><h2>Chats</h2><small className="zc-channel-label"><AdminColourIcon kind={channel==="facebook"?"messenger":"instagram"} compact/>{name}</small>{newActivity&&<button type="button" className="action secondary" onClick={refreshInbox} disabled={pending}>New activity · refresh</button>}</div><button type="button" className="zc-chat-icon" disabled={pending} onClick={refreshInbox} aria-label="Refresh conversations" title="Refresh conversations">↻</button></header><div className="zc-chat-search"><input type="search" aria-label="Search conversations" placeholder="Search conversations" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="zc-chat-threads">{rows.length?rows.map(t=><Link key={t.id} prefetch={false} scroll={false} className={"zc-chat-thread"+(t.id===selectedId?" selected":"")} aria-current={t.id===selectedId?"true":undefined} href={href(channel,t.id)}><span className="zc-chat-avatar">{initials(t.customer?.name||"Customer")}</span><span className="zc-chat-thread-text"><strong>{t.customer?.name||"Conversation"}</strong><small>{time(t.updated)}</small></span></Link>):<div className="zc-chat-empty">{query?"No matching conversations.":"Meta returned no conversations."}<small>{!query&&"Send a test message to your business account and refresh."}</small></div>}{data.more&&<small className="zc-chat-note">Latest 20 conversations shown.</small>}</div></aside>
 <div className="zc-chat-pane"><header className="zc-chat-top"><Link className="zc-chat-back" scroll={false} href={href(channel)} aria-label="Back to chats">←</Link><span className="zc-chat-avatar">{initials(selected?.customer?.name||"Customer")}</span><div className="zc-chat-heading"><strong>{selected?.customer?.name||"Select a conversation"}</strong><small className="zc-channel-label"><AdminColourIcon kind={channel==="facebook"?"messenger":"instagram"} compact/>{name}</small></div><button type="button" className="zc-chat-icon" disabled={pending} onClick={refreshInbox} aria-label="Refresh messages" title="Refresh messages">{pending?"…":"↻"}</button></header>
 <div className="zc-chat-log" ref={log} role="log" aria-label="Conversation messages" onScroll={()=>{const el=log.current;if(el)nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<100;}}>{!data.available?<div className="zc-chat-empty">Messages unavailable. Check the Meta connection.</div>:!data.messages.length?<div className="zc-chat-empty"><AdminIcon kind="chat"/>{selected?"No messages returned.":"Choose a chat to start reading."}</div>:<>{data.moreMessages&&<small className="zc-chat-note">Latest 20 messages</small>}{data.messages.map(m=><div className={"zc-chat-bubble "+m.direction} key={m.id}>{m.direction==="unknown"&&<small>Sender not verified</small>}<p>{m.text||"Non-text message"}</p>{m.attachment&&<small>Attachment · view in Meta Business Suite</small>}<time dateTime={m.time}>{time(m.time,true)}</time></div>)}</>}</div>
 {canReply&&selected?<ReplyComposer key={selectedId} channel={channel} id={selectedId} requestId={requestId} until={data.replyUntil}/>:<div className="zc-chat-note zc-chat-footer">{selected?"Reply unavailable: a verified inbound message within the last 24 hours is required.":"Select a conversation to reply."}</div>}</div></section>;
}
