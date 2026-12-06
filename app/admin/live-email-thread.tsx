"use client";
import {useActionToast} from "./admin-toasts";
import {useActionState,useState} from "react";
import {loadLiveThread,openLiveMessage} from "./live-mailbox-actions";
import type {ThreadResult,DetailResult,MailboxFolder,MessageDetail} from "@/lib/creative-mailbox";
import type {MailboxAccount} from "@/lib/creative-mailbox-config";
const format=(date:string|null)=>date?new Date(date).toLocaleString("en-GB",{timeZone:"Europe/London"}):"Unknown date";
export function LiveEmailThread({account,folder,validity,message}:{account:MailboxAccount;folder:MailboxFolder;validity:string;message:MessageDetail}){
 const [state,load,pending]=useActionState(loadLiveThread,{status:"idle"} as ThreadResult);
 const [openKey,setOpenKey]=useState("");
 const [detail,open,reading]=useActionState(openLiveMessage,{status:"idle"} as DetailResult);
 useActionToast(state,state.status==="idle"||state.status==="ok"?null:{kind:"error",title:"Email thread unavailable"});
 useActionToast(detail,detail.status==="idle"||detail.status==="ok"?null:{kind:"error",title:"Message preview unavailable"});
 return <details className="zc-mail-compose"><summary>Related email conversation</summary><div className="zc-hannah-review">
 <p>Find related message headers from the latest 100 messages in each of this account’s Inbox, Sent and Archive. Matching uses message identifiers and reply references, not subject text. This is not a complete mailbox history or identity verification.</p>
 <form action={load}><input type="hidden" name="account" value={account.key}/><input type="hidden" name="folder" value={folder}/><input type="hidden" name="uid" value={message.uid}/><input type="hidden" name="validity" value={validity}/><button className="zc-mail-quiet" disabled={pending||reading}>{pending?"Searching…":"Find related messages"}</button></form>
 {state.status==="ok"&&<><p role="status">{state.items?.length||0} matching records (including this message). Checked: {state.folders?.join(", ")}. {state.partial?"Results are incomplete or capped.":""}</p>{state.items?.map(r=>{const key=r.folder+":"+r.uid+":"+r.validity;return <article key={key} className="zc-mail-file"><div><strong>{r.subject}</strong><small>{r.folder} · {format(r.date)}{r.selected?" · Current message":""}</small><small>From: {r.sender}</small><small>To: {r.recipient||"Unknown"}</small>{!r.selected&&<form action={open} onSubmit={()=>setOpenKey(key)}><input type="hidden" name="account" value={account.key}/><input type="hidden" name="folder" value={r.folder}/><input type="hidden" name="uid" value={r.uid}/><input type="hidden" name="validity" value={r.validity}/><button className="zc-mail-quiet" disabled={reading||pending}>Read preview</button></form>}{openKey===key&&!reading&&(detail.status==="ok"&&detail.message?<><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{detail.message.body||"No plain-text content available."}</p>{detail.message.bodyLimited&&<small>Preview incomplete; use webmail.</small>}</>:detail.status!=="idle"&&<p role="status">Preview unavailable. Refresh or use webmail.</p>)}</div></article>})}</>}
 {state.status!=="idle"&&state.status!=="ok"&&!pending&&<p role="status">{state.status==="no-identifiers"?"No valid message identifiers. Related messages cannot be reliably identified.":"Unable to complete the search ("+state.status+")."}</p>}
 </div></details>;
}
