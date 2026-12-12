import Link from "next/link";
import {redirect} from "next/navigation";
import {communicationStaff} from "@/lib/creative-communication";
import {businessSnapshot,attentionItems,aiConfigured} from "@/lib/creative-assistant";
import {gbp} from "@/lib/customer-projects";
import {AdminIcon} from "./admin-icon";
import {HannahMarketing} from "./hannah-marketing";
import {HannahActionCentre} from "./hannah-action-centre";
import {actionRoot} from "@/lib/hannah-action-types";
import {HannahAlerts} from "./hannah-alerts";
import {alertsRoot} from "@/lib/hannah-alert-types";
import {HannahReports} from "./hannah-reports";
import {reportsRoot} from "@/lib/hannah-report-types";
import {HannahCalendar,HannahReminders} from "./hannah-calendar";
import {calendarRoot,reminderRoot} from "@/lib/hannah-calendar-types";
import {HannahTasks} from "./hannah-tasks";
import {taskCounts} from "@/lib/hannah-tasks";
import {taskRoot} from "@/lib/hannah-task-types";
import {HannahMemory} from "./hannah-memory";
import {memoryPreviews} from "@/lib/hannah-business-memory";
import {HannahKnowledge} from "./hannah-knowledge";
import {AssistantComposer} from "./assistant-composer";
import {groqConnection} from "@/lib/creative-groq-connection";
import {GroqCheckForm} from "./groq-check-form";
import {HannahManagementQuestions} from "./hannah-management-questions";
import {HannahNavigation} from "./hannah-navigation";
import styles from "./hannah-dashboard.module.css";
const comm="/admin?section=communication";
const num=(v:number|null|undefined)=>v==null?"—":v.toLocaleString("en-GB");
type Tile={label:string;value:number|string|null|undefined;icon:string;href:string;tone?:string;note:string};
function TileCard({tile:t}:{tile:Tile}){return <Link href={t.href} className={styles.metric+" "+(t.tone?styles[t.tone]||"":"")}><div className={styles.metricTop}><span className={styles.metricIcon}><AdminIcon kind={t.icon}/></span><span aria-hidden="true" className={styles.metricArrow}>↗</span></div><span className={styles.metricLabel}>{t.label}</span><strong>{typeof t.value==="string"?t.value:num(t.value)}</strong><small>{t.value==null?"Unavailable":t.note}</small></Link>;}
type AssistantParams={view?:string;q?:string;kind?:string;page?:string;item?:string;status?:string;category?:string;source?:string};
export async function CreativeAssistant({params={}}:{params?:AssistantParams}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 return <div className={styles.hannahFrame}><HannahNavigation view={params.view}/><HannahWorkspace params={params}/></div>;
}
async function HannahWorkspace({params}:{params:AssistantParams}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 if(params.view==="actions")return <HannahActionCentre params={params}/>;
 if(params.view==="alerts")return <HannahAlerts params={params}/>;
 if(params.view==="reports")return <HannahReports params={params}/>;
 if(params.view==="calendar")return <HannahCalendar params={params}/>;
 if(params.view==="reminders")return <HannahReminders params={params}/>;
 if(params.view==="tasks")return <HannahTasks params={params}/>;
 if(params.view==="memory")return <HannahMemory params={params}/>;
 if(params.view==="marketing")return <HannahMarketing/>;
 if(params.view==="knowledge")return <><header className="communication-hero"><div><h1>Hannah</h1><p>Published business knowledge</p></div><div className="communication-hero-art"><AdminIcon kind="sparkles"/></div></header><HannahKnowledge params={params}/></>;
 const knowledgePath=typeof params.item==="string"&&/^\/(shop|business-solutions)\/[a-z0-9/-]{1,100}$/.test(params.item)?params.item:"";
 const [snapshot,groq,memory,taskStats]=await Promise.all([businessSnapshot(),groqConnection().catch(()=>null),memoryPreviews().catch(()=>[]),taskCounts().catch(()=>null)]),a=attentionItems(snapshot),m=snapshot.marketing,o=snapshot.operations,f=snapshot.finance,c=snapshot.catalogue,enabled=aiConfigured(),draft=!!knowledgePath||params.kind==="marketing";
 const tiles:Tile[]=[{label:"New website requests",value:m?.newWebsiteRequests,icon:"sales",href:comm+"&view=inbox&status=new",note:"Current new status"},{label:"Customer follow-ups due",value:m?.followUpsDue,icon:"clock",tone:"amber",href:comm+"&view=inbox&kind=conversations&status=due",note:"Due today or earlier"},{label:"Quotes awaiting response",value:m?.awaitingQuotes,icon:"document",tone:"violet",href:"/admin?section=quotations&status=awaiting",note:"Issued and unexpired"},{label:"Active jobs",value:o?.activeJobs,icon:"jobs",tone:"green",href:"/admin?section=jobs&status=active",note:"Current workload"}];

 const groups=[{title:"Sales & marketing",icon:"chart",values:m?[["New website requests",m.newWebsiteRequests],["Quotes awaiting response",m.awaitingQuotes],["Follow-ups due",m.followUpsDue],["Accepted quotation value · 7 days",gbp(m.weeklyAcceptedQuotePence)]]:null,href:comm},{title:"Projects & fulfilment",icon:"jobs",values:o?[["Active jobs",o.activeJobs],["Overdue jobs",o.overdueJobs],["Ready jobs",o.readyJobs],["Open supplier records",o.openSupplierRecords]]:null,href:"/admin?section=jobs"},{title:"Finance",icon:"finance",values:f?[["Internal billing",gbp(f.internalBillingPence)],["Recorded receipts",gbp(f.recordedReceiptsPence)],["Outstanding balances",gbp(f.outstandingPence)]]:null,href:"/admin?section=finance"},{title:"Website & catalogue",icon:"web",values:c?[["Published categories",c.publishedCategories],["Published offers",c.publishedOffers],["Published services",c.publishedServices]]:null,href:"/admin?section=catalogue"}];
 return <div className={styles.workspace+" "+styles.homeWorkspace}><header className={styles.homeHero}><span className={styles.avatar}><AdminIcon kind="sparkles"/></span><div className={styles.heroCopy}><span className={styles.eyebrow}>ZIPRUS CREATIVE · BUSINESS INTELLIGENCE</span><h1>Your business, in focus.</h1><p>Ask Hannah a question, check your priorities or prepare your next action.</p><div className={styles.statusRow}><span className={styles.status}><span className={styles.dot}/>Live-record tools</span><span className={styles.status}><span className={styles.dot+(enabled&&groq?.record?.status==="verified"?"":" "+styles.pendingDot)}/>{!enabled?"Generative AI pending":groq?.record?.status==="verified"?"AI verified":groq?.record?.status==="failed"?"AI check needs attention":"AI configured · test required"}</span></div></div><Link className={styles.heroReportLink} href={reportsRoot}><AdminIcon kind="chart"/> Management reports <span aria-hidden="true">→</span></Link></header>
 <div className={styles.homeColumns}><div className={styles.chatColumn}>
 <HannahManagementQuestions aiEnabled={enabled} memory={memory}/>
 <details id="hannah-ai-draft" className={"cms-media-card "+styles.aiPanel} open={draft||undefined}><summary><span className={styles.metricIcon}><AdminIcon kind="sparkles"/></span><span>Advanced drafting &amp; AI settings<small>{enabled?"Write, brainstorm and prepare content":"Provider setup pending · live questions work above"}</small></span><span aria-hidden="true">⌄</span></summary><AssistantComposer key={(knowledgePath||"main")+"-"+(params.kind==="marketing"?"marketing":"general")} enabled={enabled} initialTask={params.kind==="marketing"?"marketing":knowledgePath?"question":"priorities"} initialBrief={params.kind==="marketing"?(knowledgePath?"Suggest a practical customer-focused promotion using this published offering. Include an audience, channel, content angle and enquiry call to action.":"Suggest a practical weekly marketing plan for Ziprus Creative."):knowledgePath?"Explain this published product or service using the supplied source.":""} initialKnowledge={knowledgePath}/><div id="hannah-ai-connection"><p className={styles.notice}> {enabled?("Configured model: "+(groq?.model||"unavailable")+". "+(groq?.record?.status==="verified"?"Last connection test passed.":"Run a connection test to verify live access.")):"AI configuration incomplete."} <Link href="/admin?section=communication&view=connections#connection-groq">Connection settings →</Link></p>{enabled&&<GroqCheckForm/>}</div></details></div>
 <aside className={styles.focusColumn} aria-label="Business priorities">
 <section className="cms-media-card"><div className={styles.heading}><div><h2>What needs your attention</h2><p>Priorities from available business records</p></div></div>{(!m||!o||!f||!c)&&<p className={styles.notice}>Some sources are unavailable: {[!m?"Marketing & sales":"",!o?"Operations":"",!f?"Finance":"",!c?"Catalogue":""].filter(Boolean).join(", ")}. Missing data is not zero.</p>}<div className={styles.priorityList}>{a.length?a.map(x=><Link key={x.label} href={x.href} className={styles.priority}><span className={styles.metricIcon}><AdminIcon kind="clock"/></span><span>{x.label}<br/><small>Review original records</small></span><b>{num(x.count)} →</b></Link>):<p className={styles.notice}>No flagged priorities in available records.</p>}</div></section>
<section className="cms-media-card"><div className={styles.heading}><div><h2>Management actions</h2><p>{taskStats?"Recorded tasks · UK dates":"Task records unavailable"}</p></div><Link href={taskRoot}>Open tasks →</Link></div><div className={styles.metrics}>{([{label:"Outstanding",value:taskStats?.open,icon:"document",href:taskRoot,note:"All active tasks"},{label:"Due today",value:taskStats?.due,icon:"calendar",href:taskRoot+"&category=today",note:"UK date"},{label:"Overdue",value:taskStats?.overdue,icon:"clock",tone:"amber",href:taskRoot+"&category=overdue",note:"Deadline passed"},{label:"Blocked",value:taskStats?.blocked,icon:"document",tone:"violet",href:taskRoot+"&category=blocked",note:"Needs attention"}] as Tile[]).map(t=><TileCard key={t.label} tile={t}/>)}</div></section>
<section className={"cms-media-card "+styles.focusLinks}><h2>Quick access</h2><div className={styles.priorityList}>{[{label:"Smart alerts",icon:"clock",href:alertsRoot},{label:"Review action proposals",icon:"sparkles",href:actionRoot},{label:"Today’s calendar",icon:"calendar",href:calendarRoot+"&category=today"},{label:"Daily reminders",icon:"document",href:reminderRoot}].map(v=><Link key={v.href} href={v.href} className={styles.priority}><span className={styles.metricIcon}><AdminIcon kind={v.icon}/></span><span>{v.label}</span><b aria-hidden="true">›</b></Link>)}</div></section>
 </aside></div>
 <section aria-labelledby="hannah-glance"><div className={styles.heading}><div><h2 id="hannah-glance">Business at a glance</h2><p>{snapshot.ukDate} · UK · current internal records</p></div><Link href={comm+"&view=overview&kind=performance"}>Full performance →</Link></div><div className={styles.metrics}>{tiles.map(t=><TileCard key={t.label} tile={t}/>)}</div></section>
 <section><div className={styles.heading}><div><h2>Detailed business metrics</h2><p>Expand a department for the underlying figures.</p></div></div><div className={styles.detailGrid}>{groups.map(g=><details className={styles.detailCard} key={g.title}><summary><span className={styles.metricIcon}><AdminIcon kind={g.icon}/></span>{g.title}<span aria-hidden="true">⌄</span></summary>{g.values?g.values.map(([k,v])=><div key={String(k)} className={styles.detailRow}><span>{k}</span><strong>{typeof v==="number"?num(v):v}</strong></div>):<p>Unavailable</p>}<Link href={g.href}>Open records →</Link></details>)}</div><p className={styles.notice}>Accepted quotations are not receipts. Internal billing is not formal invoicing or profit. Search and provider engagement reports have separate reporting periods and coverage; review them in Marketing Intelligence.</p></section>
 </div>;
}
