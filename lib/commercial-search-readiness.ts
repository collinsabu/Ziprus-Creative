import "server-only";
import {categoriesCollection,getCategories,getOffers} from "@/lib/shop-catalogue";
import {familyFor} from "@/lib/category-layout";
import {commercialCategorySlugs,commercialProduction} from "@/lib/commercial-search-config";
export async function indexableCommercialCategories(){
 if(!commercialProduction())return [];
 const [saved,offers,visible]=await Promise.all([ (await categoriesCollection()).find({published:true,_id:{$in:[...commercialCategorySlugs]}}).toArray(),getOffers(),getCategories()]);
 return saved.filter(c=>{
  if(!c.seoTitle?.trim()||!c.seoDescription?.trim()||!c.summary?.trim()||!c.imageUrl?.trim())return false;
  const family=familyFor(c._id);
  const ids=new Set([c._id,...(family?.id===c._id?family.children:[])]);
  return offers.some(o=>ids.has(o.category)&&visible.some(v=>v._id===o.category));
 });
}
