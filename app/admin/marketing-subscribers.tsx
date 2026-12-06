import Link from "next/link";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import type {Filter} from "mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {subscribers,type Subscriber} from "@/lib/blog-settings";
import {marketingContacts} from "@/lib/marketing-contacts";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
import {missingSubscriberContacts,syncExistingSubscribers} from "@/lib/marketing-subscriber-sync";
import {audienceLabel} from "@/lib/marketing-contact-types";
import {cleanSales,literalSearch,databasePage,SalesTable,shortDate} from "./sales-ui";
import {campaignTestEnabled,internalTestRecipients} from "@/lib/marketing-test-delivery";
import {unsubscribeTests} from "@/lib/marketing-unsubscribe-test";
import {MarketingUnsubscribeTestPanel} from "./marketing-unsubscribe-test-panel";
const root="/admin?section=communication&view=campaigns&kind=subscribers";
async function updateSubscriber(f:FormData){
 "use server";
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 let ok=false,synced=false;
 try{
  if(f.get("confirmed")==="on"&&await throttle("newsletter-register:"+staff._id)){
   const mode=f.get("mode");
   if(mode==="sync"){await syncExistingSubscribers();ok=true;synced=true;}
   else if(mode==="withdraw"){
    const email=String(f.get("email")||"").trim().toLowerCase();
    if(email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
     const r=await (await subscribers()).updateOne({_id:email,status:{$in:["pending","confirmed"]}},{$set:{status:"unsubscribed",withdrawnAt:new Date(),withdrawalSource:"staff"},$unset:{verificationHash:"",verificationExpiresAt:""}});ok=r.modifiedCount===1;
    }
   }
  }
 }catch{console.error("Subscriber register update failed");}
 revalidatePath("/admin");redirect(root+"&"+(ok?(synced?"notice=newsletter-contacts-synced":"notice=newsletter-saved"):"error=newsletter"));
}
export async function MarketingSubscribers({params}:{params:{q?:string;status?:string;page?:string}}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 try{
 const sub=await subscribers(),q=cleanSales(params.q),status=["eligible","pending","unsubscribed","suppressed","confirmed"].includes(params.status||"")?params.status||"":"";
 const filter:Filter<Subscriber>={...(q?{_id:literalSearch(q)}:{}),...(status==="eligible"?eligibleNewsletterFilter():status==="suppressed"?{suppressedAt:{$exists:true}}:status?{status:status as Subscriber["status"]}:{})};
 const [total,all,eligible,pending,withdrawn,suppressed,missing]=await Promise.all([sub.countDocuments(filter),sub.countDocuments({}),sub.countDocuments(eligibleNewsletterFilter()),sub.countDocuments({status:"pending"}),sub.countDocuments({status:"unsubscribed"}),sub.countDocuments({suppressedAt:{$exists:true}}),missingSubscriberContacts()]);
 const pg=databasePage(total,params.page),rows=await sub.find(filter,{projection:{verificationHash:0,withdrawalHash:0,unsubscribeId:0}}).sort({requestedAt:-1,_id:1}).skip(pg.skip).limit(pg.limit).toArray(),ids=rows.map(r=>r._id);
 const [eligibleRows,contacts]=await Promise.all([sub.find({...eligibleNewsletterFilter(),_id:{$in:ids}},{projection:{_id:1}}).toArray(),(await marketingContacts()).find({_id:{$in:ids}},{projection:{_id:1,group:1}}).toArray()]);
 const allowed=new Set(eligibleRows.map(r=>r._id)),groups=new Map(contacts.map(c=>[c._id,c.group]));
 const [testRows,testEligible,testAttempts]=await Promise.all([sub.find({_id:{$in:[...internalTestRecipients]}},{projection:{_id:1,status:1,suppressedAt:1}}).toArray(),sub.find({...eligibleNewsletterFilter(),_id:{$in:[...internalTestRecipients]}},{projection:{_id:1}}).toArray(),(await unsubscribeTests()).find({},{projection:{recipient:1,state:1,createdAt:1,providerId:1}}).sort({createdAt:-1}).limit(10).toArray()]);
 const testRecipients=internalTestRecipients.map(email=>{const r=testRows.find(x=>x._id===email);return {email,eligible:testEligible.some(x=>x._id===email),status:r?.suppressedAt?"Suppressed":r?.status||"Not subscribed"};});
 const href=(page:number)=>root+"&page="+page+(q?"&q="+encodeURIComponent(q):"")+(status?"&status="+status:"");
 return <><div className="catalogue-page-heading"><div><h2>Newsletter subscribers</h2><p>Manage the authoritative subscription register and consent records.</p></div><Link href="/admin?section=communication&view=campaigns&kind=contacts">Contacts &amp; groups →</Link></div><div className="sales-stage-grid overview-tiles">{[["Total records",all],["Confirmed eligible",eligible],["Pending",pending],["Unsubscribed",withdrawn],["Suppressed",suppressed]].map(([label,n])=><article className="cms-media-card sales-stage" key={label}><strong>{n}</strong><span>{label}</span></article>)}</div>
 <MarketingUnsubscribeTestPanel enabled={campaignTestEnabled()} recipients={testRecipients} attempts={testAttempts.map(r=>({recipient:r.recipient,state:r.state,at:r.createdAt.toISOString(),providerId:r.providerId}))}/>
 {missing.length>0&&<section className="cms-media-card"><h3>Synchronise existing subscribers</h3><p>{missing.length>100?"More than 100":missing.length} confirmed eligible subscriber(s) are not yet in the contact directory. Synchronise up to 100 at a time. Existing groups are preserved; removed, suppressed and withdrawn records are excluded.</p><form action={updateSubscriber} className="staff-form"><input type="hidden" name="mode" value="sync"/><label><span><input type="checkbox" name="confirmed" required/> Add missing eligible subscribers to General contacts.</span></label><button className="action">Synchronise subscribers</button></form></section>}
 <section className="cms-media-card sales-list-panel"><h3>Subscription register ({total})</h3><form action="/admin" method="get" className="sales-filter-form"><input type="hidden" name="section" value="communication"/><input type="hidden" name="view" value="campaigns"/><input type="hidden" name="kind" value="subscribers"/><label>Search email<input name="q" type="search" defaultValue={q} maxLength={120}/></label><label>Status<select name="status" defaultValue={status}><option value="">All</option><option value="eligible">Eligible</option><option value="confirmed">Confirmed</option><option value="pending">Pending</option><option value="unsubscribed">Unsubscribed</option><option value="suppressed">Suppressed</option></select></label><button className="action secondary">Filter</button><Link href={root}>Reset</Link></form><SalesTable headers={["Email","Group","Requested","Consent / withdrawal","Delivery eligibility","Action"]} empty={!rows.length}>{rows.map(r=><tr key={r._id}><td><strong>{r._id}</strong><small>{r.consentVersion}</small></td><td>{groups.has(r._id)?audienceLabel(groups.get(r._id)):r.directoryExcludedAt?"Removed from directory":"Not in directory"}</td><td>{shortDate(r.requestedAt)}</td><td><strong>{r.status}</strong>{r.confirmedAt&&<small>{r.consentMethod==="event-opt-in"?"Event opt-in":"Confirmed"} {shortDate(r.confirmedAt)}</small>}{r.consentMethod==="event-opt-in"&&<small>{r.consentSource} · recorded {r.consentRecordedAt?shortDate(r.consentRecordedAt):"—"}</small>}{r.withdrawnAt&&<small>Withdrawn {shortDate(r.withdrawnAt)}</small>}</td><td>{r.suppressedAt?"Suppressed · "+(r.suppressionReason||"recorded"):allowed.has(r._id)?"Confirmed · eligible":"Not eligible"}</td><td>{r.status!=="unsubscribed"&&<details><summary>Record withdrawal</summary><form action={updateSubscriber} className="staff-form"><input type="hidden" name="mode" value="withdraw"/><input type="hidden" name="email" value={r._id}/><label><span><input type="checkbox" name="confirmed" required/> Confirm opt-out request.</span></label><button className="action secondary">Record withdrawal</button></form></details>}</td></tr>)}</SalesTable><div className="catalogue-pagination"><span>{total} records · Page {pg.page} of {pg.count}</span><div>{pg.page>1&&<Link href={href(pg.page-1)}>← Previous</Link>}{pg.page<pg.count&&<Link href={href(pg.page+1)}>Next →</Link>}</div></div><p className="overview-note">Confirmed consent is required for marketing. Group membership never grants permission. Status totals may overlap with suppression.</p></section></>;
 }catch{return <p role="alert">Subscription records unavailable. No counts estimated.</p>;}
}
