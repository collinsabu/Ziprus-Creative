import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {channels} from "@/lib/creative-communication";
import {newsletterDestinations} from "@/lib/creative-newsletter";
export const connectionDefinitions=[
 ...channels.map(c=>({id:c.id,name:c.name,group:"Social & local discovery",purpose:c.purpose,setup:c.method,url:c.url})),
 {id:"search-console",name:"Google Search Console",group:"Search & analytics",purpose:"Search performance and indexing",setup:"Verify the official website property and authorise read-only access.",url:"https://search.google.com/search-console"},
 {id:"ga4",name:"Google Analytics 4",group:"Search & analytics",purpose:"Acquisition and conversion measurement",setup:"Configure the official domain, events and appropriate cookie consent.",url:"https://analytics.google.com/"},
 {id:"bing",name:"Bing Webmaster Tools",group:"Search & analytics",purpose:"Additional search visibility",setup:"Verify the official site; configure access separately.",url:"https://www.bing.com/webmasters/"},
 {id:"whatsapp",name:"WhatsApp Business",group:"Customer communications",purpose:"Customer conversations",setup:"Separate business number, Meta business account and webhook authorisation.",url:"https://business.facebook.com/"},
 {id:"sales-email",name:"Sales email",group:"Customer communications",purpose:"Two-way business email",setup:"Official domain and mailbox; select secure mailbox integration.",url:""},
 {id:"newsletter",name:"Newsletter delivery",group:"Customer communications",purpose:"Consent-based email marketing",setup:"Verified sender, confirmed opt-ins, suppression and unsubscribe controls.",url:"https://resend.com/"},
 {id:"groq",name:"Hannah AI · Groq",group:"AI & automation",purpose:"Generative writing and business assistance",setup:"Set CREATIVE_AI_ENABLED, CREATIVE_GROQ_MODEL and the sensitive API key in Vercel Production, then redeploy.",url:"https://console.groq.com/"} ,
 {id:"sms",name:"SMS · Twilio",group:"Customer communications",purpose:"SMS planning and controlled provider tests",setup:"Configure TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET and TWILIO_SMS_FROM in Vercel Production. Optional owner test: TWILIO_SMS_TEST_TO and TWILIO_SMS_TEST_ENABLED. Customer sending remains disabled.",url:"https://console.twilio.com/"}
];
export const setupStates=["not-started","account-created","ready-to-configure"] as const;
export type SetupRecord={_id:string;status:typeof setupStates[number];revision:number;updatedAt:Date;updatedBy:string};
export async function connectionRegister(){return (await getDatabase()).collection<SetupRecord>("creative_communication_connections");}
export const campaignSources=[...channels.map(c=>({id:c.id,name:c.name})),{id:"google",name:"Google"},{id:"bing",name:"Bing"},{id:"newsletter",name:"Newsletter"},{id:"sms",name:"SMS"},{id:"whatsapp",name:"WhatsApp"},{id:"print",name:"Printed materials"}];
export const campaignMedia=["organic_social","paid_social","email","sms","messaging","cpc","print"] as const;
export const campaignDestinations=[{path:"/",label:"Homepage"},...newsletterDestinations,{path:"/shop/packages",label:"Shop packages"}];
export type CampaignLink={_id:string;name:string;source:string;medium:typeof campaignMedia[number];campaign:string;content:string;destination:string;revision:number;archived:boolean;disabled?:boolean;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function campaignLinks(){return (await getDatabase()).collection<CampaignLink>("creative_campaign_links");}
export function trackingPath(link:Pick<CampaignLink,"destination"|"source"|"medium"|"campaign"|"content">){const q=new URLSearchParams({utm_source:link.source,utm_medium:link.medium,utm_campaign:link.campaign});if(link.content)q.set("utm_content",link.content);return link.destination+"?"+q.toString();}
export function marketingOrigin(){try{const u=new URL(process.env.MARKETING_SITE_URL||"");return u.protocol==="https:"&&u.pathname==="/"&&!u.username&&!u.password&&!u.search&&!u.hash&&!u.port&&u.hostname.includes(".")&&!u.hostname.endsWith(".vercel.app")?u.origin:"";}catch{return "";}}

// Reversible, collision-free short code for existing and future UUID records.
export function shortCode(id:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)?Buffer.from(id.replaceAll("-",""),"hex").toString("base64url"):"";}
export function linkId(code:string){if(!/^[A-Za-z0-9_-]{22}$/.test(code))return "";const hex=Buffer.from(code,"base64url").toString("hex");if(hex.length!==32)return "";const id=hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);return shortCode(id)===code?id:"";}
export const brandedOrigin="https://zipruscreative.co.uk";
export function shortUrl(id:string){return brandedOrigin+"/go/"+shortCode(id);}
export function safeCampaignPath(path:string){return path==="/"||path.length<=220&&/^\/(?:shop|blog|business-solutions|solutions)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/.test(path)||path==="/contact";}
export async function publishedDestinations(){
 const {getCategories,getOffers}=await import("@/lib/shop-catalogue");const {getServices}=await import("@/lib/business-services");const {articles}=await import("@/lib/blog-settings");
 const {publicLandings,landingPath}=await import("@/lib/seo-landing-pages");
 const [categories,offers,services,posts,landings]=await Promise.all([getCategories(),getOffers(),getServices(),(await articles()).find({published:true,publishedAt:{$ne:null}},{projection:{_id:1,title:1}}).sort({title:1}).toArray(),publicLandings()]);
 const items=[...campaignDestinations,{path:"/blog/articles",label:"All blog articles"},...categories.map(c=>({path:"/shop/"+c._id,label:"Category · "+c.name})),...offers.filter(o=>categories.some(c=>c._id===o.category)).map(o=>({path:"/shop/"+(o.kind==="package"?"packages":"products")+"/"+o._id,label:"Product / package · "+o.name})),...services.filter(s=>s.published).map(s=>({path:"/business-solutions/"+s.id,label:"Service · "+s.name})),...posts.map(a=>({path:"/blog/"+a._id,label:"Article · "+a.title})),...landings.map(a=>({path:landingPath(a._id),label:"SEO page · "+a.title}))];
 return [...new Map(items.filter(x=>safeCampaignPath(x.path)).map(x=>[x.path,x])).values()];
}
