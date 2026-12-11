import "server-only";
import {communicationStaff} from "@/lib/creative-communication";
import {searchConsoleReport,googleAnalyticsReport,googleAnalyticsHelp} from "@/lib/google-reporting";
import {bingStatus,bingConfigured} from "@/lib/creative-bing";
import {indexNowAutomationStatus} from "@/lib/creative-indexnow-automation";
import {publishedKnowledge} from "@/lib/hannah-knowledge";
import {commercialOrigin} from "@/lib/commercial-search-config";
import type {ManagementSource,ManagementItem,SeoQuestion} from "@/lib/hannah-management-questions";
const root="/admin?section=communication&view=seo&kind=";
const connections="/admin?section=communication&view=connections#connection-bing";
const n=(v:number|null|undefined)=>v==null?"Not available":v.toLocaleString("en-GB");
const pct=(c:number,i:number)=>i>0?(100*c/i).toFixed(2)+"%":"Not available";
const unavailable=(label:string,href:string,detail="Source unavailable. No figures assumed."):ManagementSource=>({label,status:"unavailable",detail,items:[{title:"Review source",detail:"Verify access and report availability.",href}]});
async function safe(label:string,href:string,fn:()=>Promise<ManagementSource>){try{return await fn();}catch{return unavailable(label,href);}}
function publicPath(value:string){try{const u=new URL(value,commercialOrigin);return u.origin===commercialOrigin&&!u.search&&!u.hash&&!u.username&&!u.password&&/^\/(?:shop|business-solutions|blog|solutions)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,3}\/?$/.test(u.pathname)?u.pathname.replace(/\/$/,""):null;}catch{return null;}}
const fmt=(s:Date|string)=>new Date(s).toLocaleString("en-GB",{timeZone:"Europe/London"});
type SearchMetric={name:string;clicks:number;impressions:number;position:number|null};
function opportunity(rows:SearchMetric[]|null,kind:"query"|"page",href:string,names?:Map<string,string>):ManagementItem[]{
 if(!rows)return [];
 return rows.filter(r=>r.impressions>=30&&r.clicks/r.impressions<0.03&&(kind==="query"||!!publicPath(r.name)))
 .sort((a,b)=>b.impressions-a.impressions).slice(0,8).map(r=>{
 const path=kind==="page"?publicPath(r.name):null;
 const title=kind==="page"?(path&&names?.get(path)||path||r.name):r.name;
 return {title,detail:n(r.impressions)+" impressions · "+n(r.clicks)+" clicks · CTR "+pct(r.clicks,r.impressions)+(r.position==null?"":" · average impression position "+r.position.toFixed(1))+". Review "+(kind==="query"?"search intent and relevant published offerings before drafting content.":"title, description and page relevance; this is a review signal, not proof of poor performance."),href};});
}
async function googleSource(question:SeoQuestion){return safe("Google Search Console",root+"search-console",async()=>{
 const r=await searchConsoleReport(28);if(r.status!=="connected")return unavailable("Google Search Console",root+"search-console",googleAnalyticsHelp[r.reason]);
 const total=r.totals,base="Requested "+r.start+" to "+r.end+" (Pacific dates; finalised Google web search). Retrieved "+fmt(r.asOf)+" UK. "+(r.latestDataDate?"Latest dated row: "+r.latestDataDate+". ":"No dated rows returned. ");
 const detail=base+(total?n(total.clicks)+" clicks · "+n(total.impressions)+" impressions · CTR "+pct(total.clicks,total.impressions)+".":"No summary row returned; this does not establish zero traffic.")+(r.partial?" Some report sections unavailable.":"");
 const items:ManagementItem[]=[];
 if(question==="seo-keywords"||question==="seo-priorities"){
  items.push(...opportunity(r.queries,"query",root+"search-console"));
  if(!items.length)items.push({title:"Keyword evidence",detail:r.queries===null?"Query report unavailable.":r.queries.length?"No returned query meets the review threshold of 30 impressions and CTR below 3%.":"No query rows returned yet; do not infer demand.",href:root+"search-console"});
 }
 if(question==="seo-pages"||question==="seo-priorities"){
  const k=await publishedKnowledge().catch(()=>null),names=new Map(k?.records.map(v=>[v.path,v.name])||[]);
  const p=opportunity(r.pages,"page",root+"search-console",names);
  items.push(...p);
  if(!p.length)items.push({title:"Page review",detail:r.pages===null?"Page report unavailable.":r.pages.length?"No eligible returned public page meets the review threshold.":"No page rows returned yet.",href:root+"search-console"});
 }
 if(!items.length&&r.pages?.length)items.push(...r.pages.filter(v=>!!publicPath(v.name)).slice(0,5).map(v=>({title:publicPath(v.name)!,detail:n(v.clicks)+" clicks · "+n(v.impressions)+" impressions",href:root+"search-console"})));
 if(!items.length)items.push({title:"Open search dashboard",detail:"Review returned reports before making decisions.",href:root+"search-console"});
 return {label:"Google Search Console",status:r.partial||!total?"partial":"ok",detail:detail+" Top rows only; review thresholds are planning heuristics, not benchmarks.",items};
 });}
export async function bingSeoAggregate(){
 if(!await communicationStaff()||!bingConfigured())return null;
 const s=await bingStatus(),r=s?.report;if(!r||!s.reportAt)return null;
 const end=r.traffic?.[0]?.date,start=end?new Date(Date.parse(end+"T00:00:00Z")-27*86400000).toISOString().slice(0,10):null;
 const rows=r.traffic?.filter(v=>!!start&&v.date>=start)||[],clicks=rows.length?rows.reduce((n,v)=>n+v.clicks,0):null,impressions=rows.length?rows.reduce((n,v)=>n+v.impressions,0):null;
 return {status:s.status,reportAt:s.reportAt.toISOString(),start,end:end||null,returnedRows:rows.length,clicks,impressions,indexed:r.crawl?.[0]?.indexed??null,crawlDate:r.crawl?.[0]?.date??null,stale:Date.now()-s.reportAt.getTime()>48*3600000,partial:Object.values(r).some(v=>v===null),scope:"Stored Bing report; 28 calendar days ending at latest returned traffic date. Not directly comparable to Google web search. No raw search terms or URLs included."};
}
async function bingSource(question:SeoQuestion){return safe("Bing Webmaster Tools",root+"bing",async()=>{
 if(!bingConfigured())return unavailable("Bing Webmaster Tools",root+"bing","API configuration missing.");
 const s=await bingStatus(),a=await bingSeoAggregate(),r=s?.report;
 if(!a||!r)return unavailable("Bing Webmaster Tools",root+"bing","No retrieved report. Check access and refresh reports in the Bing dashboard.");
 const detail="Stored report retrieved "+fmt(a.reportAt)+" UK. "+(a.stale?"Report older than 48 hours; refresh before acting. ":"")+(s?.status!=="verified"?"Latest access check failed; historical data only. ":"")+(a.start&&a.end?a.start+" to "+a.end+" · "+a.returnedRows+" returned traffic rows. ":"No dated traffic rows. ")+n(a.clicks)+" clicks · "+n(a.impressions)+" impressions. "+(a.indexed==null?"Index count unavailable.":n(a.indexed)+" pages in index at "+a.crawlDate+".")+" Different search scope and dates from Google; do not combine or infer market share.";
 const items:ManagementItem[]=[];
 if(question==="seo-keywords"||question==="seo-priorities"){
 const rows=r.queries?.filter(v=>v.impressions>=30&&v.clicks/v.impressions<.03).slice().sort((x,y)=>y.impressions-x.impressions).slice(0,8);
 items.push(...(rows||[]).map(v=>({title:v.name,detail:"Reported date "+v.date+" · "+n(v.impressions)+" impressions · "+n(v.clicks)+" clicks · CTR "+pct(v.clicks,v.impressions)+". Review relevance to our offerings; provider-defined row period.",href:root+"bing"})));
 if(!rows?.length)items.push({title:"Keyword evidence",detail:r.queries===null?"Query report unavailable.":r.queries.length?"No returned row meets the review threshold.":"No query rows returned yet.",href:root+"bing"});
 }
 if(question==="seo-pages"||question==="seo-priorities"){
 const rows=r.pages?.filter(v=>!!publicPath(v.name)&&v.impressions>=30&&v.clicks/v.impressions<.03).slice().sort((x,y)=>y.impressions-x.impressions).slice(0,8);
 items.push(...(rows||[]).map(v=>({title:publicPath(v.name)!,detail:"Reported date "+v.date+" · "+n(v.impressions)+" impressions · "+n(v.clicks)+" clicks · CTR "+pct(v.clicks,v.impressions)+". Review search snippet and page relevance.",href:root+"bing"})));
 if(!rows?.length)items.push({title:"Page evidence",detail:r.pages===null?"Page report unavailable.":r.pages.length?"No eligible public page row meets the review threshold.":"No page rows returned yet.",href:root+"bing"});
 }
 if(!items.length)items.push({title:"Bing search performance",detail:"Review report dates, query rows and indexing separately.",href:root+"bing"});
 return {label:"Bing Webmaster Tools",status:a.stale||s?.status!=="verified"||a.partial||!a.returnedRows?"partial":"ok",detail,items};
 });}
async function analyticsSource(){return safe("Google Analytics 4",root+"google-analytics",async()=>{
 const r=await googleAnalyticsReport(7);if(r.status!=="connected")return unavailable("Google Analytics 4",root+"google-analytics",googleAnalyticsHelp[r.reason]);
 return {label:"Google Analytics 4",status:r.partial||r.limited?"partial":"ok",detail:"7-day report including today · "+r.timeZone+" · retrieved "+fmt(r.asOf)+" UK. "+n(r.sessions)+" sessions; "+n(r.enquiries)+" generate_lead events; "+n(r.orderRequests)+" order_request events. Event counts are not unique customers or sales and are not attributed to Bing or Google organic search by this report.",items:[{title:"Conversion review",detail:"Review channels and recorded enquiry events before changing campaign priorities.",href:root+"google-analytics"}]};
 });}
async function indexSource(){return safe("IndexNow change notifications",connections,async()=>{
 const s=await indexNowAutomationStatus();if(!s?.baselineAt)return unavailable("IndexNow change notifications",connections,"Baseline not established.");
 const last=s.lastRun,stale=!last||Date.now()-last.getTime()>90*60000;
 return {label:"IndexNow change notifications",status:stale?"partial":"ok",detail:n(s.pages.length)+" tracked pages · "+n(s.queue.length)+" queued URLs. "+(last?"Last recorded change check: "+fmt(last)+" UK. ":"No check recorded. ")+(stale?"Check is older than 90 minutes; inspect scheduler. ":"")+"Manual and cron runs share this timestamp; it does not prove a scheduled execution. HTTP 202 is receipt pending validation, not indexing.",items:[{title:"Submission queue and history",detail:s.note||"Review latest results.",href:connections}]};
 });}
export async function seoManagementSources(q:SeoQuestion):Promise<ManagementSource[]>{
 if(!await communicationStaff())throw Error("Forbidden");
 return Promise.all(q==="seo-indexing"?[bingSource(q),indexSource(),googleSource(q)]:q==="seo-performance"||q==="seo-priorities"?[googleSource(q),bingSource(q),analyticsSource(),indexSource()]:[googleSource(q),bingSource(q)]);
}
