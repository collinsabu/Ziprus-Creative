import "server-only";
import {createHash,randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {commercialOrigin} from "@/lib/commercial-search-config";
import {indexNowKey,indexNowPath} from "@/lib/indexnow-config";
import {getCategories,getOffers} from "@/lib/shop-catalogue";
import {readServices} from "@/lib/business-services";
import {readOfferings,offeringUrl} from "@/lib/business-offerings";
import {articles} from "@/lib/blog-settings";
import {publicLandings,landingPath} from "@/lib/seo-landing-pages";
import sitemap from "@/app/sitemap";

type Page={url:string;hash:string};
type Job={url:string;hash:string;kind:"changed"|"removed";attempts:number;due:Date};
type Event={url:string;kind:Job["kind"];code:number;at:Date;result:"accepted"|"received"|"retry"|"failed"|"skipped"};
type State={_id:string;leaseUntil:Date;lease?:string;baselineAt?:Date;lastRun?:Date;pages:Page[];queue:Job[];history:Event[];note?:string};
const id="indexnow:"+indexNowKey, maxPages=1500, batchSize=20;
const col=async()=>(await getDatabase()).collection<State>("creative_indexnow_automation");
const fingerprint=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const slug=(s:string)=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const allowed=(url:string)=>{try{const u=new URL(url);return u.origin===commercialOrigin&&!u.username&&!u.password&&!u.search&&!u.hash&&(/^\/(?:shop|business-solutions|blog|solutions)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,3}$/.test(u.pathname)||u.pathname==="/");}catch{return false;}};
export async function indexNowAutomationStatus(){return (await col()).findOne({_id:id},{projection:{lease:0}});}
async function snapshot():Promise<Page[]>{
 // Strict reads: never convert a database exception into an empty published inventory.
 const [cats,offers,services,business,posts,landings,entries]=await Promise.all([getCategories(),getOffers(),readServices(),readOfferings(),(await articles()).find({published:true,publishedAt:{$ne:null}}).sort({publishedAt:-1,_id:1}).limit(200).toArray(),publicLandings(),sitemap()]);
 const canonical=new Set(entries.map(e=>e.url));if(!canonical.has(commercialOrigin+"/"))throw Error("sitemap-unavailable");
 const pages=new Map<string,string>();
 const add=(path:string,value:unknown)=>{const url=commercialOrigin+path;if(allowed(url)&&canonical.has(url))pages.set(url,fingerprint(value));};
 for(const c of cats)if(c.published&&slug(c._id))add("/shop/"+c._id,c);
 for(const o of offers)if(o.published&&slug(o._id))add("/shop/"+(o.kind==="package"?"packages":"products")+"/"+o._id,o);
 for(const s of services)if(s.published&&slug(s.id))add("/business-solutions/"+s.id,s);
 for(const o of business)if(o.published&&slug(o._id))add(offeringUrl(o),o);
 for(const p of posts)if(slug(p._id))add("/blog/"+p._id,p);
 for(const p of landings)add(landingPath(p._id),p);
 // The sitemap's helper functions can swallow a read failure. A missing page is never submitted
 // as removed without an independent live 404/410 check below.
 if(pages.size>maxPages)throw Error("inventory-limit");
 return [...pages].map(([url,hash])=>({url,hash}));
}
async function publicStatus(url:string){try{const r=await fetch(url,{method:"GET",redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(5000)});await r.body?.cancel();return r.status;}catch{return 0;}}
async function keyVerified(){try{const r=await fetch(commercialOrigin+indexNowPath,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)});return r.ok&&(await r.text()).trim()===indexNowKey;}catch{return false;}}
async function transmit(urls:string[]){try{const r=await fetch("https://api.indexnow.org/indexnow",{method:"POST",headers:{"Content-Type":"application/json; charset=utf-8"},body:JSON.stringify({host:new URL(commercialOrigin).hostname,key:indexNowKey,keyLocation:commercialOrigin+indexNowPath,urlList:urls}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});await r.body?.cancel();return r.status;}catch{return 0;}}
export async function runIndexNowAutomation(){
 if(process.env.VERCEL_ENV!=="production")return {status:"disabled"};
 const c=await col(),now=new Date(),lease=randomUUID();
 await c.updateOne({_id:id},{$setOnInsert:{leaseUntil:new Date(0),pages:[],queue:[],history:[]}},{upsert:true});
 const state=await c.findOneAndUpdate({_id:id,leaseUntil:{$lte:now}},{$set:{lease,leaseUntil:new Date(now.getTime()+180000)}},{returnDocument:"after"});
 if(!state)return {status:"busy"};
 const save=async(set:Partial<State>)=>{const r=await c.updateOne({_id:id,lease},{$set:set});if(!r.matchedCount)throw Error("lease-lost");};
 try{
  const current=await snapshot();
  if(!state.baselineAt){await save({baselineAt:now,lastRun:now,pages:current,note:"Baseline saved. Existing pages were not resubmitted."});return {status:"baseline",pages:current.length};}
  const old=new Map(state.pages.map(p=>[p.url,p.hash])),live=new Map(current.map(p=>[p.url,p.hash]));
  const queue=new Map(state.queue.map(j=>[j.url,j]));
  for(const p of current)if(old.get(p.url)!==p.hash)queue.set(p.url,{...p,kind:"changed",attempts:0,due:now});
  for(const p of state.pages)if(!live.has(p.url))queue.set(p.url,{url:p.url,hash:p.hash,kind:"removed",attempts:0,due:now});
  // Reconcile previously queued deletions that have since reappeared.
  for(const [url,j] of queue)if(j.kind==="removed"&&live.has(url))queue.set(url,{url,hash:live.get(url)!,kind:"changed",attempts:0,due:now});
  if(queue.size>maxPages*2)throw Error("queue-limit");
  await save({pages:current,queue:[...queue.values()],lastRun:now,note:"Change inventory recorded."});
  const due=[...queue.values()].filter(j=>j.due<=now).sort((a,b)=>a.due.getTime()-b.due.getTime()).slice(0,batchSize);
  if(!due.length){await save({note:"No changed URLs due for submission."});return {status:"idle",queued:queue.size};}
  if(!await keyVerified()){await save({note:"Live ownership file check failed. Queue retained."});return {status:"key-check-failed",queued:queue.size};}
  const events:Event[]=[];
  const record=(j:Job,code:number,result:Event["result"])=>events.push({url:j.url,kind:j.kind,code,at:new Date(),result});
  const retry=(j:Job,code:number)=>{const attempts=j.attempts+1;if(attempts>=6){queue.delete(j.url);record(j,code,"failed");}else{queue.set(j.url,{...j,attempts,due:new Date(Date.now()+Math.min(24,2**attempts)*3600000)});record(j,code,"retry");}};
  const ready:Job[]=[];
  // Limit parallel HTTP requests. Only send live 200 pages or confirmed 404/410 removals.
  for(let n=0;n<due.length;n+=5){
   const group=due.slice(n,n+5);
   const statuses=await Promise.all(group.map(j=>allowed(j.url)?publicStatus(j.url):Promise.resolve(-1)));
   group.forEach((j,i)=>{const code=statuses[i];if(j.kind==="changed"&&live.get(j.url)===j.hash&&code===200||j.kind==="removed"&&!live.has(j.url)&&(code===404||code===410))ready.push(j);else if(code===-1){queue.delete(j.url);record(j,code,"skipped");}else retry(j,code);});
  }
  let code=0;
  if(ready.length){
   code=await transmit(ready.map(j=>j.url));
   for(const j of ready){if(code===200||code===202){queue.delete(j.url);record(j,code,code===200?"accepted":"received");}else if(code===0||code===429||code>=500)retry(j,code);else {queue.delete(j.url);record(j,code,"failed");}}
  }
  await save({queue:[...queue.values()],history:[...events.reverse(),...state.history].slice(0,150),lastRun:new Date(),note:ready.length?"Last API batch HTTP "+(code||"network error")+".":"No URLs eligible for transmission on this run."});
  return {status:"processed",submitted:ready.length,code,queued:queue.size};
 }catch(e){await save({lastRun:new Date(),note:"Automation could not finish; check server configuration and retry."}).catch(()=>{});console.warn("IndexNow automation failed");return {status:"unavailable"};}
 finally{await c.updateOne({_id:id,lease},{$set:{leaseUntil:new Date(0)},$unset:{lease:""}}).catch(()=>{});}
}
