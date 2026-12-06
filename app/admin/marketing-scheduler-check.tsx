import {communicationStaff} from "@/lib/creative-communication";
import {schedulerSecretConfigured,campaignSchedulingEnabled} from "@/lib/marketing-campaign-scheduler";
import {schedulerChecks} from "@/lib/marketing-scheduler-check";
const fmt=(d:Date)=>new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"medium",timeZone:"Europe/London"}).format(d);
export async function MarketingSchedulerCheck(){
 if(!await communicationStaff())return null;
 try{
 const r=await (await schedulerChecks()).findOne({_id:"diagnostic"}),fresh=!!r&&Date.now()-r.lastAt.getTime()<15*60000;
 return <section className="cms-media-card"><h2>Scheduler connection test</h2><p>Safe diagnostic only. This endpoint never sends email or changes a campaign queue.</p><div className="newsletter-queue-summary"><div><small>Authentication</small><strong>{schedulerSecretConfigured()?"Configured":"Not configured"}</strong></div><div><small>Diagnostic runs</small><strong>{r?.count||0}</strong></div><div><small>Last check</small><strong>{r?fresh?"Recent":"Stale":"Not yet checked"}</strong></div><div><small>Live scheduling</small><strong>{campaignSchedulingEnabled()?"Enabled":"Disabled"}</strong></div></div>{r&&<><p>First successful request: {fmt(r.firstAt)} · Latest: {fmt(r.lastAt)} (UK time)</p><p>Window validation: {r.windowChecks?"Passed":"Failed"} · Due campaign found at last check: {r.due?"Yes":"No"} · Emails sent by diagnostic: 0</p></>}<p>Configure cron-job.org to POST to <code style={{overflowWrap:"anywhere"}}>https://zipruscreative.co.uk/api/cron/marketing-campaigns</code> with the existing Authorization bearer header and a five-minute interval for live delivery. The separate /check route is diagnostic only, so its displayed timestamp may be stale after switching to the live endpoint. Never put the secret in the URL.</p></section>;
 }catch{return <section className="cms-media-card"><h2>Scheduler connection test</h2><p role="alert">Diagnostic records unavailable.</p></section>;}
}
