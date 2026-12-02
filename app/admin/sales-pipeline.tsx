import Link from "next/link";
import {redirect} from "next/navigation";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {salesStaff,quotations,gbp,quoteLabels,type Quote} from "@/lib/customer-projects";
const stages=["New","In discussion","Quotation draft","Awaiting response","Accepted","Follow-up required","Closed"] as const;
type Stage=typeof stages[number];
type RequestRow={key:string;reference:string;title:string;name:string;email:string;createdAt:Date;status:string;linked:boolean;section:"orders"|"ideas"};
function getStage(r:RequestRow,q:Quote|undefined,now:number):Stage{
 if(r.status==="closed")return "Closed";
 if(q?.status==="accepted"||r.status==="confirmed")return "Accepted";
 if(q?.status==="awaiting")return q.expiresAt.getTime()>now?"Awaiting response":"Follow-up required";
 if(q?.status==="draft")return "Quotation draft";
 if(q?.status==="declined"||q?.status==="withdrawn"||r.status==="quoted")return "Follow-up required";
 return r.status==="new"?"New":"In discussion";
}
export async function SalesPipeline({stage}:{stage?:string}){
 if(!await salesStaff())redirect("/admin?error=forbidden");
 const [orders,ideas]=await Promise.all([(await orderRequests()).find({}).sort({createdAt:-1}).limit(100).toArray(),(await ideaRequests()).find({source:{$ne:"contact"}}).sort({createdAt:-1}).limit(100).toArray()]);
 const requests:RequestRow[]=[...orders.map(o=>({key:"order:"+o._id,reference:o.reference,title:o.items.map(i=>i.name).join(", ")||"Order request",name:o.customer.name,email:o.customer.email,createdAt:o.createdAt,status:o.status,linked:!!o.customerId,section:"orders" as const})),...ideas.map(o=>({key:"idea:"+o._id,reference:o.reference,title:o.title,name:o.customer.name,email:o.customer.email,createdAt:o.createdAt,status:o.status,linked:!!o.customerId,section:"ideas" as const}))].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime());
 const quotes=await (await quotations()).find({sourceKey:{$in:requests.map(r=>r.key)}}).sort({updatedAt:-1}).toArray();
 const grouped=new Map<string,Quote>();
 for(const q of quotes){const prev=grouped.get(q.sourceKey);if(!prev||(q.status==="accepted"&&prev.status!=="accepted"))grouped.set(q.sourceKey,q);}
 const now=Date.now();const rows=requests.map(r=>({...r,quote:grouped.get(r.key),stage:getStage(r,grouped.get(r.key),now)}));
 const selected=stages.find(s=>s===stage);const visible=selected?rows.filter(r=>r.stage===selected):rows;
 return <><p className="eyebrow">Sales &amp; enquiries</p><h1>Sales Pipeline</h1><p>Track the latest 100 order requests and 100 project enquiries. Stages are derived from existing request and quotation records. General contact messages are managed separately in Ideas &amp; Quotations.</p>
 <div className="sales-stage-grid"><Link href="/admin?section=pipeline" className="cms-media-card sales-stage" aria-current={!selected?"page":undefined}><strong>{rows.length}</strong><span>All requests</span></Link>{stages.map(s=><Link key={s} href={"/admin?section=pipeline&stage="+encodeURIComponent(s)} className="cms-media-card sales-stage" aria-current={selected===s?"page":undefined}><strong>{rows.filter(r=>r.stage===s).length}</strong><span>{s}</span></Link>)}</div>
 <h2>{selected||"All requests"}</h2>{!visible.length&&<p>No requests in this stage.</p>}
 <div className="sales-request-list">{visible.map(r=><article key={r.key} className="cms-media-card sales-request"><div><h3>{r.title}</h3><p>{r.reference} · {r.createdAt.toLocaleDateString("en-GB",{timeZone:"Europe/London"})}</p><p>{r.name} · <a href={"mailto:"+r.email}>{r.email}</a></p><span className="customer-status">{r.stage}</span>{r.quote&&<p>{quoteLabels[r.quote.status]} · {gbp(r.quote.totalPence)} · {r.quote.reference}</p>}{!r.linked&&<p>Guest request — verified customer account required for portal quotation.</p>}</div><div className="sales-request-actions"><Link href={"/admin?section="+r.section+"&request="+encodeURIComponent(r.key.split(":")[1])}>View request →</Link>{r.linked&&<Link href={"/admin?section=quotations&source="+encodeURIComponent(r.key)}>{r.quote?"Review quotations":"Prepare quotation"} →</Link>}{r.stage==="Accepted"&&<p>Confirm scope and next project steps. No payment has been recorded here.</p>}</div></article>)}</div></>;
}
