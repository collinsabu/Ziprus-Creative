import "server-only";
import { getDatabase } from "@/lib/mongodb";

export type Category = {_id:string; name:string; summary:string; examples:string[]; imageUrl:string; imageAlt:string; seoTitle:string; seoDescription:string; sort:number; published:boolean; updatedAt?:Date};
export type Offer = {_id:string; category:string; name:string; description:string; kind:"product"|"package"; pricing:"quote"|"fixed"|"from"; pricePence:number|null; imageUrl:string; imageAlt:string; published:boolean; updatedAt?:Date};
export type ShopSettings = {_id:"shop"; title:string; subtitle:string; seoTitle:string; seoDescription:string; heroImage:string; heroAlt:string; updatedAt?:Date};
const make=(slug:string,name:string,summary:string,examples:string[],sort:number):Category=>({_id:slug,name,summary,examples,imageUrl:"",imageAlt:"",seoTitle:name+" | Ziprus Creative",seoDescription:summary,sort,published:true});
export const defaultCategories:Category[]=[
 make("printing","Printing products","Professional printed materials for businesses, organisations and every occasion.",["Business cards","Flyers & leaflets","Banners & posters","Brochures"],10),
 make("personalised-gifts","Personalised gifts","Make every occasion special with customised gifts.",["Mugs","Photo gifts","Personalised keepsakes"],20),
 make("corporate-merchandise","Corporate gifts & merchandise","Branded products for clients, colleagues and events.",["Branded pens","Notebooks","Gift sets"],30),
 make("clothing-sportswear","Clothing & sportswear","Custom clothing, teamwear and branded apparel.",["T-shirts","Hoodies","Football kits"],40),
 make("event-packages","Events & celebrations","Coordinated printing, gifts and branding for your event.",["Birthday packages","Event signage","Celebration gifts"],50),
 make("packaging","Packaging & labels","Custom labels, stickers and branded packaging.",["Product labels","Stickers","Gift packaging"],60)
];
export const defaultShop:ShopSettings={_id:"shop",title:"Print it. Personalise it. Make it yours.",subtitle:"Discover professional printing, personalised gifts and branded merchandise for every occasion.",seoTitle:"Printing, Personalised Gifts & Merchandise Cardiff",seoDescription:"Explore printing, personalised gifts, branded clothing and corporate merchandise from Ziprus Creative in Cardiff, serving the UK.",heroImage:"",heroAlt:""};
export async function categoriesCollection(){return (await getDatabase()).collection<Category>("shop_categories");}
export async function offersCollection(){return (await getDatabase()).collection<Offer>("shop_offers");}
export async function settingsCollection(){return (await getDatabase()).collection<ShopSettings>("shop_settings");}
export async function getCategories(includeDrafts=false){
 const rows=await (await categoriesCollection()).find({}).limit(300).toArray();
 const merged=new Map(defaultCategories.map(c=>[c._id,c]));
 for(const row of rows)merged.set(row._id,row);
 return [...merged.values()].filter(c=>includeDrafts||c.published).sort((a,b)=>a.sort-b.sort||a.name.localeCompare(b.name));
}
export async function getShop(){return await (await settingsCollection()).findOne({_id:"shop"})||defaultShop;}
export async function getOffers(category?:string,includeDrafts=false){
 return (await offersCollection()).find({...(!includeDrafts?{published:true}:{}),...(category?{category}:{})}).sort({name:1}).limit(200).toArray();
}
export function formatGBP(pence:number){return new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(pence/100);}
export function safeMedia(value:string){
 if(!value)return true;
 const cloud=process.env.CLOUDINARY_CLOUD_NAME?.trim();
 try{const u=new URL(value);return Boolean(cloud&&u.protocol==="https:"&&u.hostname==="res.cloudinary.com"&&!u.username&&!u.password&&!u.port&&u.pathname.startsWith("/"+cloud+"/image/upload/")&&!u.search&&!u.hash);}catch{return false;}
}
