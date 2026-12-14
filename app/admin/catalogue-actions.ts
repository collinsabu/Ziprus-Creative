"use server";
import { attributeNames,flagNames } from "@/lib/category-layout";
import { redirect } from "next/navigation";
import {availabilityFields} from "@/lib/catalogue-lifecycle";
import { revalidatePath } from "next/cache";
import { currentStaff, canManageMedia } from "@/lib/cms-auth";
import { categoriesCollection, offersCollection, settingsCollection, getCategories, safeMedia, starterPackages, type Offer } from "@/lib/shop-catalogue";
const back=(notice:string)=>redirect("/admin?section=catalogue&"+notice);
async function authorised(){if(!canManageMedia(await currentStaff()))redirect("/admin?error=forbidden");}
const str=(f:FormData,k:string)=>String(f.get(k)||"").trim();
const validSlug=(s:string)=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=80;
const validText=(s:string,max:number)=>s.length>0&&s.length<=max;
function refresh(){revalidatePath("/");revalidatePath("/search");revalidatePath("/sitemap.xml");revalidatePath("/shop");revalidatePath("/shop/[slug]","page");revalidatePath("/shop/packages");revalidatePath("/shop/packages/[slug]","page");revalidatePath("/shop/products/[slug]","page");revalidatePath("/admin");}
export async function saveShopSettings(f:FormData){
 await authorised();
 const title=str(f,"title"),subtitle=str(f,"subtitle"),seoTitle=str(f,"seoTitle"),seoDescription=str(f,"seoDescription"),heroImage=str(f,"heroImage"),heroAlt=str(f,"heroAlt");
 if(!validText(title,100)||!validText(subtitle,300)||!validText(seoTitle,100)||!validText(seoDescription,300)||!safeMedia(heroImage)||(heroImage&&!validText(heroAlt,180)))return back("error=catalogue");
 try{await (await settingsCollection()).updateOne({_id:"shop"},{$set:{title,subtitle,seoTitle,seoDescription,heroImage,heroAlt,updatedAt:new Date()}},{upsert:true});}catch{return back("error=catalogue");}
 refresh();redirect("/admin?section=catalogue&view=settings&notice=saved");
}
export async function saveCategory(f:FormData){
 await authorised();
 const _id=str(f,"slug"),name=str(f,"name"),summary=str(f,"summary"),examples=str(f,"examples").split("\n").map(s=>s.trim()).filter(Boolean),imageUrl=str(f,"imageUrl"),imageAlt=str(f,"imageAlt")||name+" by Ziprus Creative",seoTitle=str(f,"seoTitle"),seoDescription=str(f,"seoDescription"),sort=Number(str(f,"sort")),published=str(f,"published")==="on";
 const bannerImage=str(f,"bannerImage"),bannerAlt=str(f,"bannerAlt")||name+" by Ziprus Creative";
 const editMode=str(f,"mode")==="edit";
 const categoryError=(code:string)=>redirect("/admin?section=catalogue&view=categories&edit="+(editMode?"category&item="+encodeURIComponent(_id):"new-category")+"&error="+code+"#catalogue-editor");
 if(!validSlug(_id)||!validText(name,100)||!Number.isInteger(sort)||sort<0||sort>10000)return categoryError("category-details");
 if(!validText(summary,1000)||examples.length>12||examples.some(s=>s.length>100))return categoryError("category-description");
 if(!safeMedia(imageUrl)||!safeMedia(bannerImage)||!validText(imageAlt,180)||bannerAlt.length>180)return categoryError("category-artwork");
 if(!validText(seoTitle,100)||!validText(seoDescription,300))return categoryError("category-seo");
 try{const collection=await categoriesCollection();const existing=await getCategories(true);if(str(f,"mode")==="new"&&existing.some(c=>c._id===_id))return categoryError("category-duplicate");await collection.updateOne({_id},{$set:{name,summary,examples,imageUrl,imageAlt,bannerImage,bannerAlt,seoTitle,seoDescription,sort,published,updatedAt:new Date()}},{upsert:true});}catch(error){if(error&&typeof error==="object"&&"digest" in error)throw error;console.warn("Category save failed",{category:_id});return categoryError("category-save");}
 refresh();redirect("/admin?section=catalogue&view=categories&item="+encodeURIComponent(_id)+"&edit=category&notice=saved");
}
export async function saveOffer(f:FormData){
 await authorised();
 const _id=str(f,"slug"),category=str(f,"category"),name=str(f,"name"),description=str(f,"description"),kind=str(f,"kind"),pricing=str(f,"pricing"),rawPrice=str(f,"price"),imageUrl=str(f,"imageUrl"),imageAlt=str(f,"imageAlt"),availability=availabilityFields(str(f,"availability"));
 if(!availability)return back("error=catalogue");
 const productType=str(f,"productType"),attributes:Record<string,string>={},flags=flagNames.filter((_,i)=>str(f,"flag"+i)==="on");
 attributeNames.forEach((key,i)=>{const value=str(f,"attribute"+i);if(value)attributes[key]=value;});
 if(productType.length>80||Object.values(attributes).some(v=>v.length>120))return back("error=catalogue");
 const details=str(f,"details"),includes=str(f,"includes").split("\n").map(v=>v.trim()).filter(Boolean),minQuantity=Number(str(f,"minQuantity")||1),quantityStep=Number(str(f,"quantityStep")||1);
 const printTypes=[...new Set(str(f,"printTypes").split("\n").map(v=>v.trim()).filter(Boolean))];
 const colourRows=str(f,"colours").split("\n").map(v=>v.trim()).filter(Boolean),colours=colourRows.map(v=>{const i=v.lastIndexOf("|");return {name:v.slice(0,i).trim(),hex:v.slice(i+1).trim()};});
 if(printTypes.length>12||printTypes.some(v=>v.length>80)||colours.length>12||colours.some(v=>!v.name||v.name.length>50||!/^#[0-9a-f]{6}$/i.test(v.hex))||new Set(colours.map(v=>v.name)).size!==colours.length)return back("error=catalogue");
 const packageOptions=str(f,"packageOptions").split("\n").map(v=>v.trim()).filter(Boolean);
 const faqRows=str(f,"packageFaqs").split("\n").map(v=>v.trim()).filter(Boolean);
 const packageFaqs=faqRows.map(v=>{const i=v.indexOf("|");return {question:i<0?"":v.slice(0,i).trim(),answer:i<0?"":v.slice(i+1).trim()};});
 if(packageOptions.length>15||packageOptions.some(v=>v.length>300)||packageFaqs.length>12||packageFaqs.some(v=>!validText(v.question,180)||!validText(v.answer,800)))return back("error=catalogue");
 const gallery=[1,2,3,4].map(i=>({url:str(f,"gallery"+i),alt:str(f,"galleryAlt"+i)||name})).filter(v=>v.url);
 if(details.length>3000||includes.length>20||includes.some(v=>v.length>180)||!Number.isInteger(minQuantity)||minQuantity<1||minQuantity>10000||!Number.isInteger(quantityStep)||quantityStep<1||quantityStep>10000||gallery.some(v=>!safeMedia(v.url)||v.alt.length>180))return back("error=catalogue");
 const featured=kind==="package"&&str(f,"featured")==="on",featuredSort=Number(str(f,"featuredSort")||100),seoTitle=str(f,"seoTitle")||name+" | Ziprus Creative",seoDescription=str(f,"seoDescription")||description.slice(0,300);
 const pricePence=pricing==="quote"?null:/^\d{1,6}(?:\.\d{1,2})?$/.test(rawPrice)?Math.round(Number(rawPrice)*100):null;
 if(!Number.isInteger(featuredSort)||featuredSort<0||featuredSort>10000||!validText(seoTitle,150)||!validText(seoDescription,300)||!validSlug(_id)||!validSlug(category)||!validText(name,100)||!validText(description,500)||!["product","package"].includes(kind)||!["quote","fixed","from"].includes(pricing)||(pricing!=="quote"&&(pricePence===null||pricePence<=0))||!safeMedia(imageUrl)||(imageUrl&&!validText(imageAlt,180)))return back("error=catalogue");
 try{if(!(await getCategories(true)).some(c=>c._id===category))return back("error=catalogue");const c=await offersCollection();const values={category,name,description,kind:kind as Offer["kind"],pricing:pricing as Offer["pricing"],pricePence,imageUrl,imageAlt,...availability,featured,featuredSort,seoTitle,seoDescription,productType,attributes,flags,details,includes,minQuantity,quantityStep,gallery,printTypes,colours,packageOptions,packageFaqs,updatedAt:new Date()};if(str(f,"mode")==="new"){if(starterPackages.some(o=>o._id===_id))return back("error=catalogue");await c.insertOne({_id,...values});}else if(str(f,"mode")==="edit"){const r=await c.updateOne({_id},{$set:values},{upsert:starterPackages.some(o=>o._id===_id)});if(!r.matchedCount&&!r.upsertedCount)return back("error=catalogue");}else return back("error=catalogue");}catch(error){if(error&&typeof error==="object"&&"digest" in error)throw error;return back("error=catalogue");}
 refresh();redirect("/admin?section=catalogue&view=products&item="+encodeURIComponent(_id)+"&notice=saved");
}

export async function setOfferAvailability(f:FormData){
 await authorised();const id=str(f,"id"),fields=availabilityFields(str(f,"availability"));
 if(!validSlug(id)||!fields)return back("error=catalogue");
 try{const c=await offersCollection();const row=await c.findOne({_id:id});
 if(!row)return back("error=catalogue");
 const r=await c.updateOne({_id:id},{$set:{...fields,updatedAt:new Date()}});if(!r.matchedCount)return back("error=catalogue");
 }catch(error){if(error&&typeof error==="object"&&"digest" in error)throw error;return back("error=catalogue");}
 refresh();redirect("/admin?section=catalogue&view=products&item="+encodeURIComponent(id)+"&notice=saved");
}
