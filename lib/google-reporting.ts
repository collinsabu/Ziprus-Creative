import "server-only";
import {headers} from "next/headers";
import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {communicationStaff} from "@/lib/creative-communication";
const property="567671127";
const account="ziprus-analytics@ziprus-creative.iam.gserviceaccount.com";
const audience="//iam.googleapis.com/projects/566291452028/locations/global/workloadIdentityPools/ziprus-vercel/providers/vercel";
const expectedSubject="owner:ziprus-creative:project:ziprus-creative:environment:production";
type Failure="not-production"|"missing-oidc"|"identity-mismatch"|"token-exchange"|"service-account"|"report-permission"|"quota"|"report-unavailable";
class ReportingError extends Error{constructor(readonly code:Failure){super(code);}}
type Row={dimensionValues?:{value?:string}[];metricValues?:{value?:string}[]};
type Report={rows?:Row[];metadata?:{timeZone?:string;subjectToThresholding?:boolean;dataLossFromOtherRow?:boolean;samplingMetadatas?:unknown[]}};
async function requestJson(url:string,body:unknown,token?:string,stage:Failure="report-unavailable"){
 let r:Response;try{r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)});}catch{throw new ReportingError(stage);}
 if(!r.ok)throw new ReportingError(stage==="report-unavailable"?(r.status===403||r.status===401?"report-permission":r.status===429?"quota":stage):stage);
 return await r.json();
}
async function googleToken(scope:"analytics.readonly"|"webmasters.readonly"="analytics.readonly"){
 if(process.env.VERCEL_ENV!=="production")throw new ReportingError("not-production");
 const token=(await headers()).get("x-vercel-oidc-token");
 if(!token)throw new ReportingError("missing-oidc");
 // Preflight only. Google STS verifies the signature, issuer, audience and provider condition.
 try{const claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString("utf8"));if(claims.sub!==expectedSubject||claims.iss!=="https://oidc.vercel.com/ziprus-creative"||!(claims.aud==="https://vercel.com/ziprus-creative"||Array.isArray(claims.aud)&&claims.aud.includes("https://vercel.com/ziprus-creative")))throw Error();}catch{throw new ReportingError("identity-mismatch");}
 const exchanged=await requestJson("https://sts.googleapis.com/v1/token",{audience,grantType:"urn:ietf:params:oauth:grant-type:token-exchange",requestedTokenType:"urn:ietf:params:oauth:token-type:access_token",scope:"https://www.googleapis.com/auth/cloud-platform",subjectTokenType:"urn:ietf:params:oauth:token-type:jwt",subjectToken:token},undefined,"token-exchange");
 if(typeof exchanged.access_token!=="string")throw new ReportingError("token-exchange");
 const credential=await requestJson("https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/"+account+":generateAccessToken",{scope:["https://www.googleapis.com/auth/"+scope],lifetime:"600s"},exchanged.access_token,"service-account");
 if(typeof credential.accessToken!=="string")throw new ReportingError("service-account");return credential.accessToken as string;
}
const metrics=(...names:string[])=>names.map(name=>({name}));
const dimension=(name:string)=>[{name}];
const num=(r:Row|undefined,i=0)=>{const v=Number(r?.metricValues?.[i]?.value??0);if(!Number.isFinite(v)||v<0)throw new ReportingError("report-unavailable");return v;};
const name=(r:Row)=>r.dimensionValues?.[0]?.value||"(not set)";
const dateRange=(days:7|30)=>[{startDate:(days-1)+"daysAgo",endDate:"today"}];
const endpoint="https://analyticsdata.googleapis.com/v1beta/properties/"+property;
async function load(days:7|30){
 const token=await googleToken();const query=(body:unknown)=>requestJson(endpoint+":runReport",body,token) as Promise<Report>;
 const base={dateRanges:dateRange(days)};
 const [summary,realtime,events,channels,pages,trend]=await Promise.allSettled([
 query({...base,metrics:metrics("activeUsers","sessions","screenPageViews","engagementRate")}),
 requestJson(endpoint+":runRealtimeReport",{metrics:metrics("activeUsers")},token) as Promise<Report>,
 query({...base,dimensions:dimension("eventName"),metrics:metrics("eventCount"),dimensionFilter:{filter:{fieldName:"eventName",inListFilter:{values:["generate_lead","order_request"]}}}}),
 query({...base,dimensions:dimension("sessionDefaultChannelGroup"),metrics:metrics("sessions"),orderBys:[{metric:{metricName:"sessions"},desc:true}],limit:10}),
 query({...base,dimensions:dimension("pagePath"),metrics:metrics("screenPageViews"),orderBys:[{metric:{metricName:"screenPageViews"},desc:true}],limit:10}),
 query({...base,dimensions:dimension("date"),metrics:metrics("screenPageViews"),orderBys:[{dimension:{dimensionName:"date"}}],limit:31})
 ]);
 if(summary.status==="rejected")throw summary.reason;
 const r=summary.value.rows?.[0];
 const read=(v:PromiseSettledResult<Report>)=>v.status==="fulfilled"?v.value.rows||[]:null;
 const ev=read(events),ch=read(channels),pg=read(pages),tr=read(trend),rt=read(realtime);
 const all=[summary,realtime,events,channels,pages,trend];
 return {status:"connected" as const,days,asOf:new Date().toISOString(),timeZone:summary.value.metadata?.timeZone||"Property timezone",activeUsers:num(r),sessions:num(r,1),pageViews:num(r,2),engagementRate:num(r,3),realtimeUsers:rt===null?null:num(rt[0]),enquiries:ev===null?null:num(ev.find(v=>name(v)==="generate_lead")),orderRequests:ev===null?null:num(ev.find(v=>name(v)==="order_request")),channels:ch?.map(v=>({name:name(v),sessions:num(v)}))??null,pages:pg?.map(v=>({path:name(v).split("?")[0].slice(0,180),views:num(v)}))??null,trend:tr?.map(v=>({date:name(v),views:num(v)}))??null,partial:all.some(v=>v.status==="rejected"),limited:all.some(v=>v.status==="fulfilled"&&(v.value.metadata?.subjectToThresholding||v.value.metadata?.dataLossFromOtherRow||v.value.metadata?.samplingMetadatas?.length))};
}
export type GoogleAnalyticsReport=Awaited<ReturnType<typeof load>>;
let cache=new Map<number,{until:number;report:GoogleAnalyticsReport}>();
export async function googleAnalyticsReport(days:7|30=7,cronAuth?:string):Promise<GoogleAnalyticsReport|{status:"unavailable";reason:Failure}>{
 if(!(cronAuth&&validSchedulerAuth(cronAuth))&&!await communicationStaff())return {status:"unavailable",reason:"report-permission"};
 if(process.env.VERCEL_ENV!=="production")return {status:"unavailable",reason:"not-production"};
 const old=cache.get(days);if(old&&old.until>Date.now())return old.report;
 try{const report=await load(days);cache.set(days,{until:Date.now()+60000,report});return report;}catch(e){const reason=e instanceof ReportingError?e.code:"report-unavailable";console.warn("GA4 reporting unavailable:",reason);return {status:"unavailable",reason};}
}
// A dedicated single-day report. Never substitute a rolling seven-day total.
export async function googleAnalyticsDay(day:"today"|"yesterday"){
 if(!await communicationStaff())return {status:"unavailable" as const,reason:"report-permission" as Failure};
 try{
 const token=await googleToken(),asOf=new Date().toISOString();
 const report=await requestJson(endpoint+":runReport",{dateRanges:[{startDate:day,endDate:day}],dimensions:dimension("date"),metrics:metrics("screenPageViews","sessions","activeUsers"),limit:1},token) as Report;
 const row=report.rows?.[0],date=row?.dimensionValues?.[0]?.value||null;
 const read=(i:number)=>{const v=row?.metricValues?.[i]?.value;return typeof v==="string"&&/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;};
 const timezone=report.metadata?.timeZone||null;
 return {status:"connected" as const,day,asOf,timezone,date:date&&/^\d{8}$/.test(date)?date.slice(0,4)+"-"+date.slice(4,6)+"-"+date.slice(6):null,views:read(0),sessions:read(1),users:read(2),limited:!!(report.metadata?.subjectToThresholding||report.metadata?.dataLossFromOtherRow||report.metadata?.samplingMetadatas?.length)};
 }catch(e){return {status:"unavailable" as const,reason:e instanceof ReportingError?e.code:"report-unavailable" as Failure};}
}
export const googleAnalyticsHelp:Record<Failure,string>={"not-production":"Reporting is restricted to Vercel production.","missing-oidc":"Vercel did not supply a runtime OIDC token. Check project OIDC configuration.","identity-mismatch":"The runtime issuer, audience or production subject does not match the configured identity.","token-exchange":"Google rejected the federated token. Check provider ID, issuer, audience, mapping and production condition.","service-account":"Check IAM Service Account Credentials API and the exact Workload Identity User binding on the service account.","report-permission":"Check Analytics Data API is enabled and the service account has Viewer access to property 567671127.","quota":"Google reporting quota reached. Try again later.","report-unavailable":"Google reporting could not be retrieved. Try again or inspect server logs."};

const searchProperty="sc-domain:zipruscreative.co.uk";
const searchEndpoint="https://www.googleapis.com/webmasters/v3/sites/"+encodeURIComponent(searchProperty);
type SearchRow={keys?:string[];clicks:number;impressions:number;ctr:number;position:number};
type SearchResponse={rows?:SearchRow[];responseAggregationType?:string};
type Sitemap={path:string;lastSubmitted?:string;lastDownloaded?:string;isPending?:boolean;errors?:string;warnings?:string;contents?:{type:string;submitted?:string;indexed?:string}[]};
function searchDate(d:Date){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);}
async function searchGet(url:string,token:string){
 let r:Response;try{r=await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)});}catch{throw new ReportingError("report-unavailable");}
 if(!r.ok)throw new ReportingError(r.status===401||r.status===403?"report-permission":r.status===429?"quota":"report-unavailable");
 return await r.json();
}
function searchMetrics(row:SearchRow){
 if(![row.clicks,row.impressions,row.ctr,row.position].every(v=>typeof v==="number"&&Number.isFinite(v)&&v>=0))throw new ReportingError("report-unavailable");
 return {clicks:row.clicks,impressions:row.impressions,ctr:row.impressions?row.ctr:null,position:row.impressions?row.position:null};
}
async function loadSearch(days:7|28|90){
 const token=await googleToken("webmasters.readonly"),now=new Date(),end=searchDate(now),start=searchDate(new Date(now.getTime()-(days-1)*86400000));
 const base={startDate:start,endDate:end,type:"web",dataState:"final"};
 const query=(dimensions:string[],rowLimit:number)=>requestJson(searchEndpoint+"/searchAnalytics/query",{...base,dimensions,rowLimit,aggregationType:"auto"},token) as Promise<SearchResponse>;
 const [total,daily,queries,pages,countries,devices,sitemaps]=await Promise.allSettled([query([],1),query(["date"],100),query(["query"],25),query(["page"],25),query(["country"],10),query(["device"],10),searchGet(searchEndpoint+"/sitemaps",token) as Promise<{sitemap?:Sitemap[]}>]);
 if(total.status==="rejected")throw total.reason;
 const result=(r:PromiseSettledResult<SearchResponse>)=>r.status==="fulfilled"?(r.value.rows||[]).map(v=>({name:(v.keys?.[0]||"").slice(0,500),...searchMetrics(v)})):null;
 const trend=result(daily),totals=total.value.rows?.[0]?searchMetrics(total.value.rows[0]):null;
 const maps=sitemaps.status==="fulfilled"?(sitemaps.value.sitemap||[]).map(v=>({path:v.path,lastDownloaded:v.lastDownloaded||null,lastSubmitted:v.lastSubmitted||null,pending:v.isPending===true,errors:Number(v.errors||0),warnings:Number(v.warnings||0),submitted:(v.contents||[]).filter(c=>c.type==="web").reduce((n,c)=>n+Number(c.submitted||0),0)})):null;
 return {status:"connected" as const,property:searchProperty,days,start,end,asOf:now.toISOString(),latestDataDate:trend?.length?trend[trend.length-1].name:null,totals,trend,queries:result(queries),pages:result(pages),countries:result(countries),devices:result(devices),sitemaps:maps,partial:[daily,queries,pages,countries,devices,sitemaps].some(v=>v.status==="rejected")};
}
export type SearchConsoleReport=Awaited<ReturnType<typeof loadSearch>>;
const searchCache=new Map<number,{until:number;report:SearchConsoleReport}>();
export async function searchConsoleReport(days:7|28|90=28,cronAuth?:string):Promise<SearchConsoleReport|{status:"unavailable";reason:Failure}>{
 if(!(cronAuth&&validSchedulerAuth(cronAuth))&&!await communicationStaff())return {status:"unavailable",reason:"report-permission"};
 if(process.env.VERCEL_ENV!=="production")return {status:"unavailable",reason:"not-production"};
 const old=searchCache.get(days);if(old&&old.until>Date.now())return old.report;
 try{const report=await loadSearch(days);searchCache.set(days,{until:Date.now()+300000,report});return report;}catch(e){const reason=e instanceof ReportingError?e.code:"report-unavailable";console.warn("Search Console reporting unavailable:",reason);return {status:"unavailable",reason};}
}
export function searchConsoleSummary(r:SearchConsoleReport){
 // Do not share raw user search terms or arbitrary URLs with the external AI provider.
 const pages=r.pages?.filter(v=>/^https:\/\/zipruscreative\.co\.uk\/(?:blog|solutions)\/[a-z0-9-]+\/?$/.test(v.name)).slice(0,10)??null;
 return {status:r.status,days:r.days,start:r.start,end:r.end,latestDataDate:r.latestDataDate,totals:r.totals,topPublicContentPages:pages,devices:r.devices,countries:r.countries,partial:r.partial,scope:"Finalised Google web search data, Pacific dates; missing totals mean no returned rows, not confirmed zero traffic. Query text not supplied to AI. Sitemaps do not establish indexing."};
}
