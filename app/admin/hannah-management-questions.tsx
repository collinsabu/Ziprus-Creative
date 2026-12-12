"use client";
import Link from "next/link";
import {useActionState,useState,useEffect,useRef} from "react";
import {routeManagementMessage,managementQuestions,questionGroups,creativeQuestionGroups,isExtendedQuestion,isMarketingQuestion,isSeoQuestion,type ManagementAnswer,type ManagementQuestion} from "@/lib/hannah-management-questions";
import {askManagementQuestion} from "./hannah-management-question-actions";
import {AdminIcon} from "./admin-icon";
import {type MemoryPreview,memoryLabels} from "@/lib/hannah-memory-types";
import {taskRoot} from "@/lib/hannah-task-types";
import {saveActionProposal} from "./hannah-action-proposal-actions";
import {actionKinds,actionLabels,actionRoot} from "@/lib/hannah-action-types";
import {HannahAnswerText} from "./hannah-answer-text";
import styles from "./hannah-dashboard.module.css";
const starters=[["priorities","Today's priorities"],["urgent","Important emails"],["followups","Customer follow-ups"],["seo-performance","Search performance"],["campaign-focus","Next campaign"],["website-today","Website views today"]] as const;
const seoStarters=[["seo-priorities","SEO priorities"],["seo-performance","Search performance"],["seo-keywords","Keywords"],["seo-pages","Page opportunities"],["seo-indexing","Indexing status"]] as const;
const badges={ok:"Available",partial:"Partial evidence",unavailable:"Unavailable","not-configured":"Not configured",limited:"Limited"};
const label=(id:ManagementQuestion|undefined)=>managementQuestions.find(q=>q.id===id)?.label||"";
const related:Partial<Record<ManagementQuestion,ManagementQuestion[]>>={
 priorities:["urgent","followups","quotations"],today:["urgent","opportunities"],urgent:["today","opportunities"],opportunities:["followups","quotations"],followups:["quotations","priorities"],quotations:["followups","priorities"],
 subscribers:["eligible","groups"],eligible:["groups","campaign-focus"],groups:["campaign-focus","schedules"],schedules:["campaign-performance","marketing-attention"],resend:["schedules","campaign-performance"],"campaign-focus":["groups","marketing-attention"],"marketing-attention":["schedules","seo-priorities"],"campaign-performance":["resend","eligible"],
 "website-today":["website-yesterday","seo-performance"],"website-yesterday":["website-today","seo-performance"],
 "seo-performance":["seo-keywords","seo-pages","seo-indexing"],"seo-keywords":["seo-pages","seo-priorities"],"seo-pages":["seo-priorities","seo-indexing"],"seo-indexing":["seo-performance","seo-priorities"],"seo-priorities":["seo-keywords","seo-pages","seo-indexing"]
};
type LiveTurn={id:number;question:string;answer:ManagementAnswer;mode?:"live"};
type AiTurn={id:number;question:string;mode:"ai";text:string;error?:string;contextUsed:boolean;memoryTitle?:string};
type Turn=LiveTurn|AiTurn;
type ChatState={turns:Turn[];sequence:number};
type ChatMode="auto"|"live"|"ai";
const initial:ChatState={turns:[],sequence:0};
const fallback=(s:ManagementAnswer["status"])=>s==="unsupported"?"I couldn't match that message to a supported live query. Try a suggested question or choose a question from the full list. For broader writing or general questions, select Creative AI in the message composer.":s==="limited"?"The request limit has been reached. Try again later.":s==="forbidden"?"Your session or access permissions need attention. Sign in again before continuing.":s==="invalid"?"Choose a supported question or enter a message.":"I couldn't check the requested records. No figures have been assumed.";
function LiveAnswer({turn,latest,onAsk}:{turn:LiveTurn;latest:boolean;onAsk:(q:string)=>void}){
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
 <details className={styles.answerNotes}><summary>How this answer was prepared</summary><p>{a.question==="website-today"||a.question==="website-yesterday"?"GA4 property-day report, not a real-time counter. Page views include repeat visits. Recent data may be incomplete.":a.question?.startsWith("actions-")?"Saved action proposals and approval status; transferred drafts are not executed or published.":a.question?.startsWith("alerts-")?"Saved rule-based alert checks, not current live verification. Review the original records before acting.":a.question?.startsWith("report-")?"Saved report snapshots, not fresh live metrics. Recorded task progress and accepted quotation values do not prove actual business outcomes.":a.question?.startsWith("calendar-")||a.question==="reminder-latest"?"Calendar entries are recorded dates or planned starts, not confirmation of publication or delivery.":a.question?.startsWith("tasks-")?"Recorded management tasks and deadlines. Completion is not independent proof of business results.":a.question?.startsWith("memory-")?"Owner-maintained guidance; not live metrics or approval to execute actions.":a.question&&isExtendedQuestion(a.question)?"Read-only records or provider reports. Dates, scope and limitations are shown above.":isSeoQuestion(a.question)?"Rules-based SEO review signals, not predicted rankings or sales. Search reports have different coverage and dates.":isMarketingQuestion(a.question)?"Recorded marketing data; test delivery is separate from live performance.":"Read status does not establish reply status. Subject signals are not confirmed leads. Inbox searches exclude messages moved to other folders."} No external AI request and no records changed.</p></details>
 {latest&&a.question&&<PrepareProposal title={label(a.question)} body="" origin="live-answer" sourceQuestion={a.question}/>}
 {latest&&a.question&&<div className={styles.nextQuestions}><Link className={styles.textButton} href={taskRoot+"&source="+encodeURIComponent(a.question)+"#task-editor"}>Create management task →</Link><small>Continue the conversation</small><div className={styles.suggestions}>{(related[a.question]||[]).map(id=><button key={id} type="button" onClick={()=>onAsk(label(id))}>{label(id)}</button>)}</div><button type="button" className={styles.textButton} onClick={()=>onAsk(label(a.question))}><AdminIcon kind="refresh"/> Ask again with current records</button></div>}
 </>}
 </div></div></article>;
}
function PrepareProposal({title,body,origin,sourceQuestion=""}:{title:string;body:string;origin:"chat"|"live-answer";sourceQuestion?:string}){
 const [id,setId]=useState(""),[kind,setKind]=useState("task");
 return <details className={styles.answerNotes} onToggle={e=>{if(e.currentTarget.open&&!id)setId(crypto.randomUUID());}}><summary>Prepare action proposal</summary>{id&&<form action={saveActionProposal} className="staff-form"><input type="hidden" name="id" value={id}/><input type="hidden" name="revision" value="0"/><input type="hidden" name="origin" value={origin}/><input type="hidden" name="sourceQuestion" value={sourceQuestion}/><label>Action type<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}>{actionKinds.map(k=><option key={k} value={k}>{actionLabels[k]}</option>)}</select></label><label>Title<input name="title" defaultValue={title.slice(0,120)} maxLength={120} required/></label><label>Review proposed content<textarea name="body" defaultValue={body.slice(0,2000)} rows={5} maxLength={kind==="task"?2000:3000} required/></label>{kind==="social"&&<label>Channel<select name="channel"><option value="facebook">Facebook</option><option value="instagram">Instagram</option><option value="linkedin">LinkedIn</option><option value="google-business">Google Business Profile (1,500 character limit)</option></select></label>}<p className={styles.notice}>Review the excerpt and edit it before saving. The full conversation is not stored automatically.</p><label><span><input name="confirmed" type="checkbox" required/> Save this content for owner review only.</span></label><button className="action">Save proposal</button><Link href={actionRoot}>Action Centre →</Link></form>}</details>;
}
function AiAnswer({turn,latest,onContinue}:{turn:AiTurn;latest:boolean;onContinue:()=>void}){
 const [copied,setCopied]=useState("");
 return <article className={styles.chatTurn}><div className={styles.userMessage}><span>You · Creative AI</span><p>{turn.question}</p></div>
 <div className={styles.assistantMessage}><span className={styles.chatAvatar}><AdminIcon kind="sparkles"/></span><div className={styles.messageContent}><div className={styles.messageHeading}><strong>Hannah</strong><small>AI-generated · Groq</small></div>
 {turn.error?<p role="status" className={styles.chatError}>{turn.error}</p>:<><HannahAnswerText text={turn.text}/><p className={styles.notice}>AI suggestion, not verified business records. {turn.contextUsed?"An approved excerpt from the preceding AI exchange was included. ":""}{turn.memoryTitle?"Selected business guidance: "+turn.memoryTitle+". ":""}Nothing was sent to customers or changed on the website.</p><div className={styles.aiReplyActions}><button className={styles.textButton} type="button" onClick={async()=>{try{await navigator.clipboard.writeText(turn.text);setCopied("Copied.");}catch{setCopied("Select the answer to copy manually.");}}}>Copy answer</button>{latest&&<button className={styles.textButton} type="button" onClick={onContinue}>Follow up on this answer</button>}<Link className={styles.textButton} href={taskRoot+"#task-editor"}>Create management task →</Link><small role="status">{copied}</small></div><PrepareProposal title={turn.question} body={turn.text} origin="chat"/></>}
 </div></div></article>;
}
function HannahConversation({seo=false,aiEnabled=false,memory=[]}:{seo?:boolean;aiEnabled?:boolean;memory?:MemoryPreview[]}={}){
 const [question,setQuestion]=useState(""),[sending,setSending]=useState("");
 const [librarySearch,setLibrarySearch]=useState(""),[libraryTab,setLibraryTab]=useState<"live"|"ai">("live");
 const [mode,setMode]=useState<ChatMode>(aiEnabled&&!seo?"auto":"live"),[approved,setApproved]=useState(false),[includePrevious,setIncludePrevious]=useState(false),[sendingMode,setSendingMode]=useState<"live"|"ai">("live");
 const [memoryKey,setMemoryKey]=useState("");
 const available=aiEnabled&&!seo;
 const [state,dispatch,pending]=useActionState(async(previous:ChatState,form:FormData):Promise<ChatState>=>{
  const raw=String(form.get("customQuestion")||"").trim(),selected=String(form.get("question")||"");
  const selectedLabel=managementQuestions.find(q=>q.id===selected)?.label||"";
  const asked=raw||selectedLabel;
  if(!asked)return previous;
  const previousTurn=previous.turns[previous.turns.length-1];
  const lastLive=previousTurn?.mode!=="ai"&&previousTurn?.answer.status==="ok"?previousTurn.answer.question:undefined;
  const requestedMode=form.get("mode"),route=requestedMode==="auto"?routeManagementMessage(asked,lastLive):null;
  if(route?.kind==="choose")return previous;
  const id=previous.sequence+1,ai=available&&(requestedMode==="ai"||route?.kind==="ai");
  if(route?.kind==="live"){form.set("question",route.id);form.delete("customQuestion");}
  setSendingMode(ai?"ai":"live");setSending(asked);setQuestion("");setApproved(false);setIncludePrevious(false);setMemoryKey("");
  let turn:Turn;
  if(ai){
   const last=previous.turns[previous.turns.length-1];
   const contextUsed=form.get("includePrevious")==="on"&&last?.mode==="ai"&&!last.error;
   const context=contextUsed&&last.mode==="ai"?"Previous AI question: "+last.question.slice(0,200)+"\nPrevious AI answer excerpt: "+last.text.slice(0,650)+"\n\nFollow-up: ":"";
   const brief=context+asked;
   const chosenMemory=memory.find(v=>v.id+":"+v.revision===form.get("memoryKey"));
   let text="",error="";
   try{
    if(form.get("approved")!=="on"||brief.length>2000)throw Error("Review and approve the AI prompt before sending. Keep the combined prompt within 2,000 characters.");
    const r=await fetch("/api/admin/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task:"question",brief,includeMetrics:false,includeKnowledge:false,knowledgeQuery:"",confirmed:true,...(chosenMemory?{memorySelection:{id:chosenMemory.id,revision:chosenMemory.revision}}:{})}),signal:AbortSignal.timeout(35000)});
    const d=await r.json();if(!r.ok||typeof d.answer!=="string")throw Error(typeof d.error==="string"?d.error:"AI request failed.");
    text=d.answer;
   }catch(e){error=e instanceof Error?e.message:"AI request failed.";}
   turn={id,question:asked,mode:"ai",text,error:error||undefined,contextUsed,memoryTitle:!error?chosenMemory?.title:undefined};
  }else{
   let answer:ManagementAnswer;try{answer=await askManagementQuestion({status:"idle"},form);}catch{answer={status:"unavailable"};}
   turn={id,question:asked,answer,mode:"live"};
  }
  setSending("");
  return {sequence:id,turns:[...previous.turns,turn].slice(-12)};
 },initial);
 // Changing the child key resets this conversation without persisting customer data.
 const end=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),form=useRef<HTMLFormElement>(null),library=useRef<HTMLDetailsElement>(null),lastSequence=useRef(0);
 useEffect(()=>{if(!pending&&state.sequence>lastSequence.current){lastSequence.current=state.sequence;end.current?.scrollIntoView({block:"nearest",behavior:"instant"});}},[state.sequence,pending]);
 const last=state.turns[state.turns.length-1],canFollow=last?.mode==="ai"&&!last.error;
 const choose=(q:string)=>{if(pending)return;if(library.current)library.current.open=false;setMode("live");setApproved(false);setIncludePrevious(false);setMemoryKey("");setQuestion(q);input.current?.focus();input.current?.scrollIntoView({block:"nearest"});};
 const continueAi=()=>{if(pending||!available)return;setMode("ai");setIncludePrevious(true);setApproved(false);input.current?.focus();input.current?.scrollIntoView({block:"nearest"});};
 const chooseCreative=(q:string)=>{if(pending||!available)return;if(library.current)library.current.open=false;setMode("ai");setApproved(false);setIncludePrevious(false);setMemoryKey("");setQuestion(q);input.current?.focus();input.current?.scrollIntoView({block:"nearest"});};
 const changeMode=(next:ChatMode)=>{setMode(next);setApproved(false);setIncludePrevious(false);setMemoryKey("");};
 const previousLive=last?.mode!=="ai"&&last?.answer.status==="ok"?last.answer.question:undefined;
 const route=mode==="auto"?routeManagementMessage(question,previousLive):null;
 const effectiveAi=mode==="ai"||route?.kind==="ai";
 const selectedMemory=memory.find(v=>v.id+":"+v.revision===memoryKey);
 const limit=effectiveAi?(includePrevious&&canFollow?1000:2000):mode==="auto"?2000:240;
 const ready=!!question.trim()&&question.length<=limit&&!pending&&(mode!=="auto"||route?.kind!=="choose")&&(!effectiveAi||approved);
 return <section className={"cms-media-card "+styles.chatCard} id={seo?"hannah-seo-questions":"hannah-ask"}>
 <div className={styles.chatHeader}><span className={styles.chatAvatar}><AdminIcon kind="sparkles"/></span><div><h2>{seo?"Hannah · SEO chat":"Chat with Hannah"}</h2><small>{available?"Business records & creative intelligence":"Live business records · read-only"}</small></div><span className={styles.chatLive}><i/> {available?"AI configured":"Live tools"}</span></div>
 <div className={styles.chatArea} aria-label="Conversation">
 {!state.turns.length&&!pending?<div className={styles.chatWelcome}><span className={styles.welcomeAvatar}><AdminIcon kind="sparkles"/></span><h3>{seo?"What would you like to know about SEO?":"How can I help with your business?"}</h3><p>Ask a question below, or start with a common business query.</p><div className={styles.starterGrid}>{(seo?seoStarters:starters).map(([id,title])=><button key={id} type="button" onClick={()=>choose(label(id))}><AdminIcon kind={id.includes("seo")?"chart":id==="urgent"?"mail":id==="followups"?"chat":id==="campaign-focus"?"calendar":"sparkles"}/><span>{title}</span><span aria-hidden="true">›</span></button>)}</div></div>:null}
 {state.turns.map((t,i)=>t.mode==="ai"?<AiAnswer key={t.id} turn={t} latest={i===state.turns.length-1&&!pending} onContinue={continueAi}/>:<LiveAnswer key={t.id} turn={t} latest={i===state.turns.length-1&&!pending} onAsk={choose}/>)}
 {pending&&<div className={styles.pendingTurn}><div className={styles.userMessage}><span>You</span><p>{sending||"Checking your request…"}</p></div><div className={styles.typing} role="status"><span className={styles.chatAvatar}><AdminIcon kind="sparkles"/></span><span>{sendingMode==="ai"?"Hannah is preparing a response":"Hannah is checking records"}</span><span className={styles.typingDots} aria-hidden="true"><i/><i/><i/></span></div></div>}
 <div ref={end} aria-live="polite" className={styles.chatEnd}>{!pending&&state.sequence>0?"Latest answer is ready.":""}</div>
 </div>
 <form ref={form} action={dispatch} className={styles.chatComposer}>
 <input type="hidden" name="mode" value={mode}/>
 {available&&<div className={styles.chatModes} role="group" aria-label="Response mode"><button type="button" aria-pressed={mode==="auto"} disabled={pending} onClick={()=>changeMode("auto")}><AdminIcon kind="sparkles"/> Auto</button><button type="button" aria-pressed={mode==="live"} disabled={pending} onClick={()=>changeMode("live")}><AdminIcon kind="document"/> Live records</button><button type="button" aria-pressed={mode==="ai"} disabled={pending} onClick={()=>changeMode("ai")}><AdminIcon kind="sparkles"/> Creative AI</button></div>}
 {mode==="auto"&&!!question.trim()&&route&&<div className={styles.routeHint} aria-live="polite">
 {route.kind==="live"?<><strong>Live records · {route.contextual?"Follow-up recognised":"Matched question"}</strong><span>{label(route.id)}</span><small>Checked within Ziprus Creative. No prompt sent to Groq.</small></>:route.kind==="ai"?<><strong>Creative AI · suggested</strong><span>Review and approve the provider request below.</span></>:<><strong>Choose how to continue</strong><span>{route.reason}</span>{route.suggestions.length>0&&<div className={styles.suggestions}>{route.suggestions.map(id=><button key={id} type="button" onClick={()=>choose(label(id))}>{label(id)}</button>)}</div>}</>}
 </div>}
 {effectiveAi&&<div className={styles.aiConsent}><p>Your reviewed message and the business profile are shared with Groq. Do not include private customer details, emails or secrets. For optional catalogue or aggregate metrics, use Advanced drafting below.</p>
 {canFollow&&<label><input type="checkbox" name="includePrevious" checked={includePrevious} onChange={e=>{setIncludePrevious(e.target.checked);setApproved(false);}} disabled={pending}/> Include an excerpt from the previous AI exchange</label>}
 {includePrevious&&canFollow&&last.mode==="ai"&&<details><summary>Review previous context to be shared</summary><p>{last.question.slice(0,200)}</p><p>{last.text.slice(0,650)}</p></details>}
 {memory.length>0&&<><label style={{display:"grid"}}>Optional saved business guidance<select name="memoryKey" value={memoryKey} onChange={e=>{setMemoryKey(e.target.value);setApproved(false);}} disabled={pending}><option value="">Do not share a note</option>{memory.map(v=><option key={v.id} value={v.id+":"+v.revision}>{v.title} · {memoryLabels[v.kind]}</option>)}</select></label>{selectedMemory&&<div><strong>Review exact note to share</strong><p>{selectedMemory.title}</p><p>{selectedMemory.body}</p><small>Revision {selectedMemory.revision} · {selectedMemory.updated.slice(0,10)}</small></div>}</>}
 <Link href="/admin?section=assistant&view=memory">Manage saved business guidance →</Link>
 <label><input type="checkbox" name="approved" checked={approved} onChange={e=>setApproved(e.target.checked)} disabled={pending}/> I reviewed this prompt and approve sending it to Groq.</label></div>}

 <label htmlFor={seo?"hannah-seo-input":"hannah-question-input"} className={styles.srOnly}>Message Hannah</label>
 <div className={styles.composerBox}><textarea ref={input} id={seo?"hannah-seo-input":"hannah-question-input"} name="customQuestion" value={question} onChange={e=>{setQuestion(e.target.value);setApproved(false);}} rows={2} maxLength={limit} placeholder={effectiveAi?"Ask for advice or a draft…":seo?"Ask about search performance…":"Message Hannah…"} disabled={pending} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing&&ready){e.preventDefault();form.current?.requestSubmit();}}}/><button type="submit" className={styles.send} disabled={!ready} aria-label="Send message"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button></div>
 <details ref={library} className={styles.questionMenu}><summary><span><AdminIcon kind="document"/> Browse all supported questions</span> <span className={styles.libraryCount}>{managementQuestions.filter(q=>!seo||isSeoQuestion(q.id)||q.id.startsWith("seo-")).length} live</span></summary>
 <div className={styles.library}>
 {available&&<div className={styles.chatModes} role="group" aria-label="Question library type"><button type="button" aria-pressed={libraryTab==="live"} onClick={()=>setLibraryTab("live")}>Live questions</button><button type="button" aria-pressed={libraryTab==="ai"} onClick={()=>setLibraryTab("ai")}>Creative AI prompts</button></div>}
 <input type="search" aria-label="Search questions" placeholder="Search questions or topics…" value={librarySearch} onChange={e=>setLibrarySearch(e.target.value)} className={styles.librarySearch}/>
 {librarySearch.trim()&&!(libraryTab==="ai"?creativeQuestionGroups.some(g=>g.prompts.some(p=>(g.name+" "+p).toLowerCase().includes(librarySearch.trim().toLowerCase()))):questionGroups.some(g=>managementQuestions.some(q=>g.ids.some(id=>id===q.id)&&(!seo||q.id.startsWith("seo-"))&&(g.name+" "+q.label).toLowerCase().includes(librarySearch.trim().toLowerCase()))))&&<p className={styles.notice}>No matching questions. Try another topic or clear the search.</p>}
 <p className={styles.chatFootnote}>{libraryTab==="ai"?"Suggested prompts for AI advice and writing. You can also type your own.":"All currently implemented live queries. Choose any question to fill the message box."}</p>
 {libraryTab==="live"?questionGroups.map(g=>{const rows=managementQuestions.filter(q=>g.ids.some(id=>id===q.id)&&(!seo||q.id.startsWith("seo-"))&&(g.name+" "+q.label).toLowerCase().includes(librarySearch.trim().toLowerCase()));return rows.length?<details key={g.name+librarySearch} className={styles.libraryGroup} open={librarySearch.trim()?true:undefined}><summary>{g.name} <span>{rows.length}</span></summary><div className={styles.questionList}>{rows.map(q=><button key={q.id} type="button" disabled={pending} onClick={()=>choose(q.label)}>{q.label}</button>)}</div></details>:null;}):creativeQuestionGroups.map(g=>{const rows=g.prompts.filter(p=>(g.name+" "+p).toLowerCase().includes(librarySearch.trim().toLowerCase()));return rows.length?<details key={g.name+librarySearch} className={styles.libraryGroup} open={librarySearch.trim()?true:undefined}><summary>{g.name} <span>{rows.length}</span></summary><div className={styles.questionList}>{rows.map(p=><button key={p} type="button" disabled={pending} onClick={()=>chooseCreative(p)}>{p}</button>)}</div></details>:null;})}
 </div></details>
 <p className={styles.chatFootnote}>{effectiveAi?"AI messages require approval. Live-record answers are never included automatically.":mode==="auto"?"Auto matches supported questions locally; uncertain requests need your selection.":"Live queries stay within the business application."} Last 12 exchanges in this open page; not saved in browser storage.</p>
 </form>
 {seo&&<Link className="sales-open-link" href="/admin?section=communication&view=seo&kind=hannah-actions">SEO Action Centre →</Link>}
 </section>;
}
export function HannahManagementQuestions({seo=false,aiEnabled=false,memory=[]}:{seo?:boolean;aiEnabled?:boolean;memory?:MemoryPreview[]}={}){
 const [chat,setChat]=useState(0),[confirm,setConfirm]=useState(false);
 return <div className={styles.chatShell}><div className={styles.chatToolbar}><span>Conversation <small>· current session</small></span>{confirm?<div><span>Clear this chat?</span><button type="button" onClick={()=>{setChat(c=>c+1);setConfirm(false);}}>Clear</button><button type="button" onClick={()=>setConfirm(false)}>Cancel</button></div>:<button type="button" onClick={()=>setConfirm(true)}><AdminIcon kind="chat"/> New chat</button>}</div><HannahConversation key={chat} seo={seo} aiEnabled={aiEnabled} memory={memory}/></div>;
}
