import "server-only";
import type {Filter} from "mongodb";
import {getDatabase} from "@/lib/mongodb";
import {mediaUrl} from "@/lib/brand-media";
export const blogTopics=["Printing Tips","Design & Branding","Business Growth","Creative Ideas","Product Guides","Marketing & Promotions"] as const;
export const blogDefaults={heading:"Insights, Tips & Resources",description:"Practical ideas, guides and updates on print, design, branding and business solutions.",seoTitle:"Blog & Resources | Printing, Design & Business Tips",seoDescription:"Explore practical printing, design, branding and digital business guides from Ziprus Creative in Cardiff."};
export type BlogSettings=typeof blogDefaults;
export type Article={_id:string;title:string;topic:string;excerpt:string;body:string;imageUrl:string;imageAlt:string;seoTitle:string;seoDescription:string;published:boolean;featured:boolean;publishedAt:Date|null;updatedAt:Date};
export async function articles(){return (await getDatabase()).collection<Article>("website_blog_articles");}
export async function blogSettings(){return (await getDatabase()).collection<BlogSettings & {_id:string}>("website_blog_settings");}
export async function readBlog(){try{const row=await (await blogSettings()).findOne({_id:"blog"});return {...blogDefaults,...row};}catch{return blogDefaults;}}
export async function publishedArticles(){try{return await (await articles()).find({published:true,publishedAt:{$ne:null}}).sort({publishedAt:-1,_id:1}).limit(200).toArray();}catch{return [];}}
export function articleImage(value:string){try{const u=new URL(value);return u.origin==="https://res.cloudinary.com"&&u.pathname.startsWith("/"+(process.env.CLOUDINARY_CLOUD_NAME||"")+"/image/upload/")&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:null;}catch{return null;}}
export function blogImage(a:Article){return articleImage(a.imageUrl);}
export function blogBanner(){return mediaUrl("blogBanner");}
export type Subscriber={_id:string;status:"pending"|"confirmed"|"unsubscribed";requestedAt:Date;consentVersion:string;withdrawalHash:string;withdrawnAt?:Date;withdrawalSource?:"staff"|"subscriber";confirmedAt?:Date;consentMethod?:"event-opt-in";consentSource?:string;consentEvidence?:string;consentRecordedAt?:Date;consentRecordedBy?:string;verificationHash?:string;verificationExpiresAt?:Date;verificationRequestedAt?:Date;verificationAcceptedAt?:Date;verificationFailedAt?:Date;unsubscribeId?:string;suppressedAt?:Date;suppressionReason?:"bounced"|"complained"|"suppressed"|"staff";suppressedBy?:string;directoryExcludedAt?:Date};
export async function subscribers(){return (await getDatabase()).collection<Subscriber>("website_newsletter_subscribers");}

export const BLOG_PAGE_SIZE=9;
export type ArticleQuery={topic?:string|string[];q?:string|string[];page?:string|string[]};
export function readArticleQuery(p:ArticleQuery){
 const topic=typeof p.topic==="string"&&blogTopics.some(t=>t===p.topic)?p.topic:"";
 const q=typeof p.q==="string"?p.q.trim().slice(0,120):"";
 const page=typeof p.page==="string"&&/^\d{1,6}$/.test(p.page)?Math.max(1,Number(p.page)):1;
 return {topic,q,page};
}
export function archiveHref({topic="",q="",page=1}:{topic?:string;q?:string;page?:number}={}){
 const p=new URLSearchParams();if(topic)p.set("topic",topic);if(q)p.set("q",q);if(page>1)p.set("page",String(page));return "/blog/articles"+(p.size?"?"+p.toString():"");
}
export async function blogOverview(){
 const col=await articles(),filter:Filter<Article>={published:true,publishedAt:{$ne:null}};
 const [featured,latest,total]=await Promise.all([col.findOne({...filter,featured:true},{sort:{publishedAt:-1,_id:1}}),col.find(filter).sort({publishedAt:-1,_id:1}).limit(4).toArray(),col.countDocuments(filter)]);
 const lead=featured||latest[0]||null;
 return {lead,latest:latest.filter(a=>a._id!==lead?._id).slice(0,3),total};
}
export async function articleArchive(query:ReturnType<typeof readArticleQuery>){
 const col=await articles(),filter:Filter<Article>={published:true,publishedAt:{$ne:null}};
 if(query.topic)filter.topic=query.topic;
 if(query.q){const regex=query.q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");filter.$or=["title","excerpt","body","topic"].map(k=>({[k]:{$regex:regex,$options:"i"}}));}
 const total=await col.countDocuments(filter),pages=Math.max(1,Math.ceil(total/BLOG_PAGE_SIZE)),page=Math.min(query.page,pages);
 const rows=await col.find(filter).sort({publishedAt:-1,_id:1}).skip((page-1)*BLOG_PAGE_SIZE).limit(BLOG_PAGE_SIZE).toArray();
 return {rows,total,pages,page};
}
export function readingMinutes(body:string){return Math.max(1,Math.ceil(body.trim().split(/\s+/).length/220));}
