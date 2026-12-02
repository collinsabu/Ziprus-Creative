import "server-only";
import {communicationStaff} from "@/lib/creative-communication";
import {getCategories,offersCollection,formatGBP} from "@/lib/shop-catalogue";
import {readServices,serviceUrl} from "@/lib/business-services";
import {readOfferings,offeringParent,designGroupFor,offeringUrl} from "@/lib/business-offerings";
export const knowledgeKinds=["category","product","package","service","solution"] as const;
export type KnowledgeKind=typeof knowledgeKinds[number];
export type KnowledgeRecord={path:string;kind:KnowledgeKind;name:string;group:string;description:string;details:string[];pricing:string};
const clip=(s:unknown,n=600)=>typeof s==="string"?s.trim().slice(0,n):"";
const lines=(s:string)=>s.split("\n").map(v=>clip(v,200)).filter(Boolean).slice(0,12);
const safeSlug=(s:string)=>/^[a-z0-9-]{1,120}$/.test(s);
export async function publishedKnowledge(){
 if(!await communicationStaff())throw Error("Forbidden");
 const [categories,services,offerings,offers]=await Promise.all([getCategories(),readServices(),readOfferings(),(await offersCollection()).find({published:true}).sort({name:1}).limit(1001).toArray()]);
 const cats=new Map(categories.filter(c=>c.published&&safeSlug(c._id)).map(c=>[c._id,c]));
 const liveServices=services.filter(s=>s.published&&safeSlug(s.id)),records:KnowledgeRecord[]=[];
 for(const c of cats.values())records.push({path:"/shop/"+c._id,kind:"category",name:clip(c.name,180),group:"Shop products",description:clip(c.summary),details:(c.examples||[]).map(v=>"Category example: "+clip(v,150)).slice(0,8),pricing:"See individual published products; examples are not stock confirmation."});
 for(const o of offers.slice(0,1000)){const category=cats.get(o.category);if(!category||!safeSlug(o._id)||!["product","package"].includes(o.kind))continue;
 const price=o.pricing==="quote"||o.pricePence==null||!Number.isSafeInteger(o.pricePence)||o.pricePence<0?"Price on request":o.pricing==="from"?"From "+formatGBP(o.pricePence):o.pricing==="fixed"?formatGBP(o.pricePence)+" (listed price)":"Price requires confirmation";
 const details=[...(o.includes||[]).map(v=>"Included: "+clip(v,200)),...Object.entries(o.attributes||{}).map(([k,v])=>clip(k,60)+": "+clip(v,160)),...(o.printTypes||[]).map(v=>"Print option: "+clip(v,120)),...(o.colours||[]).map(v=>"Colour option: "+clip(v.name,80)),...(o.minQuantity&&Number.isSafeInteger(o.minQuantity)?["Minimum quantity: "+o.minQuantity]:[]),...(o.quantityStep&&Number.isSafeInteger(o.quantityStep)?["Quantity step: "+o.quantityStep]:[])].slice(0,16);
 records.push({path:"/shop/"+(o.kind==="package"?"packages/":"products/")+o._id,kind:o.kind,name:clip(o.name,180),group:clip(category.name,180),description:clip(o.description),details,pricing:price});
 }
 for(const s of liveServices)records.push({path:serviceUrl(s.id),kind:"service",name:clip(s.name,180),group:"Business solutions",description:clip(s.description+" "+s.detail),details:lines(s.includes),pricing:"Personalised quotation"});
 for(const o of offerings.filter(o=>o.published&&safeSlug(o._id)&&(o.kind==="complete"||liveServices.some(s=>s.id===offeringParent(o.kind)))&&(o.kind!=="design-item"||offerings.some(g=>g.kind==="design"&&g._id===designGroupFor(o._id)&&g.published)))){
 records.push({path:offeringUrl(o),kind:"solution",name:clip(o.name,180),group:liveServices.find(s=>s.id===offeringParent(o.kind))?.name||"Complete business package",description:clip(o.description),details:lines(o.includes),pricing:clip(o.guidePrice,200)||"Personalised quotation"});
 }
 return {records,truncated:offers.length>1000,categoriesLimit:300};
}
const normal=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function searchKnowledge(records:KnowledgeRecord[],query:string){
 const q=query.trim().toLowerCase();if(!q)return records;
 if(q.startsWith("/"))return records.filter(r=>r.path.toLowerCase()===q);
 const n=normal(q),tokens=[...new Set(n.split(" ").filter(t=>t.length>=2))];if(!tokens.length)return [];
 const scored=records.map(r=>{const name=normal(r.name),group=normal(r.group),full=normal([r.name,r.group,r.description,...r.details].join(" "));let score=0;for(const t of tokens){const variants=[t,t.endsWith("s")&&t.length>3?t.slice(0,-1):t+"s"];const has=(v:string)=>variants.some(x=>v.split(" ").includes(x));score+=has(name)?8:has(group)?3:has(full)?1:0;}if(name===n)score+=40;else if(name.includes(n))score+=12;return {r,score};}).filter(v=>v.score>0);
 return scored.sort((a,b)=>b.score-a.score||a.r.name.localeCompare(b.r.name)).map(v=>v.r);
}
