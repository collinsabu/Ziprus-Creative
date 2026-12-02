import Link from "next/link";
import {cleanSales,searchMatch,salesHref,pageRows,SalesFilters,SalesPager,SalesTable,SalesState,shortDate,type SalesParams} from "./sales-ui";
import {redirect} from "next/navigation";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {jobs,jobLabels} from "@/lib/creative-jobs";
import {salesStaff,quotations,gbp,quoteLabels,type Quote} from "@/lib/customer-projects";
const stages=["New","In discussion","Quotation draft","Awaiting response","Accepted","Job created","Confirmed order","Follow-up required","Closed"] as const;
type Stage=typeof stages[number];
type RequestRow={key:string;reference:string;title:string;name:string;email:string;createdAt:Date;status:string;linked:boolean;section:"orders"|"ideas"};
function getStage(r:RequestRow,q:Quote|undefined,now:number,hasJob:boolean):Stage{
 if(r.status==="closed")return "Closed";
 if(q?.status==="accepted")return hasJob?"Job created":"Accepted";
 if(q?.status==="awaiting")return q.expiresAt.getTime()>now?"Awaiting response":"Follow-up required";
 if(q?.status==="draft")return "Quotation draft";
 if(q?.status==="declined"||q?.status==="withdrawn"||r.status==="quoted")return "Follow-up required";
 if(r.status==="confirmed")return "Confirmed order";
 return r.status==="new"?"New":"In discussion";
}
export async function SalesPipeline({stage,params={}}:{stage?:string;params?:SalesParams}){
 if(!await salesStaff())redirect("/admin?error=forbidden");
 const [orders,ideas]=await Promise.all([(await orderRequests()).find({}).sort({createdAt:-1}).limit(100).toArray(),(await ideaRequests()).find({source:{$ne:"contact"}}).sort({createdAt:-1}).limit(100).toArray()]);
 const requests:RequestRow[]=[...orders.map(o=>({key:"order:"+o._id,reference:o.reference,title:o.items.map(i=>i.name).join(", ")||"Order request",name:o.customer.name,email:o.customer.email,createdAt:o.createdAt,status:o.status,linked:!!o.customerId,section:"orders" as const})),...ideas.map(o=>({key:"idea:"+o._id,reference:o.reference,title:o.title,name:o.customer.name,email:o.customer.email,createdAt:o.createdAt,status:o.status,linked:!!o.customerId,section:"ideas" as const}))].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime());
 const quotes=await (await quotations()).find({sourceKey:{$in:requests.map(r=>r.key)}}).sort({updatedAt:-1}).toArray();
 const grouped=new Map<string,Quote>();
 for(const q of quotes){const prev=grouped.get(q.sourceKey);if(!prev||(q.status==="accepted"&&prev.status!=="accepted"))grouped.set(q.sourceKey,q);}
 const jobRows=await (await jobs()).find({_id:{$in:[...grouped.values()].filter(q=>q.status==="accepted").map(q=>q._id)}},{projection:{_id:1,status:1}}).toArray();const jobMap=new Map(jobRows.map(j=>[j._id,j]));
 const now=Date.now();const rows=requests.map(r=>{const quote=grouped.get(r.key);const job=quote?jobMap.get(quote._id):undefined;return {...r,quote,job,stage:getStage(r,quote,now,!!job)};});
 const selected=stages.find(s=>s===stage);const filters={q:cleanSales(params.q),stage:selected,page:cleanSales(params.page)};const matching=rows.filter(r=>(!selected||r.stage===selected)&&searchMatch(filters.q,r.reference,r.title,r.name,r.email));const paged=pageRows(matching,filters.page);const visible=paged.visible;
 return <><p className="eyebrow">Sales &amp; enquiries</p><h1>Sales Pipeline</h1><p>Track the latest 100 order requests and 100 project enquiries. Stages are derived from existing request and quotation records. General contact messages are managed separately in Ideas &amp; Quotations.</p>
 <div className="sales-stage-grid"><Link href={salesHref("pipeline",filters,{stage:"",page:""})} className="cms-media-card sales-stage" aria-current={!selected?"page":undefined}><strong>{rows.length}</strong><span>All requests</span></Link>{stages.map(s=><Link key={s} href={salesHref("pipeline",filters,{stage:s,page:""})} className="cms-media-card sales-stage" aria-current={selected===s?"page":undefined}><strong>{rows.filter(r=>r.stage===s).length}</strong><span>{s}</span></Link>)}</div>
 <section className="cms-media-card sales-list-panel"><div className="catalogue-section-heading"><h2>{selected||"All requests"} ({matching.length})</h2></div><SalesFilters section="pipeline" params={filters}/><SalesTable headers={["Request","Customer","Date","Stage","Quotation","Actions"]} empty={!visible.length}>{visible.map(r=><tr key={r.key}><td><strong>{r.title}</strong><small>{r.reference} · {r.section==="orders"?"Order":"Enquiry"}</small></td><td><strong>{r.name}</strong><small>{r.linked?"Linked account":"Guest request"}</small><small><a href={"mailto:"+r.email}>{r.email}</a></small></td><td>{shortDate(r.createdAt)}</td><td><SalesState label={r.stage} state={r.stage}/></td><td>{r.quote?<><strong>{gbp(r.quote.totalPence)}</strong><small>{quoteLabels[r.quote.status]}</small></>:"Not quoted"}</td><td><div className="sales-table-actions"><Link href={"/admin?section="+r.section+"&request="+encodeURIComponent(r.key.split(":")[1])}>View request →</Link>{r.linked&&<Link href={"/admin?section=quotations&source="+encodeURIComponent(r.key)}>{r.quote?"Review quotation":"Prepare quotation"} →</Link>}{r.job&&<Link href={"/admin?section=jobs&job="+encodeURIComponent(r.job._id)}>Job · {jobLabels[r.job.status]} →</Link>}</div></td></tr>)}</SalesTable><SalesPager section="pipeline" params={filters} {...paged}/></section><p className="overview-note">Staff-confirmed orders are not customer-accepted quotations. Guest requests require a verified linked account before portal quotations can be issued.</p></>;
}
