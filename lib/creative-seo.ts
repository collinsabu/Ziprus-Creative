import "server-only";
import {publicLandings,landingPath} from "@/lib/seo-landing-pages";
import {getDatabase} from "@/lib/mongodb";
import {getShop,getCategories,offersCollection} from "@/lib/shop-catalogue";
import {readLanding,readServices} from "@/lib/business-services";
import {readOfferings,offeringParent,designGroupFor} from "@/lib/business-offerings";
import {articles,blogSettings,blogDefaults} from "@/lib/blog-settings";
import {readContact} from "@/lib/contact-settings";
import {readAbout} from "@/lib/about-settings";
import {readFaq} from "@/lib/faq-settings";
export const researchKinds=["keyword","content","competitor"] as const;
export const researchStates=["idea","in-progress","reviewed","archived"] as const;
export type SeoResearch={_id:string;kind:typeof researchKinds[number];name:string;division:"shop"|"business"|"both";intent:"commercial"|"informational"|"local"|"other";target:string;notes:string;status:typeof researchStates[number];revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function seoResearch(){return (await getDatabase()).collection<SeoResearch>("creative_seo_research");}
export const keywordSuggestions=[
 {name:"printing services Cardiff",division:"shop",target:"/shop"},
 {name:"personalised mugs UK",division:"shop",target:"/shop"},
 {name:"business card printing Cardiff",division:"shop",target:"/shop"},
 {name:"corporate gifts UK",division:"shop",target:"/shop"},
 {name:"website development Cardiff",division:"business",target:"/business-solutions/website-development"},
 {name:"CRM solutions for small businesses UK",division:"business",target:"/business-solutions/crm-erp"},
 {name:"AI automation for small businesses UK",division:"business",target:"/business-solutions/ai-automation"},
 {name:"graphic design services Cardiff",division:"business",target:"/business-solutions/graphic-design-branding"}
] as const;
export function safeResearchTarget(kind:SeoResearch["kind"],value:string){
 if(!value)return true;if(value.length>500)return false;
 if(kind==="competitor"){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname.includes(".")&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash;}catch{return false;}}
 return /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(value)&&!/^\/(admin|api|account)(\/|$)/.test(value);
}
export type SeoPage={path:string;group:string;title:string;description:string;edit:string;imageAltMissing:boolean};
export async function seoInventory(){
 const [shop,categories,offers,landing,services,offerings,blog,posts,about,contact,faq]=await Promise.all([getShop(),getCategories(true),(await offersCollection()).find({published:true}).toArray(),readLanding(),readServices(),readOfferings(),(await blogSettings()).findOne({_id:"blog"}).then(row=>({...blogDefaults,...row})),(await articles()).find({published:true,publishedAt:{$ne:null}}).sort({updatedAt:-1}).limit(200).toArray(),readAbout(),readContact(),readFaq()]);
 const brand=" | Ziprus Creative",a="/admin?section=",pages:SeoPage[]=[];
 const add=(path:string,group:string,title:string|undefined,description:string|undefined,edit:string,imageAltMissing=false)=>pages.push({path,group,title:title||"",description:description||"",edit,imageAltMissing});
 add("/shop","Shop",shop.seoTitle,shop.seoDescription,a+"catalogue&view=settings",!!shop.heroImage&&!shop.heroAlt);
 add("/business-solutions","Business",landing.seoTitle+brand,landing.seoDescription,a+"services&view=settings",!landing.bannerAlt);
 add("/blog","Content",blog.seoTitle+brand,blog.seoDescription,a+"blog&view=settings");
 add("/about","Content",about.seoTitle+brand,about.seoDescription,a+"about");
 add("/contact","Content",contact.seoTitle+brand,contact.seoDescription,a+"contact",!contact.imageAlt);
 add("/faqs","Content",faq.content.seoTitle+brand,faq.content.seoDescription,a+"faq",!faq.content.imageAlt);
 for(const c of categories.filter(c=>c.published))add("/shop/"+c._id,"Shop",c.seoTitle,c.seoDescription,a+"catalogue&view=categories&edit=category&item="+encodeURIComponent(c._id),!!c.imageUrl&&!c.imageAlt||!!c.bannerImage&&!c.bannerAlt);
 for(const o of offers.filter(o=>o.published&&categories.some(c=>c._id===o.category&&c.published)))add("/shop/"+(o.kind==="package"?"packages/":"products/")+o._id,"Shop",o.seoTitle||o.name+brand,o.seoDescription||o.description,a+"catalogue&view=products&edit=offer&item="+encodeURIComponent(o._id),!!o.imageUrl&&!o.imageAlt);
 for(const s of services.filter(s=>s.published))add("/business-solutions/"+s.id,"Business",s.seoTitle.endsWith(brand)?s.seoTitle:s.seoTitle+brand,s.seoDescription,a+"services&view=pages&item="+encodeURIComponent(s.id),!s.alt);
 for(const o of offerings.filter(o=>o.published&&(o.kind==="complete"||services.some(s=>s.published&&s.id===offeringParent(o.kind)))&&(o.kind!=="design-item"||offerings.some(g=>g.kind==="design"&&g._id===designGroupFor(o._id)&&g.published))))add("/business-solutions/packages/"+o._id,"Business",o.seoTitle.endsWith(brand)?o.seoTitle:o.seoTitle+brand,o.seoDescription,a+"services&view=offerings&item="+encodeURIComponent(o._id),!!o.slot&&!o.alt);
 for(const p of posts)add("/blog/"+p._id,"Content",(p.seoTitle||p.title)+brand,p.seoDescription||p.excerpt,a+"blog&item="+encodeURIComponent(p._id),!!p.imageUrl&&!p.imageAlt);
 for(const p of await publicLandings())add(landingPath(p._id),"Business",p.seoTitle+brand,p.seoDescription,a+"communication&view=seo&kind=landing&item="+p._id,!!p.imageUrl&&!p.imageAlt);
 const titles=new Map<string,number>();for(const p of pages){const k=p.title.trim().toLowerCase();if(k)titles.set(k,(titles.get(k)||0)+1);}
 return pages.map(p=>{const findings:string[]=[];const title=p.title.trim(),description=p.description.trim();if(!title)findings.push("Missing title");else {if(title.length>65)findings.push("Long title");if((titles.get(title.toLowerCase())||0)>1)findings.push("Repeated title");}if(!description)findings.push("Missing description");else if(description.length>165)findings.push("Long description");if(p.imageAltMissing)findings.push("Review image alt text");return {...p,findings};});
}
