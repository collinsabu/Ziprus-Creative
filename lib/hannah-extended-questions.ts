import "server-only";
import {communicationStaff,contentDrafts,channels} from "@/lib/creative-communication";
import {marketingPerformance} from "@/lib/creative-marketing-performance";
import {googleAnalyticsReport,googleAnalyticsHelp} from "@/lib/google-reporting";
import {socialPerformance} from "@/lib/creative-social-performance";
import {youtubeAnalytics} from "@/lib/creative-youtube";
import {publishedKnowledge} from "@/lib/hannah-knowledge";
import {seoReportHistory} from "@/lib/hannah-seo-reports";
import {seoInventory} from "@/lib/creative-seo";
import {proposalCollection} from "@/lib/hannah-seo-actions";
import {plans} from "@/lib/hannah-campaign-planner";
import {linkAnalytics} from "@/lib/campaign-link-stats";
import {quotations,proofs,gbp} from "@/lib/customer-projects";
import {jobs,canManageJobs} from "@/lib/creative-jobs";
import {purchases,canManageProcurement} from "@/lib/creative-procurement";
import {jobFinances,canManageFinance,ukToday} from "@/lib/creative-finance";
import type {ExtendedQuestion,ManagementSource,ManagementItem} from "@/lib/hannah-management-questions";
const root="/admin?section=communication",analytics=root+"&view=seo&kind=google-analytics",social=root+"&view=social",campaign=root+"&view=campaigns",seo=root+"&view=seo&kind=",planner=root+"&view=overview&kind=campaign-planner";
const n=(v:number|null|undefined)=>v==null?"Unavailable":v.toLocaleString("en-GB",{maximumFractionDigits:2});
const item=(title:string,detail:string,href:string):ManagementItem=>({title,detail,href});
function source(label:string,detail:string,items:ManagementItem[]=[],count?:number,status:ManagementSource["status"]="ok"):ManagementSource{return {label,detail,items,status,...(count===undefined?{}:{count})};}
const missing=(label:string,href:string,detail="Source unavailable. No figures assumed."):ManagementSource=>source(label,detail,[item("Review source",detail,href)],undefined,"unavailable");
const fmt=(v:Date|string)=>new Date(v).toLocaleString("en-GB",{timeZone:"Europe/London"});
export async function extendedManagementSources(q:ExtendedQuestion):Promise<ManagementSource[]>{
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const today=ukToday(),now=new Date();
 if(q==="business-workload"||q==="website-requests"||q.startsWith("sales-")||q.startsWith("accepted-")||q==="conversations"||q==="followups-all"||q==="social-due"||q==="campaign-held"||q==="sms-plans"){
  const period=q.endsWith("month")?30:7,m=await marketingPerformance(period),scope=m.start+" to "+m.today+" · UK dates including today.";
  const inbox=root+"&view=inbox",due=inbox+"&kind=conversations&status=due",duePosts=social+"&status=due";
  if(q==="business-workload")return [source("Current marketing & sales workload","Current recorded statuses, not all business departments.",[item("New website requests",n(m.newIdeas+m.newOrders),inbox+"&status=new"),item("Customer follow-ups due",n(m.dueReplies),due),item("Manual posts due",n(m.duePosts),duePosts),item("Awaiting quotations",n(m.awaiting),"/admin?section=quotations"),item("Held campaigns",n(m.held),campaign)])];
  if(q==="website-requests")return [source("New website requests","Records currently marked new, irrespective of creation date.",[item("Enquiries including contact requests",n(m.newIdeas),inbox),item("Shop order requests",n(m.newOrders),inbox)],m.newIdeas+m.newOrders)];
  if(q.startsWith("sales-")){const rows=q==="sales-today"?m.activity.filter(v=>v.date===today):m.activity;return [source("Website requests received",q==="sales-today"?today+" · UK calendar day; incomplete today.":scope,[item("Enquiry records",n(rows.reduce((a,v)=>a+v.enquiries,0)),inbox),item("Order requests",n(rows.reduce((a,v)=>a+v.orders,0)),inbox)],rows.reduce((a,v)=>a+v.enquiries+v.orders,0))];}
  if(q.startsWith("accepted-"))return [source("Accepted quotations",scope+" Accepted quotations are not received revenue.",[item("Accepted quotation value",gbp(m.acceptedValue),"/admin?section=quotations")],m.activity.reduce((a,v)=>a+v.accepted,0))];
  if(q==="conversations")return [source("Customer conversations","Current recorded open or waiting conversations by channel.",m.byInbox.map(v=>item(v.name,n(v.open)+" open · "+n(v.waiting)+" waiting",inbox)),m.open+m.waiting)];
  if(q==="followups-all")return [source("Follow-ups due","Recorded follow-up dates due today or earlier; showing up to five oldest.",m.nextReplies.map(v=>item(v.subject,(v.channel||"email")+" · Due "+v.followUpDate,due)),m.dueReplies)];
  if(q==="social-due")return [source("Manual posts due","Planned manual posts due today or earlier; showing up to five.",m.nextPosts.map(v=>item(v.title,v.channel+" · "+v.plannedDate,duePosts)),m.duePosts)];
  if(q==="campaign-held")return [source("Held email campaigns","Reviewed-held status. Review before authorising delivery.",[item("Campaign workspace","Review held campaigns",campaign)],m.held)];
  return [source("SMS plans","Draft or planned status only. No live SMS delivery assumed.",[item("SMS planner","Review prepared plans",campaign+"&kind=sms")],m.smsDrafts)];
 }
 if(q.startsWith("quotes-")){
  const filter=q==="quotes-draft"?{status:"draft" as const}:q==="quotes-expired"?{status:"awaiting" as const,expiresAt:{$lte:now}}:{status:"awaiting" as const,expiresAt:{$gt:now}};
  const col=await quotations(),[count,rows]=await Promise.all([col.countDocuments(filter),col.find(filter,{projection:{title:1,reference:1,totalPence:1}}).limit(10).toArray()]);
  return [source(q==="quotes-draft"?"Draft quotations":q==="quotes-expired"?"Expired awaiting quotations":"Unexpired awaiting quotations","Current recorded status; up to ten matching records.",rows.map(r=>item(r.title,r.reference+" · "+gbp(r.totalPence),"/admin?section=quotations&item="+encodeURIComponent(r._id))),count)];
 }
 if(q.startsWith("website-")){
  const r=await googleAnalyticsReport(q==="website-month"?30:7);
  if(r.status!=="connected")return [missing("Google Analytics",analytics,googleAnalyticsHelp[r.reason])];
  const scope=r.days+" days including today · "+r.timeZone+" · retrieved "+fmt(r.asOf)+" UK. Recent data may change. ",status=r.partial||r.limited?"partial":"ok";
  let rows:ManagementItem[]=[];let title="Website performance",detail=scope+"Views include repeat visits; events are not sales.";
  if(q==="website-pages"){title="Most viewed website pages";rows=(r.pages||[]).map(v=>item(v.path,n(v.views)+" views",analytics));if(r.pages===null)return [missing(title,analytics)];}
  else if(q==="website-channels"){title="Website acquisition channels";rows=(r.channels||[]).map(v=>item(v.name,n(v.sessions)+" sessions",analytics));if(r.channels===null)return [missing(title,analytics)];}
  else if(q==="website-realtime"){title="GA4 realtime active users";detail="Provider realtime report (last 30 minutes), retrieved "+fmt(r.asOf)+" UK; not a count of people on the site at this exact instant.";if(r.realtimeUsers===null)return [missing(title,analytics)];rows=[item("Active users",n(r.realtimeUsers),analytics)];}
  else if(q==="website-events"){title="Recorded conversion events";rows=[item("Enquiry events",n(r.enquiries),analytics),item("Order-request events",n(r.orderRequests),analytics)];}
  else rows=[item("Page views",n(r.pageViews),analytics),item("Sessions",n(r.sessions),analytics),item("Active users",n(r.activeUsers),analytics)];
  return [source(title,detail,rows,undefined,status)];
 }
 if(q==="seo-health"){const pages=await seoInventory(),flagged=pages.filter(p=>p.findings.length);return [source("Metadata review hints","Stored metadata checks on "+n(pages.length)+" records; not ranking guarantees. Showing up to 15.",flagged.slice(0,15).map(p=>item(p.path,p.findings.join("; "),p.edit)),flagged.length)];}
 if(q==="seo-proposals"){const c=await proposalCollection(),[draft,approved]=await Promise.all([c.countDocuments({status:"draft"}),c.countDocuments({status:"approved"})]);return [source("SEO proposal workload","Approved does not mean applied.",[item("Draft proposals",n(draft),seo+"hannah-actions"),item("Approved awaiting verification",n(approved),seo+"hannah-actions")],draft+approved)];}
 if(q==="seo-daily"||q==="seo-weekly"){
  const h=await seoReportHistory(),r=(q==="seo-weekly"?h.weekly:h.daily)[0];if(!r)return [missing("Saved SEO report",seo+"hannah-reports","No saved report in this category.")];
  return [source("Saved SEO report · "+r.day,"Historical snapshot saved "+fmt(r.createdAt)+" UK; not a live check.",[item("Google",n(r.google.clicks)+" clicks · "+n(r.google.impressions)+" impressions · "+r.google.state,seo+"hannah-reports"),item("Bing",n(r.bing.clicks)+" clicks · "+n(r.bing.impressions)+" impressions · "+r.bing.state,seo+"hannah-reports"),...r.alerts.slice(0,10).map(a=>item(a.title,a.detail,a.href))])];
 }
 if(q==="social-performance"||q==="facebook-performance"||q==="instagram-performance"){
  const data=(await socialPerformance()).filter(v=>q==="social-performance"||q===v.platform.toLowerCase()+"-performance");
  return data.map(v=>source(v.platform+" performance",v.scope+" Retrieved "+fmt(v.checkedAt)+" UK. Missing provider values are unavailable.",v.metrics.map(m=>item(m.label,n(m.value)+(m.asOf?" · "+m.asOf:""),social+"&kind=performance")),undefined,!v.connected?"unavailable":v.metrics.some(m=>m.value===null)?"partial":"ok"));
 }
 if(q==="youtube-performance"){
  const y=await youtubeAnalytics(7),href=social+"&kind=youtube-analytics";
  if(y.kind!=="ok")return [missing("YouTube analytics",href,y.kind==="forbidden"?"YouTube analytics requires owner access.":"YouTube reporting is unavailable.")];
  const v=y.summary.rows[0]?.values;return [source("YouTube analytics",y.from+" to "+y.to+" · Pacific dates · retrieved "+fmt(y.checkedAt)+" UK.",[item("Views",n(v?.views),href),item("Watch time (minutes)",n(v?.estimatedMinutesWatched),href),item("Subscribers gained",n(v?.subscribersGained),href)],undefined,y.summary.ok&&v?"ok":"unavailable")];
 }
 if(q.startsWith("social-")){
  const statuses=q==="social-drafts"?["draft"] as const:q==="social-scheduled"?["scheduled"] as const:q==="social-published"?["published-api","published-manually"] as const:["publishing","publication-uncertain"] as const;
  const c=await contentDrafts(),filter={status:{$in:[...statuses]}},[count,rows]=await Promise.all([c.countDocuments(filter),c.aggregate<{_id:{channel:string;status:string};count:number}>([{$match:filter},{$group:{_id:{channel:"$channel",status:"$status"},count:{$sum:1}}}]).toArray()]);
  return [source("Social publishing records","All current records with selected statuses. Manual records are not provider-verified; review uncertain attempts before retrying.",rows.map(v=>item((channels.find(c=>c.id===v._id.channel)?.name||v._id.channel)+" · "+v._id.status,n(v.count),social)),count)];
 }
 if(q==="campaign-plans"||q==="campaign-approved"){const c=await plans(),filter={status:q==="campaign-plans"?"draft" as const:"approved" as const},[count,rows]=await Promise.all([c.countDocuments(filter),c.find(filter).sort({updatedAt:-1}).limit(10).toArray()]);return [source("Campaign plans","Approval does not schedule or send content. Showing up to ten plans.",rows.map(v=>item(v.name,v.start+" · "+v.items.length+" planned items",planner+"&item="+v._id+"#campaign-plan")),count)];}
 if(q==="campaign-links"){const l=await linkAnalytics(7);return [source("Tracked campaign links",l.from+" to "+l.today+" · UK. Estimated redirects, not unique people; consent-based attributed requests are not sales.",[item("Estimated clicks",n(l.clicks),seo+"links"),item("Attributed enquiries",n(l.enquiries),seo+"links"),item("Attributed order requests",n(l.orders),seo+"links"),...l.bySource.slice(0,10).map(v=>item(v.source,n(v.clicks)+" estimated clicks",seo+"links"))])];}
 if(q.startsWith("catalogue-")){
  const k=await publishedKnowledge(),kind=q==="catalogue-products"?"product":q==="catalogue-packages"?"package":q==="catalogue-services"?"service":q==="catalogue-solutions"?"solution":null,rows=k.records.filter(v=>!kind||v.kind===kind);
  return [source("Published catalogue","Showing up to 20 matching records; see Business Knowledge for full details. "+(k.truncated?"Product records capped; count is limited. ":"")+"Published listings do not confirm stock or delivery.",rows.slice(0,20).map(v=>item(v.name,v.kind+" · "+v.pricing,v.path)),rows.length,k.truncated?"partial":"ok")];
 }
 if(q.startsWith("jobs-")){
  if(!canManageJobs(staff))return [missing("Jobs","/admin?section=jobs","Management access required.")];
  const c=await jobs(),filter=q==="jobs-completed"?{status:"completed" as const}:q==="jobs-ready"?{status:"ready" as const}:q==="jobs-overdue"?{status:{$nin:["completed" as const,"cancelled" as const]},dueDate:{$gte:"2000-01-01",$lt:today}}:{status:{$nin:["completed" as const,"cancelled" as const]}};
  const [count,rows]=await Promise.all([c.countDocuments(filter),c.find(filter,{projection:{title:1,reference:1,status:1,dueDate:1}}).sort({dueDate:1}).limit(10).toArray()]);
  return [source("Job records","Current matching status; up to ten records. Overdue means due before today's UK date.",rows.map(v=>item(v.title,v.reference+" · "+v.status+" · "+(v.dueDate||"No due date"),"/admin?section=jobs")),count)];
 }
 if(q==="artwork-awaiting"){return [source("Artwork awaiting approval","Recorded proof status.",[item("Artwork proofs","Review approvals","/admin?section=designs")],await (await proofs()).countDocuments({status:"awaiting"}))];}
 if(q.startsWith("suppliers-")){
  if(!canManageProcurement(staff))return [missing("Procurement","/admin?section=procurement","Management access required.")];
  const c=await purchases(),filter={status:{$nin:["received" as const,"cancelled" as const]},...(q==="suppliers-overdue"?{dueDate:{$gte:"2000-01-01",$lt:today}}:{})};
  const [count,rows]=await Promise.all([c.countDocuments(filter),c.find(filter,{projection:{reference:1,description:1,status:1,dueDate:1}}).limit(10).toArray()]);
  return [source("Supplier records","Open excludes received and cancelled. Showing up to ten.",rows.map(v=>item(v.description,v.reference+" · "+v.status+" · "+(v.dueDate||"No due date"),"/admin?section=procurement")),count)];
 }
 if(q.startsWith("finance-")){
  if(!canManageFinance(staff))return [missing("Finance","/admin?section=finance","Finance access required.")];
  const c=await jobFinances(),rows=await c.aggregate<{billed:number;paid:number;outstanding:number;overdue:number}>([{$project:{totalPence:1,dueDate:1,paid:{$sum:{$map:{input:{$filter:{input:{$ifNull:["$entries",[]]},as:"e",cond:{$and:[{$eq:["$$e.kind","payment"]},{$eq:[{$ifNull:["$$e.voidedAt",null]},null]}]}}},as:"e",in:"$$e.amountPence"}}}}},{$group:{_id:null,billed:{$sum:"$totalPence"},paid:{$sum:"$paid"},outstanding:{$sum:{$subtract:["$totalPence","$paid"]}},overdue:{$sum:{$cond:[{$and:[{$ne:["$dueDate",""]},{$lt:["$dueDate",today]},{$gt:["$totalPence","$paid"]}]},1,0]}}}}]).toArray(),r=rows[0],key=q==="finance-billing"?"billed":q==="finance-receipts"?"paid":q==="finance-outstanding"?"outstanding":"overdue",title=q==="finance-billing"?"Internal billing":q==="finance-receipts"?"Recorded receipts":q==="finance-outstanding"?"Outstanding balances":"Overdue billing records",value=r?.[key]??0;
  return [source(title,"All internal billing records; not formal invoices or profit.",[item(title,key==="overdue"?n(value):gbp(value),"/admin?section=finance")],key==="overdue"?value:undefined)];
 }
 return [missing("Question source","/admin?section=assistant","This source is not available.")];
}
