import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {seoInventory} from "@/lib/creative-seo";
import {publishedKnowledge} from "@/lib/hannah-knowledge";
import {searchConsoleReport} from "@/lib/google-reporting";
import {bingStatus,bingConfigured} from "@/lib/creative-bing";
import {commercialOrigin} from "@/lib/commercial-search-config";
export type Proposal={_id:string;path:string;beforeTitle:string;beforeDescription:string;title:string;description:string;reason:string;status:"draft"|"approved"|"rejected"|"verified";revision:number;createdAt:Date;updatedAt:Date;updatedBy:string;approvedAt?:Date;approvedBy?:string;verifiedAt?:Date;verifiedBy?:string};
export const proposalCollection=async()=>(await getDatabase()).collection<Proposal>("creative_hannah_seo_proposals");
type Page=Awaited<ReturnType<typeof seoInventory>>[number];
export const sourceId=(p:Pick<Page,"path"|"title"|"description">)=>createHash("sha256").update(JSON.stringify([p.path,p.title,p.description])).digest("hex");
export function sameSource(p:Page,r:Proposal){return p.title===r.beforeTitle&&p.description===r.beforeDescription;}
const clean=(s:string)=>s.replace(/\s+/g," ").trim();
function shorten(s:string,max:number){const v=clean(s);if(v.length<=max)return v;const cut=v.slice(0,max-1),i=cut.lastIndexOf(" ");return (i>=Math.floor(max*.65)?cut.slice(0,i):cut).replace(/[,:;| -]+$/,"")+"…";}
export function metadataDraft(p:Page,k?:{name:string;description:string}){
 const brand=" | Ziprus Creative",name=clean(k?.name||p.title.replace(/\s*\|\s*Ziprus Creative\s*$/i,""));
 // Never invent product claims from a slug. For records with no verified name leave title blank for staff.
 return {title:name?shorten(name,65-brand.length)+brand:"",description:shorten(k?.description||p.description,165)};
}
export async function seoActionInventory(){
 if(!await communicationStaff())throw Error("Forbidden");
 const [pages,knowledge]=await Promise.all([seoInventory(),publishedKnowledge().catch(()=>null)]);
 const names=new Map(knowledge?.records.map(v=>[v.path,v])||[]);
 return pages.filter(p=>/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(p.path)&&!/^\/(admin|api|account)(\/|$)/.test(p.path)).map(p=>({...p,source:sourceId(p),suggestion:metadataDraft(p,names.get(p.path)),knowledgeAvailable:names.has(p.path)}));
}
type Signal={path:string;provider:"Google"|"Bing";impressions:number;clicks:number;period:string;historical:boolean};
export async function seoPageSignals(paths:string[]){
 if(!await communicationStaff())throw Error("Forbidden");
 const allowed=new Set(paths),signals:Signal[]=[];
 const pathOf=(s:string)=>{try{const u=new URL(s);const p=u.pathname.replace(/\/$/,"")||"/";return u.origin===commercialOrigin&&!u.search&&!u.hash&&!u.username&&!u.password&&allowed.has(p)?p:null;}catch{return null;}};
 const [g,b]=await Promise.allSettled([searchConsoleReport(28),bingConfigured()?bingStatus():Promise.resolve(null)]);
 const google=g.status==="fulfilled"&&g.value.status==="connected"?g.value:null;
 if(google)for(const r of google.pages||[]){const path=pathOf(r.name);if(path&&r.impressions>=30&&r.clicks/r.impressions<.03)signals.push({path,provider:"Google",impressions:r.impressions,clicks:r.clicks,period:google.start+" to "+google.end+" · final web search, Pacific dates",historical:false});}
 const bing=b.status==="fulfilled"?b.value:null;
 if(bing?.reportAt)for(const r of bing.report?.pages||[]){const path=pathOf(r.name);if(path&&r.impressions>=30&&r.clicks/r.impressions<.03)signals.push({path,provider:"Bing",impressions:r.impressions,clicks:r.clicks,period:"Returned row date "+r.date+" · stored report "+bing.reportAt.toISOString(),historical:bing.status!=="verified"||Date.now()-bing.reportAt.getTime()>48*3600000});}
 return {signals:signals.sort((a,b)=>b.impressions-a.impressions),google:google?.pages==null?"Page report unavailable":google.pages.length?"Returned top page rows checked":"No page rows returned",bing:bing?.report?.pages==null?"Page report unavailable":bing.report.pages.length?"Stored page rows checked":"No page rows returned"};
}
