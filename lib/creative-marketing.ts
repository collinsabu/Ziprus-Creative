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
 {id:"sms",name:"SMS",group:"Customer communications",purpose:"Service notifications and permitted campaigns",setup:"UK-compatible sender, provider, consent and opt-out processing.",url:""}
];
export const setupStates=["not-started","account-created","ready-to-configure"] as const;
export type SetupRecord={_id:string;status:typeof setupStates[number];revision:number;updatedAt:Date;updatedBy:string};
export async function connectionRegister(){return (await getDatabase()).collection<SetupRecord>("creative_communication_connections");}
export const campaignSources=[...channels.map(c=>({id:c.id,name:c.name})),{id:"google",name:"Google"},{id:"bing",name:"Bing"},{id:"newsletter",name:"Newsletter"},{id:"sms",name:"SMS"},{id:"whatsapp",name:"WhatsApp"},{id:"print",name:"Printed materials"}];
export const campaignMedia=["organic_social","paid_social","email","sms","messaging","cpc","print"] as const;
export const campaignDestinations=[{path:"/",label:"Homepage"},...newsletterDestinations,{path:"/shop/packages",label:"Shop packages"}];
export type CampaignLink={_id:string;name:string;source:string;medium:typeof campaignMedia[number];campaign:string;content:string;destination:string;revision:number;archived:boolean;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function campaignLinks(){return (await getDatabase()).collection<CampaignLink>("creative_campaign_links");}
export function trackingPath(link:Pick<CampaignLink,"destination"|"source"|"medium"|"campaign"|"content">){const q=new URLSearchParams({utm_source:link.source,utm_medium:link.medium,utm_campaign:link.campaign});if(link.content)q.set("utm_content",link.content);return link.destination+"?"+q.toString();}
export function marketingOrigin(){try{const u=new URL(process.env.MARKETING_SITE_URL||"");return u.protocol==="https:"&&u.pathname==="/"&&!u.username&&!u.password&&!u.search&&!u.hash&&!u.port&&u.hostname.includes(".")&&!u.hostname.endsWith(".vercel.app")?u.origin:"";}catch{return "";}}
