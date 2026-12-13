import "server-only";
import Link from "next/link";
import {financeStaff,jobFinances} from "@/lib/creative-finance";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import {SalesTable} from "./sales-ui";
import {gbp} from "@/lib/customer-projects";
import type {LiveMailNotice} from "@/lib/stripe-live-mail-plan";
export async function StripeLiveMailMonitor(){
 const staff=await financeStaff(),c=liveStripeConfig();if(staff?.role!=="owner"||!c)return null;
 try{
  const col=await jobFinances(),states=["queued","sending","accepted","review"] as const;
  const counts=await col.aggregate<{_id:string;count:number}>([{$match:{"stripeLiveLock.accountId":c.accountId}},{$unwind:"$stripeLiveMail"},{$group:{_id:"$stripeLiveMail.state",count:{$sum:1}}}]).toArray();
  const rows=await col.aggregate<{_id:string;reference:string;stripeLiveMail:LiveMailNotice}>([{$match:{"stripeLiveLock.accountId":c.accountId}},{$unwind:"$stripeLiveMail"},{$match:{"stripeLiveMail.state":{$in:["queued","sending","review","accepted"]}}},{$sort:{"stripeLiveMail.createdAt":-1}},{$limit:30},{$project:{reference:1,"stripeLiveMail.id":1,"stripeLiveMail.kind":1,"stripeLiveMail.amountPence":1,"stripeLiveMail.state":1,"stripeLiveMail.createdAt":1,"stripeLiveMail.outcome":1,"stripeLiveMail.providerId":1}}]).toArray();
  return <section className="cms-media-card sales-list-panel"><h2>Commercial payment emails</h2><p className="overview-note">Mail worker {process.env.CREATIVE_STRIPE_LIVE_MAIL_ENABLED==="true"?"enabled":"disabled"}. Provider acceptance is not confirmed delivery. Uncertain sends require review; no automatic resend.</p><div className="finance-metrics">{states.map(s=><div key={s}><span>{s==="accepted"?"Provider accepted":s==="review"?"Needs review":s}</span><strong>{counts.find(v=>v._id===s)?.count??0}</strong></div>)}</div><SalesTable headers={["Billing / notice","Amount","State","Outcome / provider ID","Queued (UK)"]} empty={!rows.length}>{rows.map(({_id,reference,stripeLiveMail:n})=><tr key={_id+":"+n.id}><td><Link href={"/admin?section=finance&job="+encodeURIComponent(_id)}>{reference}</Link><small>{n.kind}</small></td><td>{gbp(n.amountPence)}</td><td>{n.state}</td><td>{n.outcome||"Awaiting processing"}{n.providerId&&<small>{n.providerId}</small>}</td><td>{n.createdAt instanceof Date?n.createdAt.toLocaleString("en-GB",{timeZone:"Europe/London"}):"—"}</td></tr>)}</SalesTable><p className="overview-note">Latest 30 notices across the configured account. No customer email addresses or credentials are displayed. Verify uncertain outcomes in the mail provider before deciding on recovery.</p></section>;
 }catch{return <p className="cms-warning">Commercial payment email monitoring unavailable. Check the provider before retrying any email.</p>;}
}
