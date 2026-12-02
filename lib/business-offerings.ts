import "server-only";
import {getDatabase} from "@/lib/mongodb";
import type {MediaSlot} from "@/lib/brand-media";
export type OfferingKind="complete"|"website"|"enhancement";
export type Offering={_id:string;kind:OfferingKind;name:string;description:string;includes:string;guidePrice:string;alt:string;slot:MediaSlot|null;published:boolean;order:number;seoTitle:string;seoDescription:string};
type Seed=[string,OfferingKind,string,string,string,MediaSlot|null];
const seeds:Seed[]=[
["launch-my-business","complete","Launch My Business","A coordinated startup package to get your business ready for customers.","Logo\nWebsite\nBusiness cards\nSocial media kit","bundleLaunch"],
["grow-my-business","complete","Grow My Business","Develop your brand, online presence and customer management.","Branding\nWebsite\nCRM\nMarketing setup","bundleGrow"],
["automate-my-business","complete","Automate My Business","Bring together systems and automation to simplify your operations.","CRM\nAutomation\nAI chatbot\nReporting dashboard","bundleAutomate"],
["football-club-in-a-box","complete","Football Club in a Box","A combined branding and digital solution for football clubs.","Kits\nWebsite\nMembership system\nClub branding","bundleFootball"],
["church-growth","complete","Church Growth Package","Digital and creative tools to support your ministry.","Website\nChurch management system\nBranding\nStreaming setup","bundleChurch"],
["care-agency-digital","complete","Care Agency Digital Package","A tailored digital solution for care providers.","Recruitment portal\nCompliance system\nStaff dashboard\nReporting suite","bundleCare"],
["starter-website","website","Starter Website","A professional online presence for startups and small businesses.","5-page website\nMobile responsive\nContact forms",null],
["business-website","website","Business Website","A broader website for established businesses.","10–20 pages\nService booking\nBlog\nSEO setup",null],
["e-commerce-website","website","E-Commerce Website","A website designed around online selling.","Product catalogue\nShopping cart\nPayment gateway\nDelivery setup",null],
["bespoke-website","website","Bespoke Websites","Custom digital functionality for more complex requirements.","Custom functionality\nPortals\nMulti-user systems",null],
["website-seo","enhancement","Website SEO","Improve website visibility and search readiness.","Technical SEO\nLocal SEO\nOn-page optimisation",null],
["website-ai","enhancement","AI Integration","Integrate appropriate AI tools into your existing website.","Needs assessment\nAI integration\nHuman oversight",null],
["website-chatbot","enhancement","Chatbot Integration","Add a website or messaging assistant to handle enquiries.","Website or messaging chatbot\nEnquiry capture\nHuman handover",null],
["website-redesign","enhancement","Website Redesign","Refresh an existing website without starting from scratch.","Design review\nResponsive layout\nContent and navigation improvements",null],
["website-maintenance","enhancement","Website Maintenance","Support and updates tailored to your website.","Updates\nBug fixes\nOngoing support options",null],
["website-speed","enhancement","Website Speed Optimisation","Review performance and improve loading efficiency.","Performance audit\nImage and asset optimisation\nPerformance testing",null],
["website-booking","enhancement","Booking System Integration","Add appointment or service booking functionality.","Booking workflow\nCalendar integration\nNotifications",null],
["website-payment","enhancement","Payment Integration","Connect supported payment providers to your website.","Payment provider setup\nCheckout integration\nTesting",null],
["website-crm","enhancement","CRM Integration","Connect website enquiries to customer management.","Lead capture\nCRM connection\nWorkflow testing",null],
["website-portal","enhancement","Customer Portal Integration","Add customer accounts and self-service functionality.","Account access\nCustomer dashboard\nPermission design",null],
["website-analytics","enhancement","Website Analytics","Understand website traffic and conversion activity.","Analytics setup\nConsent-aware measurement\nReporting",null],
["website-hosting","enhancement","Domain & Hosting Setup","Configure hosting and domain connections.","Domain configuration\nHosting setup\nDeployment support",null]
];
export function defaultOfferings():Offering[]{return seeds.map(([id,kind,name,description,includes,slot],order)=>({_id:id,kind,name,description,includes,slot,guidePrice:"",alt:name+" illustrative artwork",published:true,order,seoTitle:name+" | Ziprus Creative",seoDescription:description}));}
export async function businessOfferings(){return (await getDatabase()).collection<Offering>("website_business_offerings");}
export async function readOfferings():Promise<Offering[]>{const rows=await (await businessOfferings()).find({}).toArray();return defaultOfferings().map(s=>{const r=rows.find(v=>v._id===s._id);return {...s,...r,_id:s._id,kind:s.kind,slot:s.slot};}).sort((a,b)=>a.order-b.order);}
export async function getOfferings(){try{return (await readOfferings()).filter(s=>s.published);}catch{return [];}}
export const offeringUrl=(o:Offering)=>"/business-solutions/packages/"+o._id;
export const offeringEnquiry=(o:Offering)=>"/business-solutions/enquire?offering="+encodeURIComponent(o._id);
