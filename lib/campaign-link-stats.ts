import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {campaignLinks,linkId} from "@/lib/creative-marketing";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {ukToday} from "@/lib/creative-finance";
type Daily={_id:string;linkId:string;day:string;clicks:number;previews:number;expiresAt:Date};
async function daily(){return (await getDatabase()).collection<Daily>("creative_campaign_link_daily");}
let indexReady:Promise<unknown>|undefined;
export async function ensureLinkIndex(){if(!indexReady)indexReady=daily().then(c=>c.createIndex({expiresAt:1},{expireAfterSeconds:0})).catch(()=>{indexReady=undefined;console.error("Campaign retention index unavailable");});await indexReady;}
export function automatedRequest(headers:Headers){const purpose=[headers.get("purpose"),headers.get("sec-purpose"),headers.get("x-purpose")].join(" ");const ua=headers.get("user-agent")||"";return /prefetch|preview|prerender/i.test(purpose)||!ua||/bot|crawler|spider|preview|facebookexternalhit|facebot|whatsapp|slackbot|telegrambot|discordbot|linkedinbot|skypeuripreview|urlscan|securityscan|googleimageproxy|bingpreview|headless|curl|wget|python-requests|monitor/i.test(ua);}
export async function recordLinkVisit(id:string,preview:boolean){const day=ukToday();const col=await daily();const key=id+":"+day;try{await col.updateOne({_id:key},{$setOnInsert:{linkId:id,day,expiresAt:new Date(Date.now()+366*86400000)},$inc:preview?{previews:1}:{clicks:1}},{upsert:true});}catch(e){if((e as {code?:number})?.code===11000)await col.updateOne({_id:key},{$inc:preview?{previews:1}:{clicks:1}});else throw e;}}
export async function campaignAttribution(value:unknown){if(typeof value!=="string")return undefined;const id=linkId(value);if(!id)return undefined;try{const row=await (await campaignLinks()).findOne({_id:id,archived:false,disabled:{$ne:true}},{projection:{_id:1,source:1,campaign:1}});return row?{linkId:row._id,source:row.source,campaign:row.campaign}:undefined;}catch{return undefined;}}
export type CampaignAttribution={linkId:string;source:string;campaign:string};
export async function linkAnalytics(days=30){
 await ensureLinkIndex();
 const today=ukToday(),startDate=new Date(today+"T12:00:00Z");startDate.setUTCDate(startDate.getUTCDate()-(days-1));const from=startDate.toISOString().slice(0,10);
 // UK calendar days: UTC broad boundary plus precise timezone filtering for submissions.
 const lower=new Date(from+"T00:00:00Z");lower.setUTCHours(lower.getUTCHours()-1);
 const [col,ideas,orders,links]=await Promise.all([daily(),ideaRequests(),orderRequests(),campaignLinks()]);
 const [events,records,enquiries,orderCounts]=await Promise.all([
 col.find({day:{$gte:from,$lte:today},expiresAt:{$gt:new Date()}},{projection:{linkId:1,day:1,clicks:1,previews:1}}).toArray(),
 links.find({},{projection:{_id:1,name:1,source:1,campaign:1,archived:1,disabled:1}}).toArray(),
 ideas.aggregate<{_id:string;count:number}>([{$match:{createdAt:{$gte:lower},"campaignAttribution.linkId":{$type:"string"}}},{$match:{$expr:{$and:[{$gte:[{$dateToString:{date:"$createdAt",format:"%Y-%m-%d",timezone:"Europe/London"}},from]},{$lte:[{$dateToString:{date:"$createdAt",format:"%Y-%m-%d",timezone:"Europe/London"}},today]}]}}},{$group:{_id:"$campaignAttribution.linkId",count:{$sum:1}}}]).toArray(),
 orders.aggregate<{_id:string;count:number}>([{$match:{createdAt:{$gte:lower},"campaignAttribution.linkId":{$type:"string"}}},{$match:{$expr:{$and:[{$gte:[{$dateToString:{date:"$createdAt",format:"%Y-%m-%d",timezone:"Europe/London"}},from]},{$lte:[{$dateToString:{date:"$createdAt",format:"%Y-%m-%d",timezone:"Europe/London"}},today]}]}}},{$group:{_id:"$campaignAttribution.linkId",count:{$sum:1}}}]).toArray()
 ]);
 const stats=new Map(records.map(r=>[r._id,{id:r._id,name:r.name,source:r.source,campaign:r.campaign,archived:r.archived,disabled:!!r.disabled,clicks:0,previews:0,enquiries:0,orders:0}]));
 const trend=Array.from({length:days},(_,i)=>{const date=new Date(from+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+i);return {day:date.toISOString().slice(0,10),clicks:0,previews:0};});
 const trendMap=new Map(trend.map(d=>[d.day,d]));
 for(const e of events){const row=stats.get(e.linkId),d=trendMap.get(e.day);if(row){row.clicks+=e.clicks||0;row.previews+=e.previews||0;}if(d){d.clicks+=e.clicks||0;d.previews+=e.previews||0;}}
 for(const e of enquiries){const row=stats.get(e._id);if(row)row.enquiries=e.count;}for(const e of orderCounts){const row=stats.get(e._id);if(row)row.orders=e.count;}
 const byLink=[...stats.values()].sort((a,b)=>b.clicks-a.clicks||b.enquiries+b.orders-a.enquiries-a.orders);const channels=new Map<string,{source:string;clicks:number;previews:number;enquiries:number;orders:number}>();
 for(const r of byLink){const v=channels.get(r.source)||{source:r.source,clicks:0,previews:0,enquiries:0,orders:0};v.clicks+=r.clicks;v.previews+=r.previews;v.enquiries+=r.enquiries;v.orders+=r.orders;channels.set(r.source,v);}
 return {from,today,days,active:byLink.filter(r=>!r.archived&&!r.disabled).length,clicks:trend.reduce((n,d)=>n+d.clicks,0),previews:trend.reduce((n,d)=>n+d.previews,0),enquiries:enquiries.reduce((n,d)=>n+d.count,0),orders:orderCounts.reduce((n,d)=>n+d.count,0),trend,byLink,bySource:[...channels.values()].sort((a,b)=>b.clicks-a.clicks)};
}
