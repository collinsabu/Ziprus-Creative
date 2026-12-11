import {indexNowAutomationStatus} from "@/lib/creative-indexnow-automation";
import {IndexNowAutomationForm} from "./indexnow-automation-form";
const fmt=(d:Date)=>d.toLocaleString("en-GB",{timeZone:"Europe/London"});
export async function IndexNowAutomation(){
 const s=await indexNowAutomationStatus().catch(()=>undefined);
 return <section className="connection-progress-form"><strong>Automatic change notifications</strong><small>{s===undefined?"Status unavailable":!s?.baselineAt?"Baseline not established":s.lastRun?"Last change check: "+fmt(s.lastRun)+" UK":"Baseline saved"}</small>
 <p className="overview-note">Scheduled execution requires an authenticated POST cron request to /api/cron/indexnow. First run establishes a baseline; future runs detect changed public content. Scheduled job activity is not inferred from a manual check.</p>
 {s?.note&&<small>{s.note}</small>}
 {s?.baselineAt&&<small>Tracked pages: {s.pages.length} · Queued: {s.queue.length}</small>}
 <IndexNowAutomationForm/>
 <details><summary>Recent submission history</summary>{!s?.history.length?<p>No automatic submission history yet.</p>:s.history.slice(0,20).map((h,i)=><div key={i} style={{borderTop:"1px solid #dce5ef",padding:"8px 0",overflowWrap:"anywhere"}}><small>{h.url}</small><br/><small>{h.kind} · {h.result==="received"?"Received · validation pending":h.result} · {h.code||"Network error"} · {fmt(h.at)} UK</small></div>)}</details>
 </section>;
}
