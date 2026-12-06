"use client";
import {useToast} from "@/app/admin/admin-toasts";
import {useState} from "react";
import {reviewEmail} from "@/lib/hannah-email-review";
import type {MessageDetail} from "@/lib/creative-mailbox";
import {AdminIcon} from "./admin-icon";

export function HannahEmailReview({message,aiAvailable,canReply,onDraft}:{message:MessageDetail;aiAvailable:boolean;canReply:boolean;onDraft:(body:string)=>void}){const toast=useToast();
 const [shown,setShown]=useState(false),[brief,setBrief]=useState(""),[confirmed,setConfirmed]=useState(false),[task,setTask]=useState<"email-review"|"email-draft">("email-review");
 const [answer,setAnswer]=useState(""),[error,setError]=useState(""),[pending,setPending]=useState(false);
 const result=shown?reviewEmail(message.subject,message.body,message.bodyLimited):null;
 async function ask(){
  if(!confirmed||!brief.trim()||pending)return;
  setPending(true);setAnswer("");setError("");
  try{
   const response=await fetch("/api/admin/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task,brief:brief.trim(),confirmed:true,includeMetrics:false,includeKnowledge:false,knowledgeQuery:""}),signal:AbortSignal.timeout(30000)});
   const data=await response.json();
   if(!response.ok||typeof data.answer!=="string")throw new Error(typeof data.error==="string"?data.error:"AI assistance unavailable.");
   setAnswer(data.answer);toast({kind:"success",title:"Hannah response ready"});
  }catch(e){setError(e instanceof Error&&e.name!=="AbortError"?e.message:"AI request timed out. No email was sent.");toast({kind:"error",title:"Hannah request incomplete",message:"No email was sent."});}
  finally{setPending(false);}
 }
 return <section className="zc-mail-compose" aria-label="Hannah email assistance">
 <div className="zc-mail-tools"><AdminIcon kind="sparkles"/><h2>Hannah · Email assistant</h2><button type="button" className="zc-mail-quiet" onClick={()=>setShown(v=>!v)}>{shown?"Hide review":"Review this email"}</button></div>
 {result&&<div className="zc-hannah-review">
 <p className="zc-mail-notice">Local keyword-based review of the selected preview. No email content is sent to an AI provider. Suggestions are not verified facts.</p>
 <div className="zc-hannah-facts"><div><small>Category</small><strong>{result.category}</strong></div><div><small>Suggested priority</small><strong>{result.priority}</strong></div><div><small>Opportunity</small><strong>{result.opportunity}</strong></div></div>
 <h3>Message excerpts</h3>{result.summary.map((s,i)=><p key={i}>{s}</p>)}
 {!!result.signals.length&&<><h3>Attention signals</h3>{result.signals.map((s,i)=><p key={i}>{s}</p>)}</>}
 <h3>Requirements found</h3>{result.requirements.length?result.requirements.map(r=><div key={r.label}><strong>{r.label}</strong><p>{r.evidence}</p></div>):<p>No clear requirement keywords found.</p>}
 <h3>Suggested next steps</h3><ul>{result.nextSteps.map(s=><li key={s}>{s}</li>)}</ul>
 <h3>Suggested reply</h3><p style={{whiteSpace:"pre-wrap"}}>{result.draft}</p>{canReply&&<button type="button" className="zc-mail-quiet" onClick={()=>onDraft(result.draft)}>Use editable reply</button>}
 <details><summary>Optional AI assistance {aiAvailable?"· Groq available":"· Not configured"}</summary><p>Write an anonymised description yourself. Do not include customer names, email addresses, contact details, addresses, order references, credentials or private artwork. Only the brief you enter is transferred to Groq; the original email and attachments are not transferred automatically.</p>
 <label>Task<select value={task} disabled={pending} onChange={e=>{setTask(e.target.value as typeof task);setAnswer("");setConfirmed(false);}}><option value="email-review">Analyse anonymised enquiry</option><option value="email-draft">Draft response</option></select></label>
 <label>Anonymised brief<textarea value={brief} onChange={e=>{setBrief(e.target.value);setConfirmed(false);setAnswer("");}} maxLength={2000} rows={5} disabled={pending} placeholder="Example: A customer asks for 100 printed flyers and needs guidance on artwork requirements."/></label>
 <label><span><input type="checkbox" checked={confirmed} disabled={pending} onChange={e=>setConfirmed(e.target.checked)}/> I reviewed this brief and agree to send it to the configured AI provider.</span></label>
 <button type="button" className="action" disabled={!aiAvailable||!confirmed||!brief.trim()||pending} onClick={ask}>{pending?"Hannah is preparing…":"Ask Hannah"}</button>
 {error&&<p role="alert">{error}</p>}{answer&&<><h3>AI suggestion · review before use</h3><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{answer}</p>{task==="email-draft"&&canReply&&<button type="button" className="zc-mail-quiet" onClick={()=>onDraft(answer.slice(0,11000))}>Use editable AI reply</button>}</>}
 </details></div>}
 </section>;
}
