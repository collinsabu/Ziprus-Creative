import "server-only";
import { getDatabase } from "@/lib/mongodb";

export type Category = {_id:string; name:string; summary:string; examples:string[]; imageUrl:string; imageAlt:string; seoTitle:string; seoDescription:string; sort:number; published:boolean; updatedAt?:Date};
export type Offer = {_id:string; category:string; name:string; description:string; kind:"product"|"package"; pricing:"quote"|"fixed"|"from"; pricePence:number|null; imageUrl:string; imageAlt:string; published:boolean; updatedAt?:Date};
export type ShopSettings = {_id:"shop"; title:string; subtitle:string; seoTitle:string; seoDescription:string; heroImage:string; heroAlt:string; updatedAt?:Date};
const make=(slug:string,name:string,summary:string,examples:string[],sort:number):Category=>({_id:slug,name,summary,examples,imageUrl:"",imageAlt:"",seoTitle:name+" | Ziprus Creative",seoDescription:summary,sort,published:true});
export const defaultCategories:Category[]=[
 make("printing","Business Printing","Professional printed materials for businesses, organisations and every occasion.",["Business cards","Flyers & leaflets","Banners & posters","Brochures"],10),
 make("personalised-gifts","Personalised gifts","Make every occasion special with customised gifts.",["Mugs","Photo gifts","Personalised keepsakes"],20),
 make("corporate-merchandise","Corporate Merchandise","Branded products for clients, colleagues and events.",["Branded pens","Notebooks","Gift sets"],30),
 make("clothing-sportswear","Clothing & sportswear","Custom clothing, teamwear and branded apparel.",["T-shirts","Hoodies","Football kits"],40),
 make("event-packages","Event Packages","Coordinated printing, gifts and branding for your event.",["Birthday packages","Event signage","Celebration gifts"],50),
 make("packaging","Packaging & Labels","Custom labels, stickers and branded packaging.",["Product labels","Stickers","Gift packaging"],60),
 make("flyers-brochures","Flyers & Brochures","Printed flyers, leaflets and brochures for your business or event.",["Flyers","Folded leaflets","Brochures"],11),
 make("banners-signage","Banners & Signage","Promotional banners and signs for indoor and outdoor displays.",["Pull-up banners","PVC banners","Event signs"],12),
 make("business-cards","Business Cards","Personalised business cards for a professional first impression.",["Standard cards","Premium finishes"],13),
 make("stickers-labels","Stickers & Labels","Custom printed stickers and labels for products, packaging and promotions.",["Logo stickers","Product labels"],14),
 make("ceramic-mugs","Ceramic Mugs","Personalised ceramic mugs for gifts and business branding.",["Printed mugs"],70),
 make("water-bottles","Water Bottles","Personalised bottles for teams, gifts and promotions.",["Branded bottles"],71),
 make("notebooks","Notebooks","Custom notebooks for events, businesses and personal gifts.",["Branded notebooks"],72),
 make("corporate-gift-sets","Corporate Gift Sets","Coordinated branded gift sets for clients and teams.",["Custom gift sets"],73),
 make("keyrings","Keyrings","Personalised keyrings for gifts and promotions.",["Custom keyrings"],74),
 make("travel-mugs","Travel Mugs","Personalised travel mugs for everyday use and corporate gifts.",["Branded travel mugs"],75)
];
export const defaultShop:ShopSettings={_id:"shop",title:"Shop Products",subtitle:"Printing, gifts, clothing and branded merchandise.",seoTitle:"Printing, Personalised Gifts & Merchandise Cardiff",seoDescription:"Explore printing, personalised gifts, branded clothing and corporate merchandise from Ziprus Creative in Cardiff, serving the UK.",heroImage:"",heroAlt:""};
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

export const printingSlugs=["printing","flyers-brochures","banners-signage","business-cards","stickers-labels"];
export const popularSlugs=["personalised-gifts","clothing-sportswear","corporate-merchandise","event-packages","packaging"];
export const giftSlugs=["ceramic-mugs","water-bottles","notebooks","corporate-gift-sets","keyrings","travel-mugs"];
