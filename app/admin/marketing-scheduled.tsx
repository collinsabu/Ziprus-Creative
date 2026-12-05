import Link from "next/link";
import {redirect} from "next/navigation";
import {communicationStaff} from "@/lib/creative-communication";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {campaignSchedulingEnabled} from "@/lib/marketing-campaign-scheduler";
import {audienceLabel} from "@/lib/marketing-contact-types";
import {databasePage,SalesTable} from "./sales-ui";
import {MarketingSchedulerCheck} from "./marketing-scheduler-check";
const root="/admin?section=communication&view=campaigns";
const fmt=(s:string)=>new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/London"}).format(new Date(s));
export async function MarketingScheduled({page}:{page?:string}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 try{
 const col=await newsletterCampaigns(),filter={"dispatch.schedule":{$exists:true}},pg=databasePage(await col.countDocuments(filter),page),rows=await col.find(filter).sort({"dispatch.schedule.notBefore":-1,_id:1}).skip(pg.skip).limit(pg.limit).toArray(),now=new Date().toISOString();
 return <><MarketingSchedulerCheck/><section className="cms-media-card sales-list-panel"><div className="catalogue-section-heading"><div><h2>Scheduled campaigns</h2><p>{campaignSchedulingEnabled()?"Scheduling configuration enabled; worker connection and actual dispatch are separate.":"Automatic delivery disabled by configuration."}</p></div><Link href={root}>Campaign library →</Link></div><p>Only separately authorised delivery windows appear here. A draft planned date is not an automatic schedule. Times shown in UK local time.</p><SalesTable headers={["Campaign","Audience","Delivery window","Schedule state","Queue","Action"]} empty={!rows.length}>{rows.map(r=>{const d=r.dispatch!,s=d.schedule!,state=d.state!=="queued"?d.state:!s.enabled?"Stopped":s.notAfter<=now?"Expired":s.notBefore>now?"Awaiting start":"Within window";return <tr key={r._id}><td><strong>{r.name}</strong></td><td>{audienceLabel(d.audience)}</td><td>{fmt(s.notBefore)}<small>Until {fmt(s.notAfter)}</small></td><td>{state}</td><td>{d.recipients.filter(x=>x.state==="queued").length} queued · {d.recipients.filter(x=>x.state==="accepted").length} accepted</td><td><Link href={root+"&item="+encodeURIComponent(r._id)+"#sales-detail"}>Manage →</Link></td></tr>})}</SalesTable><div className="catalogue-pagination"><span>{pg.total} schedules · Page {pg.page} of {pg.count}</span><div>{pg.page>1&&<Link href={root+"&kind=scheduled&page="+(pg.page-1)}>← Previous</Link>}{pg.page<pg.count&&<Link href={root+"&kind=scheduled&page="+(pg.page+1)}>Next →</Link>}</div></div></section></>;
 }catch{return <p role="alert">Scheduled campaign records unavailable.</p>;}
}
