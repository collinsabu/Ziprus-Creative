import "server-only";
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
