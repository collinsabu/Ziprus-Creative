import "server-only";
import {randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {searchConsoleReport,googleAnalyticsReport} from "@/lib/google-reporting";
import {bingConfigured,bingStatus,refreshBing} from "@/lib/creative-bing";
import {seoInventory} from "@/lib/creative-seo";
import {indexNowAutomationStatus} from "@/lib/creative-indexnow-automation";
import {proposalCollection} from "@/lib/hannah-seo-actions";
import {commercialOrigin} from "@/lib/commercial-search-config";
const root="/admin?section=communication&view=seo&kind=";
type Alert={severity:"attention"|"review";title:string;detail:string;href:string};
type Metric={state:"available"|"partial"|"unavailable";clicks:number|null;impressions:number|null;start:string|null;end:string|null;latest:string|null;note:string};
type Report={_id:string;day:string;createdAt:Date;source:"manual"|"cron";weekly:boolean;google:Metric;bing:Metric;analytics:{sessions:number|null;enquiries:number|null;orders:number|null;note:string};health:{pages:number;flagged:number}|null;indexnow:{tracked:number;queued:number;lastRun:Date|null;failed:number;retry:number;received:number}|null;proposals:{draft:number;approved:number}|null;alerts:Alert[];opportunities:{path:string;provider:string;detail:string}[]};
type Control={_id:string;leaseUntil:Date;lease?:string;lastCronAt?:Date;lastCronStatus?:string};
const reports=async()=>(await getDatabase()).collection<Report>("creative_hannah_seo_daily");
const control=async()=>(await getDatabase()).collection<Control>("creative_hannah_seo_schedule");
const ukDay=(d:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const missing=(note:string):Metric=>({state:"unavailable",clicks:null,impressions:null,start:null,end:null,latest:null,note});
const number=(n:number|null|undefined)=>n==null?"Unavailable":n.toLocaleString("en-GB");
async function attempt<T>(fn:()=>Promise<T>):Promise<T|null>{try{return await fn();}catch{return null;}}
export async function seoReportHistory(){
 if(!await communicationStaff())throw Error("Forbidden");
 const [daily,weekly,schedule]=await Promise.all([(await reports()).find({}).sort({day:-1}).limit(30).toArray(),(await reports()).find({weekly:true}).sort({day:-1}).limit(12).toArray(),(await control()).findOne({_id:"daily"},{projection:{lease:0}})]);
 return {daily,weekly,schedule};
}
export async function runSeoManagementReport(cronAuth?:string){
 const scheduled=!!cronAuth&&validSchedulerAuth(cronAuth);
 if(process.env.VERCEL_ENV!=="production"||(!scheduled&&!await communicationStaff())||cronAuth&&!scheduled)throw Error("Forbidden");
 const now=new Date(),day=ukDay(now),c=await control(),r=await reports(),lease=randomUUID();
 await c.updateOne({_id:"daily"},{$setOnInsert:{leaseUntil:new Date(0)}},{upsert:true});
 const lock=await c.findOneAndUpdate({_id:"daily",leaseUntil:{$lte:now}},{$set:{lease,leaseUntil:new Date(now.getTime()+180000)}},{returnDocument:"after"});
 if(!lock)return {status:"busy"};
 let status="unavailable";
 try{
  const existing=await r.findOne({_id:day});
  // Cron is idempotent per UK day; a manual refresh is allowed at most every 15 minutes.
  if(existing&&(scheduled||now.getTime()-existing.createdAt.getTime()<900000)){status="already-generated";return {status};}
  const [g,b,a,inventory,index,proposals]=await Promise.all([
   attempt(()=>searchConsoleReport(7,cronAuth)),
   attempt(async()=>{if(!bingConfigured())return null;const refreshed=await refreshBing(cronAuth).catch(()=>null);return {record:await bingStatus(cronAuth),refreshed:refreshed?.ok===true};}),
   attempt(()=>googleAnalyticsReport(7,cronAuth)),
   attempt(()=>seoInventory()),attempt(()=>indexNowAutomationStatus()),
   attempt(async()=>{const p=await proposalCollection();const [draft,approved]=await Promise.all([p.countDocuments({status:"draft"}),p.countDocuments({status:"approved"})]);return {draft,approved};})
  ]);
  const alerts:Alert[]=[],opportunities:Report["opportunities"]=[];
  const add=(severity:Alert["severity"],title:string,detail:string,href:string)=>alerts.push({severity,title,detail,href});
  const google=g?.status==="connected"?g:null;
  const gm:Metric=google?{state:google.partial||!google.totals?"partial":"available",clicks:google.totals?.clicks??null,impressions:google.totals?.impressions??null,start:google.start,end:google.end,latest:google.latestDataDate,note:"Requested seven days; final Google web search, Pacific dates. Recent dates may not yet be final."}:missing("Search Console report unavailable.");
  const br=b?.record,bt=br?.report?.traffic,be=bt?.[0]?.date||null,bs=be?new Date(Date.parse(be+"T00:00:00Z")-6*86400000).toISOString().slice(0,10):null,bt7=bt?.filter(v=>!!bs&&v.date>=bs)||[];
  const bm:Metric=br?.reportAt&&br.report?{state:!b?.refreshed||br.status!=="verified"||!bt7.length||Object.values(br.report).some(v=>v===null)?"partial":"available",clicks:bt7.length?bt7.reduce((n,v)=>n+v.clicks,0):null,impressions:bt7.length?bt7.reduce((n,v)=>n+v.impressions,0):null,start:bs,end:be,latest:be,note:(b?.refreshed?"Refreshed":"Historical report; refresh failed")+" · retrieved "+br.reportAt.toISOString()+". Seven days ending on latest returned traffic date; "+bt7.length+" rows. Scope differs from Google."}:missing("Bing report unavailable.");
  const ga=a?.status==="connected"?a:null;
  const analytics={sessions:ga?.sessions??null,enquiries:ga?.enquiries??null,orders:ga?.orderRequests??null,note:ga?"Seven days including today · "+ga.timeZone+". "+(ga.partial||ga.limited?"Partial or limited data. ":"")+"Events are not unique leads, sales or organic-search attribution.":"GA4 unavailable."};
  if(!google||gm.state==="partial")add(google?"review":"attention","Google report coverage",google?"Some reporting rows or totals are missing; review the source before acting.":"Unable to retrieve Search Console data.",root+"search-console");
  if(bm.state!=="available")add(b?.refreshed?"review":"attention","Bing report coverage",bm.note,root+"bing");
  if(!ga||ga.partial||ga.limited)add(ga?"review":"attention","Analytics coverage",analytics.note,root+"google-analytics");
  const flagged=inventory?.filter(p=>p.findings.length)||[],health=inventory?{pages:inventory.length,flagged:flagged.length}:null;
  if(!health)add("attention","Metadata inventory unavailable","Could not read the stored page inventory.",root+"health");
  else if(flagged.length)add("review","Review website metadata",flagged.length+" stored published records have review hints; use the existing action centre.",root+"hannah-actions");
  const paths=new Set(inventory?.map(p=>p.path)||[]);
  const canonical=(value:string)=>{try{const u=new URL(value),p=u.pathname.replace(/\/$/,"")||"/";return u.origin===commercialOrigin&&!u.search&&!u.hash&&!u.username&&!u.password&&paths.has(p)?p:null;}catch{return null;}};
  const capture=(rows:{name:string;clicks:number;impressions:number;date?:string}[]|null|undefined,provider:string,period:string)=>{
   for(const v of (rows||[]).filter(v=>v.impressions>=30&&v.clicks/v.impressions<.03).sort((x,y)=>y.impressions-x.impressions).slice(0,20)){
    const p=canonical(v.name);if(p&&opportunities.filter(o=>o.provider===provider).length<8)opportunities.push({path:p,provider,detail:number(v.impressions)+" impressions · "+number(v.clicks)+" clicks · "+(100*v.clicks/v.impressions).toFixed(2)+"% CTR · "+(v.date||period)});
   }
  };
  capture(google?.pages,"Google",google?google.start+" to "+google.end:"");
  if(b?.refreshed&&br?.status==="verified")capture(br.report?.pages,"Bing","Provider row period");
  if(opportunities.length)add("review","Search snippet opportunities",opportunities.length+" returned page signals meet the review heuristic (30+ impressions and CTR below 3%); check relevance and metadata before making changes.",root+"hannah-actions");
  const recent=index?.history.filter(h=>now.getTime()-h.at.getTime()<7*86400000)||[];
  const ix=index?.baselineAt?{tracked:index.pages.length,queued:index.queue.length,lastRun:index.lastRun||null,failed:recent.filter(h=>h.result==="failed").length,retry:recent.filter(h=>h.result==="retry").length,received:recent.filter(h=>h.result==="received").length}:null;
  if(!ix)add("attention","IndexNow baseline unavailable","Check the automation settings.", "/admin?section=communication&view=connections#connection-bing");
  else{
   if(!ix.lastRun||now.getTime()-ix.lastRun.getTime()>90*60000)add("attention","IndexNow check is overdue","No recent manual or scheduled check recorded; inspect scheduler.","/admin?section=communication&view=connections#connection-bing");
   if(ix.failed||ix.retry)add("attention","IndexNow submission issues",ix.failed+" failure events and "+ix.retry+" retry events in retained seven-day history; review affected URLs.","/admin?section=communication&view=connections#connection-bing");
   if(ix.queued)add("review","IndexNow queue",ix.queued+" pending jobs. A queue is not proof of an indexing error.","/admin?section=communication&view=connections#connection-bing");
  }
  if(proposals&&(proposals.draft||proposals.approved))add("review","SEO proposals awaiting work",proposals.draft+" drafts and "+proposals.approved+" approved proposals awaiting verification.",root+"hannah-actions");
  if(opportunities.length)add("review","Content planning","Review matching published offerings and existing articles before drafting a guide or landing page. No keyword demand or ranking guarantee inferred.",root+"content");
  const weekly=new Date(day+"T12:00:00Z").getUTCDay()===1;
  const doc:Report={_id:day,day,createdAt:new Date(),source:scheduled?"cron":"manual",weekly,google:gm,bing:bm,analytics,health,indexnow:ix,proposals,alerts:alerts.sort((x,y)=>Number(y.severity==="attention")-Number(x.severity==="attention")).slice(0,20),opportunities};
  // Fence the write against an expired/replaced lease.
  if(!await c.findOne({_id:"daily",lease,leaseUntil:{$gt:new Date()}}))throw Error("lease-lost");
  await r.replaceOne({_id:day},doc,{upsert:true});
  status=gm.state==="available"&&bm.state==="available"&&!!ga&&!ga.partial&&!ga.limited&&!!health&&!!ix&&!!proposals?"generated":"partial";
  return {status};
 }finally{
  await c.updateOne({_id:"daily",lease},{$set:{leaseUntil:new Date(0),...(scheduled?{lastCronAt:new Date(),lastCronStatus:status}:{})},$unset:{lease:""}}).catch(()=>{});
 }
}
