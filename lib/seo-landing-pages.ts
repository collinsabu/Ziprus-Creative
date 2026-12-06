import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {articleImage,articles} from "@/lib/blog-settings";
import {getCategories,getOffers} from "@/lib/shop-catalogue";
import {readServices} from "@/lib/business-services";
export type LandingPage={_id:string;title:string;keyword:string;keywordId:string;intro:string;body:string;faq:string;imageUrl:string;imageAlt:string;seoTitle:string;seoDescription:string;primaryPath:string;relatedPaths:string[];published:boolean;publishedAt:Date|null;revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export const LANDING_ORIGIN="https://zipruscreative.co.uk";
export const validLandingSlug=(v:unknown):v is string=>typeof v==="string"&&v.length<=90&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
export const landingSlug=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,90).replace(/-$/,"");
export const landingPath=(id:string)=>"/solutions/"+id;
export async function landingPages(){return (await getDatabase()).collection<LandingPage>("website_seo_landing_pages");}
export async function publicLandings(){return (await landingPages()).find({published:true,publishedAt:{$ne:null}}).sort({title:1}).toArray();}
export async function publicLanding(id:string){if(!validLandingSlug(id))return null;return (await landingPages()).findOne({_id:id,published:true,publishedAt:{$ne:null}});}
export async function relatedLandings(path:string){try{return await (await landingPages()).find({published:true,publishedAt:{$ne:null},$or:[{primaryPath:path},{relatedPaths:path}]}).sort({title:1}).limit(4).toArray();}catch{return [];}}
export function parseFaq(text:string){return text.trim().split(/\n\s*\n/).filter(Boolean).map(block=>{const [question,...answer]=block.split("\n");return {question:question.trim(),answer:answer.join("\n").trim()};}).filter(x=>x.question&&x.answer);}
export function pageReview(p:Pick<LandingPage,"title"|"keyword"|"intro"|"body"|"faq"|"imageUrl"|"imageAlt"|"seoTitle"|"seoDescription"|"primaryPath">){
 const issues:string[]=[];if(!p.title||!p.keyword||p.intro.length<70)issues.push("Complete the title, target phrase and introduction");
 if(p.body.trim().split(/\s+/).length<300||p.body.split(/\n/).filter(x=>x.startsWith("## ")).length<3)issues.push("Provide substantial original content with at least three sections (300-word editorial minimum)");
 if(parseFaq(p.faq).length<2)issues.push("Add at least two useful FAQs");
 if(!articleImage(p.imageUrl)||!p.imageAlt.trim())issues.push("Assign approved artwork and descriptive alternative text");
 if(!p.seoTitle||!p.seoDescription||p.seoDescription.length<60)issues.push("Complete the search title and description");
 if(!p.primaryPath)issues.push("Select the relevant product or service");
 return issues;
}
export async function landingDestinations(){
 const [categories,offers,services,posts]=await Promise.all([getCategories(),getOffers(),readServices(),(await articles()).find({published:true,publishedAt:{$ne:null}},{projection:{_id:1,title:1}}).toArray()]);
 return [{path:"/shop",label:"Shop products"},{path:"/business-solutions",label:"Business solutions"},...categories.map(c=>({path:"/shop/"+c._id,label:c.name})),...offers.filter(o=>categories.some(c=>c._id===o.category)).map(o=>({path:"/shop/"+(o.kind==="package"?"packages":"products")+"/"+o._id,label:o.name})),...services.filter(v=>v.published).map(v=>({path:"/business-solutions/"+v.id,label:v.name})),...posts.map(p=>({path:"/blog/"+p._id,label:p.title}))];
}
