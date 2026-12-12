import Link from "next/link";
import {communicationStaff,contentDrafts} from "@/lib/creative-communication";
import {emailConversations} from "@/lib/creative-email";
import {orderRequests} from "@/lib/order-requests";
import {ideaRequests} from "@/lib/idea-requests";
import {quotations,proofs} from "@/lib/customer-projects";
import {jobs} from "@/lib/creative-jobs";
import {ukToday} from "@/lib/creative-finance";
import {smartAlertData} from "@/lib/hannah-smart-alerts";
import {alertsRoot} from "@/lib/hannah-alert-types";
import {reminderData} from "@/lib/hannah-calendar";
import {taskCounts} from "@/lib/hannah-tasks";
import {aiConfigured} from "@/lib/creative-assistant";
import {AdminIcon} from "./admin-icon";

type Insight={count:number;label:string;singular:string;href:string;urgent?:boolean};
const root="/admin?section=communication";
async function readInsights(){
 const today=ukToday(),now=new Date();
 // Deliberately use bounded count queries, not the full analytics/AI snapshot.
 const results=await Promise.allSettled([
 (async():Promise<Insight>=>({count:(await taskCounts()).overdue,label:"management tasks overdue",singular:"management task overdue",href:"/admin?section=assistant&view=tasks&category=overdue",urgent:true}))(),
 (async():Promise<Insight>=>({count:await (await jobs()).countDocuments({status:{$nin:["completed","cancelled"]},dueDate:{$gte:"2000-01-01",$lt:today}}),label:"overdue jobs need attention",singular:"overdue job needs attention",href:"/admin?section=jobs&status=overdue",urgent:true}))(),
 (async():Promise<Insight>=>({count:await (await emailConversations()).countDocuments({status:{$in:["open","waiting"]},followUpDate:{$gte:"2000-01-01",$lte:today}}),label:"customer follow-ups due",singular:"customer follow-up due",href:root+"&view=inbox&kind=conversations&status=due",urgent:true}))(),
 (async():Promise<Insight>=>{const [orders,ideas]=await Promise.all([(await orderRequests()).countDocuments({status:"new"}),(await ideaRequests()).countDocuments({status:"new"})]);return {count:orders+ideas,label:"new website requests to review",singular:"new website request to review",href:root+"&view=inbox&status=new"};})(),
 (async():Promise<Insight>=>({count:await (await quotations()).countDocuments({status:"awaiting",expiresAt:{$gt:now}}),label:"quotations awaiting customer response",singular:"quotation awaiting customer response",href:"/admin?section=quotations&status=awaiting"}))(),
 (async():Promise<Insight>=>({count:await (await proofs()).countDocuments({status:"awaiting"}),label:"artwork approvals pending",singular:"artwork approval pending",href:"/admin?section=designs&status=awaiting"}))(),
 (async():Promise<Insight>=>({count:await (await contentDrafts()).countDocuments({status:"planned",plannedDate:{$gte:"2000-01-01",$lte:today}}),label:"social posts due for manual publishing",singular:"social post due for manual publishing",href:root+"&view=social&status=due"}))()
 ]);
 const available=results.flatMap(r=>r.status==="fulfilled"?[r.value]:[]);
 return {available,unavailable:results.length-available.length};
}

function HannahAvatar(){return <svg className="hannah-insight-avatar" viewBox="0 0 96 96" fill="none" aria-hidden="true">
 <defs><linearGradient id="hannah-shell" x1="18" y1="14" x2="79" y2="84" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset="1" stopColor="#a9dfff"/></linearGradient><linearGradient id="hannah-face" x1="24" y1="30" x2="74" y2="73" gradientUnits="userSpaceOnUse"><stop stopColor="#103e82"/><stop offset="1" stopColor="#101a43"/></linearGradient></defs>
 <circle cx="48" cy="50" r="44" fill="#c5ebff" fillOpacity=".09"/>
 <circle cx="48" cy="50" r="39" stroke="#89e5ff" strokeOpacity=".3" strokeDasharray="3 5"/>
 <g className="hannah-robot-body"><path d="M48 25V14" stroke="#b6ebff" strokeWidth="3" strokeLinecap="round"/><circle cx="48" cy="12" r="4.5" fill="#59e6ff"/>
 <rect x="9" y="40" width="12" height="25" rx="6" fill="#78c9ff"/><rect x="75" y="40" width="12" height="25" rx="6" fill="#78c9ff"/>
 <rect x="17" y="24" width="62" height="57" rx="24" fill="url(#hannah-shell)" stroke="#fff" strokeWidth="1.5"/>
 <rect x="24" y="35" width="48" height="34" rx="14" fill="url(#hannah-face)"/>
 <g className="hannah-robot-eyes" fill="#70efff"><rect x="34" y="44" width="7" height="10" rx="3.5"/><rect x="55" y="44" width="7" height="10" rx="3.5"/></g>
 <path d="M42 59Q48 64 54 59" stroke="#8deeff" strokeWidth="2" strokeLinecap="round"/>
 <rect x="41" y="28" width="14" height="3" rx="1.5" fill="#2cbfee"/><rect x="38" y="75" width="20" height="3" rx="1.5" fill="#2cbfee"/></g>
 <path className="hannah-robot-star" d="M81 11l1.9 5.1L88 18l-5.1 1.9L81 25l-1.9-5.1L74 18l5.1-1.9z" fill="#f5cbff"/>
 </svg>;}

export async function HannahInsights(){
 if(!await communicationStaff())return null;
 const [{available,unavailable},reminders,smart]=await Promise.all([readInsights(),reminderData().catch(()=>null),smartAlertData().catch(()=>null)]),active=available.filter(r=>r.count>0),shown=active.slice(0,4);
 return <section className="hannah-insights-card" aria-labelledby="hannah-insights-title">
 <div className="hannah-insights-heading"><div className="hannah-avatar-wrap"><HannahAvatar/></div><div className="hannah-insights-intro"><span className="hannah-insights-eyebrow">YOUR BUSINESS ASSISTANT</span><h2 id="hannah-insights-title">Hannah Insights</h2><p>Your next priorities, at a glance.</p></div><span className="hannah-insights-mode"><span aria-hidden="true"/>{available.length===0?"Records unavailable":"Live records"}</span></div>
 {shown.length>0?<ul className="hannah-insights-list">{shown.map(r=><li key={r.href}><Link href={r.href}><span className={"hannah-insight-marker"+(r.urgent?" urgent":"")}><AdminIcon kind={r.urgent?"clock":"document"}/></span><span><strong>{r.count.toLocaleString("en-GB")}</strong> {r.count===1?r.singular:r.label}</span><span className="hannah-insight-arrow" aria-hidden="true">›</span></Link></li>)}</ul>:<div className="hannah-insights-empty"><span className="hannah-insight-marker"><AdminIcon kind="sparkles"/></span><p>{available.length===0?"I couldn't read the business records right now. Please open the relevant workspaces to review your priorities.":"No outstanding priorities found in the available records. Review your marketing plan and prepare for new customer enquiries."}</p></div>}
 {unavailable>0&&<p className="hannah-insights-warning" role="status">Some insight sources are unavailable. Missing figures have not been treated as zero.</p>}
 {reminders?.latest&&!reminders.acknowledged&&<p><Link style={{color:"inherit",textDecoration:"underline"}} href="/admin?section=assistant&view=reminders">Review unacknowledged reminder · {reminders.latest.day} →</Link></p>}
 {smart?.latest&&smart.unread>0&&<p><Link style={{color:"inherit",textDecoration:"underline"}} href={alertsRoot}>{smart.unread} unacknowledged smart alerts · {smart.latest.day} →</Link></p>}
 <div className="hannah-insights-footer"><Link className="hannah-insights-cta" href="/admin?section=assistant#hannah-ask"><AdminIcon kind="sparkles"/><span>Ask Hannah a question</span><span aria-hidden="true">→</span></Link><p>{active.length>4?"Showing the first four priorities. ":""}Based on stored business records · {aiConfigured()?"AI assistance available":"AI connection pending"}</p></div>
 </section>;
}
