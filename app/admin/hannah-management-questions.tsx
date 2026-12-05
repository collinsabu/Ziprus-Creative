"use client";
import Link from "next/link";
import {useActionState} from "react";
import {managementQuestions,type ManagementAnswer} from "@/lib/hannah-management-questions";
import {askManagementQuestion} from "./hannah-management-question-actions";
import {AdminIcon} from "./admin-icon";
export function HannahManagementQuestions(){
 const [answer,ask,pending]=useActionState(askManagementQuestion,{status:"idle"} as ManagementAnswer);
 return <section className="cms-media-card assistant-briefing" id="hannah-management-questions">
 <div className="catalogue-section-heading"><div><h2>Ask Hannah · Live management questions</h2><p>Read-only answers from connected inboxes and recorded customer activity. No external AI request.</p></div><span className="communication-module-icon"><AdminIcon kind="sparkles"/></span></div>
 <form action={ask} className="staff-form"><label>Management question<select name="question" defaultValue="priorities" disabled={pending}>{managementQuestions.map(q=><option value={q.id} key={q.id}>{q.label}</option>)}</select></label><button className="action" disabled={pending}>{pending?"Checking records…":"Ask Hannah"}</button></form>
 {answer.status==="ok"&&!pending&&<><h3>{managementQuestions.find(q=>q.id===answer.question)?.label}</h3><p>UK date: {answer.ukDate} · Checked {answer.asOf?new Date(answer.asOf).toLocaleString("en-GB",{timeZone:"Europe/London"}):"Unknown"}</p>{answer.question==="priorities"&&<p>Review explicit due follow-ups, time-sensitive inbox signals, and quotation drafts or expiry first. Verify customer context before acting.</p>}<div className="assistant-summary-grid">{answer.sources?.map(s=><article className="assistant-summary-card" key={s.label}><h3>{s.label}</h3><strong>{s.count===undefined?"Not available":(s.status==="partial"?"At least ":"")+s.count.toLocaleString("en-GB")}</strong><p>{s.detail}</p>{s.items.map((item,i)=><div className="marketing-outcome-row" key={i}><div><strong>{item.title}</strong><p>{item.detail}</p><Link href={item.href}>Open source workspace →</Link></div></div>)}</article>)}</div><p className="overview-note">Read status does not establish reply status. Subject matches are not confirmed leads. Only current Inbox contents are searched, so messages moved elsewhere today are excluded.</p></>}
 {answer.status!=="idle"&&answer.status!=="ok"&&!pending&&<p role="alert">{answer.status==="limited"?"Request limit reached. Try again later.":"Records could not be checked. No business figures have been assumed."}</p>}
 </section>;
}
