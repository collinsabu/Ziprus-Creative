import "server-only";
import {get as httpsGet} from "node:https";
import {getDatabase} from "@/lib/mongodb";
import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {communicationStaff} from "@/lib/creative-communication";
import {commercialOrigin} from "@/lib/commercial-search-config";
type Row=Record<string,unknown>;
type Method="GetUserSites"|"GetRankAndTrafficStats"|"GetQueryStats"|"GetPageStats"|"GetCrawlStats"|"GetFeeds";
type Traffic={date:string;clicks:number;impressions:number};
type Query=Traffic&{name:string;position:number|null};
type Crawl={date:string;indexed:number|null;crawled:number|null;errors:number|null;blocked:number|null};
type Feed={url:string;status:string;count:number|null;lastCrawled:string|null};
type Report={traffic:Traffic[]|null;queries:Query[]|null;pages:Query[]|null;crawl:Crawl[]|null;feeds:Feed[]|null};
type RecordState={_id:string;status:"verified"|"unavailable";checkedAt:Date;lastSuccessAt?:Date;reason?:string;report?:Report;reportAt?:Date};
export const bingConfigured=()=>!!process.env.BING_WEBMASTER_API_KEY?.trim();
const id="zipruscreative.co.uk";
const collection=async()=>(await getDatabase()).collection<RecordState>("creative_bing_reports");
export async function bingStatus(cronAuth?:string){if(!(cronAuth&&validSchedulerAuth(cronAuth))&&!await communicationStaff())return null;return (await collection()).findOne({_id:id});}
const row=(v:unknown):v is Row=>!!v&&typeof v==="object"&&!Array.isArray(v);
const number=(v:unknown):number|null=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
const str=(v:unknown,max=500)=>typeof v==="string"?v.slice(0,max):"";
function date(v:unknown){if(typeof v!=="string")return null;const m=/^\/Date\((-?\d+)([+-]\d{4})?\)\/$/.exec(v);let t=m?Number(m[1]):Date.parse(v);if(m?.[2]){const offset=m[2];t+=(offset[0]==="-"?-1:1)*(Number(offset.slice(1,3))*60+Number(offset.slice(3)))*60000;}return Number.isFinite(t)&&t>=0&&t<8640000000000000?new Date(t).toISOString().slice(0,10):null;}
function siteMatch(v:unknown){try{const u=new URL(String(v));return u.origin===commercialOrigin&&u.pathname==="/"&&!u.search&&!u.hash&&!u.username&&!u.password;}catch{return false;}}
function api(method:Method,site?:string):Promise<Row[]>{
 const key=process.env.BING_WEBMASTER_API_KEY?.trim();if(!key)return Promise.reject(Error("missing-key"));
 const params=new URLSearchParams({apikey:key});if(site)params.set("siteUrl",site);
 // Fixed Microsoft host; no redirects, raw error output, credential logging or response persistence.
 return new Promise((resolve,reject)=>{
  const fail=(reason:string)=>reject(Error(reason));
  const req=httpsGet({hostname:"ssl.bing.com",path:"/webmaster/api.svc/json/"+method+"?"+params.toString(),headers:{Accept:"application/json"},agent:false},res=>{
   if(res.statusCode!==200){res.resume();fail("http-"+res.statusCode);return;}
   const chunks:Buffer[]=[];let size=0;
   res.on("data",(chunk:Buffer)=>{size+=chunk.length;if(size>8*1024*1024){res.destroy();fail("response-too-large");}else chunks.push(chunk);});
   res.on("error",()=>fail("network"));res.on("aborted",()=>fail("network"));
   res.on("end",()=>{try{const body:unknown=JSON.parse(Buffer.concat(chunks).toString("utf8"));const data=row(body)?body.d:null;if(!Array.isArray(data)||!data.every(row))throw Error();resolve(data);}catch{fail("unexpected-response");}});
  });
  const timeout=setTimeout(()=>{req.destroy();fail("timeout");},9000);req.on("close",()=>clearTimeout(timeout));req.on("error",()=>fail("network"));
 });
}
function traffic(r:Row):Traffic|null{const d=date(r.Date),clicks=number(r.Clicks),impressions=number(r.Impressions);return d&&clicks!==null&&impressions!==null?{date:d,clicks,impressions}:null;}
function query(r:Row):Query|null{const t=traffic(r),name=str(r.Query,1000);return t&&name?{...t,name,position:number(r.AvgImpressionPosition)}:null;}
function crawl(r:Row):Crawl|null{const d=date(r.Date);return d?{date:d,indexed:number(r.InIndex),crawled:number(r.CrawledPages),errors:number(r.CrawlErrors),blocked:number(r.BlockedByRobotsTxt)}:null;}
function feed(r:Row):Feed|null{const url=str(r.Url,1000);return url?{url,status:str(r.Status,100),count:number(r.UrlCount),lastCrawled:date(r.LastCrawled)}:null;}
async function report<T>(method:Method,site:string,convert:(r:Row)=>T|null):Promise<T[]|null>{try{const source=await api(method,site);const result=source.map(convert).filter((r):r is NonNullable<T>=>r!==null);return source.length&&!result.length?null:result;}catch{return null;}}
export async function refreshBing(cronAuth?:string){
 if(process.env.VERCEL_ENV!=="production"||(!(cronAuth&&validSchedulerAuth(cronAuth))&&!await communicationStaff()))throw Error("not-authorised");
 const col=await collection(),checkedAt=new Date();let site:string;
 try{const sites=await api("GetUserSites");const found=sites.find(s=>siteMatch(s.Url)&&s.IsVerified===true);if(!found)throw Error("site-not-verified");site=String(found.Url);}
 catch(e){const reason=e instanceof Error?e.message:"unknown";const safe=/^(missing-key|site-not-verified|http-\d{3}|timeout|network|unexpected-response|response-too-large)$/.test(reason)?reason:"unknown";await col.updateOne({_id:id},{$set:{status:"unavailable",checkedAt,reason:safe}},{upsert:true});return {ok:false,reason:safe};}
 const [trafficRows,queries,pages,crawls,feeds]=await Promise.all([report("GetRankAndTrafficStats",site,traffic),report("GetQueryStats",site,query),report("GetPageStats",site,query),report("GetCrawlStats",site,crawl),report("GetFeeds",site,feed)]);
 const limit=<T extends {date:string}>(v:T[]|null,max:number)=>v===null?null:v.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,max);
 const data:Report={traffic:limit(trafficRows,366),queries:limit(queries,500),pages:limit(pages,500),crawl:limit(crawls,180),feeds:feeds===null?null:feeds.slice(0,100)};
 const now=new Date();await col.updateOne({_id:id},{$set:{status:"verified",checkedAt:now,lastSuccessAt:now,report:data,reportAt:now},$unset:{reason:""}},{upsert:true});
 return {ok:true,partial:Object.values(data).some(v=>v===null)};
}
export function bingReason(reason?:string){return reason==="missing-key"?"Add BING_WEBMASTER_API_KEY in Vercel Production and redeploy.":reason==="site-not-verified"?"The API key does not list the verified HTTPS property zipruscreative.co.uk. Check the account used to generate it.":reason?.startsWith("http-")?"Microsoft returned HTTP "+reason.slice(5)+". Check API access and credentials.":reason==="timeout"||reason==="network"?"Could not reach Microsoft. Try again later.":"Bing reporting could not be verified. Check configuration and try again.";}
