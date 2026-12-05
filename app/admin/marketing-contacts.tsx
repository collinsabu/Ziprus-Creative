import Link from "next/link";
import {redirect} from "next/navigation";
import {communicationStaff} from "@/lib/creative-communication";
import {marketingContacts,eligibleAudienceCount,type MarketingContact} from "@/lib/marketing-contacts";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
import {marketingGroups,parseMarketingGroup,audienceLabel} from "@/lib/marketing-contact-types";
import {MarketingContactImport,EditMarketingContact} from "./marketing-contact-import";
import {cleanSales,literalSearch,databasePage,SalesTable} from "./sales-ui";
import type {Filter} from "mongodb";
const root="/admin?section=communication&view=campaigns&kind=contacts";
export async function MarketingContacts({params}:{params:{q?:string;category?:string;page?:string}}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const col=await marketingContacts(),sub=await subscribers(),q=cleanSales(params.q),group=parseMarketingGroup(params.category);
 const filter:Filter<MarketingContact>={...(group?{group}:{}),...(q?{$or:[{_id:literalSearch(q)},{name:literalSearch(q)},{organisation:literalSearch(q)}]}:{})};
 const [total,all,groups]=await Promise.all([col.countDocuments(filter),col.countDocuments({}),Promise.all(marketingGroups.map(async g=>({g,total:await col.countDocuments({group:g.id}),eligible:await eligibleAudienceCount(g.id)})))]);
 const pg=databasePage(total,params.page),rows=await col.find(filter).sort({updatedAt:-1,_id:1}).skip(pg.skip).limit(pg.limit).toArray(),ids=rows.map(r=>r._id);
 const [eligibleRows,subscriptions]=await Promise.all([sub.find({...eligibleNewsletterFilter(),_id:{$in:ids}},{projection:{_id:1}}).toArray(),sub.find({_id:{$in:ids}},{projection:{_id:1,status:1}}).toArray()]);
 const eligible=new Set(eligibleRows.map(r=>r._id)),statuses=new Map(subscriptions.map(r=>[r._id,r.status]));
 const href=(page:number)=>root+"&page="+page+(q?"&q="+encodeURIComponent(q):"")+(group?"&category="+group:"");
 return <><div className="catalogue-page-heading"><div><h2>Marketing contacts &amp; groups</h2><p>{all} directory records. The confirmed subscriber register remains the authority for delivery eligibility.</p></div><Link href="/admin?section=newsletter">Subscription register →</Link></div><div className="assistant-summary-grid">{groups.map(({g,total,eligible})=><article className="assistant-summary-card" key={g.id}><h3>{g.label}</h3><p>{total} contacts · {eligible} eligible subscribers</p><Link href={root+"&category="+g.id}>View group →</Link></article>)}</div><MarketingContactImport/><section className="cms-media-card"><h2>Contact directory ({total})</h2><form method="get" action="/admin" className="staff-form"><input type="hidden" name="section" value="communication"/><input type="hidden" name="view" value="campaigns"/><input type="hidden" name="kind" value="contacts"/><label>Search<input name="q" defaultValue={q} maxLength={120}/></label><label>Group<select name="category" defaultValue={group||""}><option value="">All groups</option>{marketingGroups.map(g=><option value={g.id} key={g.id}>{g.label}</option>)}</select></label><button className="action secondary">Filter</button><Link href={root}>Reset</Link></form><SalesTable headers={["Contact","Group","Source","Marketing status","Actions"]} empty={!rows.length}>{rows.map(r=><tr key={r._id}><td><strong>{r.name||r.organisation||r._id}</strong><small>{r._id}</small><small>{r.organisation}</small></td><td>{audienceLabel(r.group)}</td><td>{r.source}</td><td>{eligible.has(r._id)?"Confirmed · eligible":statuses.get(r._id)==="unsubscribed"?"Unsubscribed":statuses.get(r._id)==="pending"?"Confirmation pending":"Not eligible"}</td><td><EditMarketingContact contact={{email:r._id,name:r.name,organisation:r.organisation,group:r.group,source:r.source}}/></td></tr>)}</SalesTable><p>Page {pg.page} of {pg.count} · {pg.page>1&&<Link href={href(pg.page-1)}>Previous</Link>} {pg.page<pg.count&&<Link href={href(pg.page+1)}>Next</Link>}</p><p className="overview-note">Group membership is an internal classification, not consent. Unsubscribed and suppressed addresses remain ineligible regardless of group.</p></section></>;
}
