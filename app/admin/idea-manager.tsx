import {GuestLinkForm} from "./guest-link-form";
import Link from "next/link";
import {cleanSales,searchMatch,salesHref,pageRows,SalesFilters,SalesPager,SalesTable,SalesState,SalesDetail,shortDate,type SalesParams} from "./sales-ui";
import {redirect} from "next/navigation";
import {currentStaff} from "@/lib/cms-auth";
import {canManageOrders} from "@/lib/order-requests";
import {ideaRequests,ideaStatuses,type IdeaRequest} from "@/lib/idea-requests";
const labels={new:"New",discussing:"Discussing",quoted:"Quotation provided",closed:"Closed"};
async function updateIdea(f:FormData){"use server";const staff=await currentStaff();if(!canManageOrders(staff))redirect("/admin?error=forbidden");const id=String(f.get("id")||""),status=String(f.get("status")||"") as IdeaRequest["status"];if(!/^[a-f0-9-]{36}$/i.test(id)||!ideaStatuses.includes(status))redirect("/admin?section=ideas&error=invalid");await (await ideaRequests()).updateOne({_id:id},{$set:{status,updatedAt:new Date(),updatedBy:staff!._id}});redirect("/admin?section=ideas&request="+encodeURIComponent(id)+"&notice=idea-saved");}
export async function IdeaManager({requestId,params={}}:{requestId?:string;params?:SalesParams}){
 if(!canManageOrders(await currentStaff()))redirect("/admin?error=forbidden");
 const col=await ideaRequests();const rows=await col.find({}).sort({createdAt:-1}).limit(100).toArray();
 const id=cleanSales(requestId,36),selected=/^[a-f0-9-]{36}$/i.test(id)?await col.findOne({_id:id}):null;
 const filters={q:cleanSales(params.q),status:cleanSales(params.status),page:cleanSales(params.page)};
 const statuses=Object.entries(labels).map(([value,label])=>({value,label}));
 if(!statuses.some(s=>s.value===filters.status))filters.status="";
 const matching=rows.filter(o=>(!filters.status||o.status===filters.status)&&searchMatch(filters.q,o.reference,o.customer.name,o.customer.email,o.title,o.description));
 const paged=pageRows(matching,filters.page);
 return <><p className="eyebrow">Sales &amp; customers</p><h1>Enquiries</h1><p>Latest 100 enquiries, including contact messages. These are not confirmed orders. No online payment has been collected.</p><div className="sales-stage-grid overview-tiles">{[{value:"",label:"All records"},...statuses].map(t=><Link key={t.value} className="cms-media-card sales-stage" aria-current={filters.status===t.value?"page":undefined} href={salesHref("ideas",filters,{status:t.value,page:""})}><strong>{rows.filter(o=>!t.value||o.status===t.value).length}</strong><span>{t.label}</span></Link>)}</div>
 {id&&!selected&&<p className="cms-warning">Requested record not found.</p>}
 {selected&&<SalesDetail title="Request details" close={salesHref("ideas",filters)}>{[selected].map(o=><article key={o._id} className="sales-request-detail"><h2>{o.title}</h2><p>{o.reference} · {labels[o.status]} · {o.createdAt.toLocaleString("en-GB",{timeZone:"Europe/London"})}</p><details open><summary>View enquiry</summary><p>{o.customer.name} · <a href={"mailto:"+o.customer.email}>{o.customer.email}</a> · {o.customer.phone}</p><p>Source: {o.source||"Direct enquiry"}</p>{o.source!=="contact"&&(o.customerId?<p><Link href={"/admin?section=quotations&source="+encodeURIComponent("idea:"+o._id)}>Create or review quotation →</Link></p>:<GuestLinkForm kind="idea" id={o._id}/>)}<h3>Idea description</h3><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{o.description}</p><form className="staff-form" action={updateIdea}><input type="hidden" name="id" value={o._id}/><label>Status<select name="status" defaultValue={o.status}>{ideaStatuses.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label><button className="action" type="submit">Save status</button></form></details></article>)}</SalesDetail>}
 <section className="cms-media-card sales-list-panel"><h2>Enquiries ({matching.length})</h2><SalesFilters section="ideas" params={filters} statuses={statuses}/><SalesTable headers={["Reference","Customer","Enquiry","Date","Status","Action"]} empty={!paged.visible.length}>{paged.visible.map(o=><tr key={o._id} className={selected?._id===o._id?"selected":""}><td>{o.reference}</td><td><strong>{o.customer.name}</strong><small>{o.customer.email}</small></td><td><strong>{o.title}</strong><small>{o.source||'Direct enquiry'}</small></td><td>{shortDate(o.createdAt)}</td><td><SalesState label={labels[o.status]} state={o.status}/></td><td><Link className="sales-open-link" href={salesHref("ideas",filters,{request:o._id})+"#sales-detail"}>View details →</Link></td></tr>)}</SalesTable><SalesPager section="ideas" params={filters} {...paged}/></section></>;
}
