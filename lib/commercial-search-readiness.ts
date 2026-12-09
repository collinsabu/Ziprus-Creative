import "server-only";
import {getCategories,getOffers} from "@/lib/shop-catalogue";
import {getServices} from "@/lib/business-services";
import {getOfferings,offeringUrl} from "@/lib/business-offerings";
import {commercialProduction} from "@/lib/commercial-search-config";
const slug=(s:string)=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
export async function indexableCommercialCategories(){return commercialProduction()?(await getCategories()).filter(c=>c.published&&slug(c._id)):[];}
export async function commercialSearchEntries():Promise<{path:string;lastModified?:Date}[]>{
 if(!commercialProduction())return [];
 const [categories,offers,services,businessOffers]=await Promise.all([indexableCommercialCategories(),getOffers(),getServices(),getOfferings()]);
 const ids=new Set(categories.map(c=>c._id));
 return [...categories.map(c=>({path:"/shop/"+c._id,lastModified:c.updatedAt})),...offers.filter(o=>o.published&&ids.has(o.category)&&slug(o._id)).map(o=>({path:"/shop/"+(o.kind==="package"?"packages":"products")+"/"+o._id,lastModified:o.updatedAt})),...services.filter(s=>s.published&&slug(s.id)).map(s=>({path:"/business-solutions/"+s.id})),...businessOffers.filter(o=>o.published&&slug(o._id)).map(o=>({path:offeringUrl(o)}))];
}
