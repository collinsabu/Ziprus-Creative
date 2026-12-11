"use client";
import Link from "next/link";
import {useActionState,useState,useEffect,useRef} from "react";
import {managementQuestions,isMarketingQuestion,isSeoQuestion,type ManagementAnswer,type ManagementQuestion} from "@/lib/hannah-management-questions";
import {askManagementQuestion} from "./hannah-management-question-actions";
import {AdminIcon} from "./admin-icon";
import styles from "./hannah-dashboard.module.css";
const starters=[["priorities","Today's priorities"],["urgent","Important emails"],["followups","Customer follow-ups"],["seo-performance","Search performance"],["campaign-focus","Next campaign"]] as const;
const seoStarters=[["seo-priorities","SEO priorities"],["seo-performance","Search performance"],["seo-keywords","Keywords"],["seo-pages","Page opportunities"],["seo-indexing","Indexing status"]] as const;
const badges={ok:"Available",partial:"Partial evidence",unavailable:"Unavailable","not-configured":"Not configured",limited:"Limited"};
const label=(id:ManagementQuestion|undefined)=>managementQuestions.find(q=>q.id===id)?.label||"";
const related:Partial<Record<ManagementQuestion,ManagementQuestion[]>>={
 priorities:["urgent","followups","quotations"],today:["urgent","opportunities"],urgent:["today","opportunities"],opportunities:["followups","quotations"],followups:["quotations","priorities"],quotations:["followups","priorities"],
 subscribers:["eligible","groups"],eligible:["groups","campaign-focus"],groups:["campaign-focus","schedules"],schedules:["campaign-performance","marketing-attention"],resend:["schedules","campaign-performance"],"campaign-focus":["groups","marketing-attention"],"marketing-attention":["schedules","seo-priorities"],"campaign-performance":["resend","eligible"],
 "seo-performance":["seo-keywords","seo-pages","seo-indexing"],"seo-keywords":["seo-pages","seo-priorities"],"seo-pages":["seo-priorities","seo-indexing"],"seo-indexing":["seo-performance","seo-priorities"],"seo-priorities":["seo-keywords","seo-pages","seo-indexing"]
};
type Turn={id:number;question:string;answer:ManagementAnswer};
type ChatState={turns:Turn[];sequence:number};
const initial:ChatState={turns:[],sequence:0};
const fallback=(s:ManagementAnswer["status"])=>s==="unsupported"?"I couldn't match that message to a supported live query. Try a suggested question or choose a question from the full list. For broader writing or general questions, use Creative AI.":s==="limited"?"The request limit has been reached. Try again later.":s==="forbidden"?"Your session or access permissions need attention. Sign in again before continuing.":s==="invalid"?"Choose a supported question or enter a message.":"I couldn't check the requested records. No figures have been assumed.";
function LiveAnswer({turn,latest,onAsk}:{turn:Turn;latest:boolean;onAsk:(q:string)=>void}){
 const a=turn.answer;
 const usable=a.sources?.filter(s=>s.status==="ok"||s.status==="partial").length||0;
 const all=a.sources?.length||0;
 return <article className={styles.chatTurn}>
 <div className={styles.userMessage}><span>You</span><p>{turn.question}</p></div>
 <div className={styles.assistantMessage}><span className={styles.chatAvatar}><AdminIcon kind="sparkles"/></span><div className={styles.messageContent}>
 <div className={styles.messageHeading}><strong>Hannah</strong><small>{a.asOf?new Date(a.asOf).toLocaleString("en-GB",{timeZone:"Europe/London"}):"Live-record request"} {a.asOf?"UK":""}</small></div>
 {a.status!=="ok"?<p role="status" className={styles.chatError}>{fallback(a.status)}</p>:<>
 <p className={styles.messageLead}>{a.question==="priorities"?"Review due follow-ups, important inbox signals and quotation drafts or expiry first.":a.question==="seo-priorities"?"Review the available search and indexing evidence before choosing improvements.":label(a.question)}</p>
 <p className={styles.coverage}>{usable} of {all} source sections available{usable<all?" or partial · some evidence is unavailable":" or partial"} · {a.ukDate||"Date unavailable"}</p>
 <div className={styles.chatSources}>{a.sources?.map(s=><section key={s.label} className={styles.chatSource}><div className={styles.sourceHead}><h4>{s.label}</h4><span className={styles.badge+" "+(s.status==="ok"?"":s.status==="partial"?styles.badgePartial:styles.badgeUnavailable)}>{badges[s.status]}</span></div>
 {s.count!==undefined&&<strong className={styles.sourceValue}>{s.status==="partial"?"≥ ":""}{s.count.toLocaleString("en-GB")}</strong>}
 <p className={styles.sourceDetail}>{s.detail}</p>
 {!!s.items.length&&<details className={styles.evidence} open={s.items.length<=2||undefined}><summary>View {s.items.length} returned {s.items.length===1?"record":"records"}</summary>{s.items.map((item,i)=><div key={i} className={styles.item}><strong>{item.title}</strong><p>{item.detail}</p><Link href={item.href}>Open source →</Link></div>)}</details>}</section>)}</div>
 <details className={styles.answerNotes}><summary>How this answer was prepared</summary><p>{isSeoQuestion(a.question)?"Rules-based SEO review signals, not predicted rankings or sales. Search reports have different coverage and dates.":isMarketingQuestion(a.question)?"Recorded marketing data; test delivery is separate from live performance.":"Read status does not establish reply status. Subject signals are not confirmed leads. Inbox searches exclude messages moved to other folders."} No external AI request and no records changed.</p></details>
 {latest&&a.question&&<div className={styles.nextQuestions}><small>Continue the conversation</small><div className={styles.suggestions}>{(related[a.question]||[]).map(id=><button key={id} type="button" onClick={()=>onAsk(label(id))}>{label(id)}</button>)}</div><button type="button" className={styles.textButton} onClick={()=>onAsk(label(a.question))}><AdminIcon kind="refresh"/> Ask again with current records</button></div>}
 </>}
 </div></div></article>;
}
function HannahConversation({seo=false}:{seo?:boolean}={}){
 const [question,setQuestion]=useState(""),[sending,setSending]=useState("");
 const [state,dispatch,pending]=useActionState(async(previous:ChatState,form:FormData):Promise<ChatState>=>{
  const raw=String(form.get("customQuestion")||"").trim(),selected=String(form.get("question")||"");
  const selectedLabel=managementQuestions.find(q=>q.id===selected)?.label||"";
  const asked=raw||selectedLabel;
  if(!asked)return previous;
  setSending(asked);setQuestion("");
  let answer:ManagementAnswer;try{answer=await askManagementQuestion({status:"idle"},form);}catch{answer={status:"unavailable"};}
  setSending("");
  const id=previous.sequence+1;
  return {sequence:id,turns:[...previous.turns,{id,question:asked,answer}].slice(-12)};
 },initial);
 // Changing the child key resets this conversation without persisting customer data.
 const end=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),form=useRef<HTMLFormElement>(null),lastSequence=useRef(0);
 useEffect(()=>{if(!pending&&state.sequence>lastSequence.current){lastSequence.current=state.sequence;end.current?.scrollIntoView({block:"nearest",behavior:"instant"});}},[state.sequence,pending]);
 const choose=(q:string)=>{if(pending)return;setQuestion(q);input.current?.focus();input.current?.scrollIntoView({block:"nearest"});};
 return <section className={"cms-media-card "+styles.chatCard} id={seo?"hannah-seo-questions":"hannah-ask"}>
 <div className={styles.chatHeader}><span className={styles.chatAvatar}><AdminIcon kind="sparkles"/></span><div><h2>{seo?"Hannah · SEO chat":"Chat with Hannah"}</h2><small>Live business records · read-only</small></div><span className={styles.chatLive}><i/> Live tools</span></div>
 <div className={styles.chatArea} aria-label="Conversation">
 {!state.turns.length&&!pending?<div className={styles.chatWelcome}><span className={styles.welcomeAvatar}><AdminIcon kind="sparkles"/></span><h3>{seo?"What would you like to know about SEO?":"How can I help with your business?"}</h3><p>Ask about your records or select a suggested question.</p><div className={styles.starterGrid}>{(seo?seoStarters:starters).map(([id,title])=><button key={id} type="button" onClick={()=>choose(label(id))}><AdminIcon kind={id.includes("seo")?"chart":id==="urgent"?"mail":id==="followups"?"chat":id==="campaign-focus"?"calendar":"sparkles"}/><span>{title}</span><span aria-hidden="true">›</span></button>)}</div></div>:null}
 {state.turns.map((t,i)=><LiveAnswer key={t.id} turn={t} latest={i===state.turns.length-1&&!pending} onAsk={choose}/>)}
 {pending&&<div className={styles.pendingTurn}><div className={styles.userMessage}><span>You</span><p>{sending||"Checking your request…"}</p></div><div className={styles.typing} role="status"><span className={styles.chatAvatar}><AdminIcon kind="sparkles"/></span><span>Hannah is checking records</span><span className={styles.typingDots} aria-hidden="true"><i/><i/><i/></span></div></div>}
 <div ref={end} aria-live="polite" className={styles.chatEnd}>{!pending&&state.sequence>0?"Latest answer is ready.":""}</div>
 </div>
 <form ref={form} action={dispatch} className={styles.chatComposer}>
 <label htmlFor={seo?"hannah-seo-input":"hannah-question-input"} className={styles.srOnly}>Message Hannah</label>
 <div className={styles.composerBox}><textarea ref={input} id={seo?"hannah-seo-input":"hannah-question-input"} name="customQuestion" value={question} onChange={e=>setQuestion(e.target.value)} rows={2} maxLength={240} placeholder={seo?"Ask about search performance…":"Message Hannah…"} disabled={pending} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing&&question.trim()&&!pending){e.preventDefault();form.current?.requestSubmit();}}}/><button type="submit" className={styles.send} disabled={!question.trim()||pending} aria-label="Send message"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button></div>
 <details className={styles.questionMenu}><summary>Browse all supported questions</summary><div className={styles.questionList}>{managementQuestions.filter(q=>!seo||isSeoQuestion(q.id)).map(q=><button key={q.id} type="button" disabled={pending} onClick={()=>choose(q.label)}>{q.label}</button>)}</div></details>
 <p className={styles.chatFootnote}>Live queries only · last 12 exchanges in this open page · not saved in browser storage or sent to AI.</p>
 </form>
 {seo&&<Link className="sales-open-link" href="/admin?section=communication&view=seo&kind=hannah-actions">SEO Action Centre →</Link>}
 </section>;
}
export function HannahManagementQuestions({seo=false}:{seo?:boolean}={}){
 const [chat,setChat]=useState(0),[confirm,setConfirm]=useState(false);
 return <div className={styles.chatShell}><div className={styles.chatToolbar}><span>Conversation</span>{confirm?<div><span>Clear this chat?</span><button type="button" onClick={()=>{setChat(c=>c+1);setConfirm(false);}}>Clear</button><button type="button" onClick={()=>setConfirm(false)}>Cancel</button></div>:<button type="button" onClick={()=>setConfirm(true)}><AdminIcon kind="chat"/> New chat</button>}</div><HannahConversation key={chat} seo={seo}/></div>;
}
