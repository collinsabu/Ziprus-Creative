import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {getServices} from "@/lib/business-services";
import type {MediaSlot} from "@/lib/brand-media";
export type OfferingKind="complete"|"website"|"enhancement"|"systems"|"industry"|"modules"|"ai"|"automation";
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
["website-hosting","enhancement","Domain & Hosting Setup","Configure hosting and domain connections.","Domain configuration\nHosting setup\nDeployment support",null],
["crm-software","systems","CRM Solutions","Organise leads, customers and appointments in one business system.","Lead management\nCustomer management\nAppointment management\nDocument storage\nReporting",null],
["erp-software","systems","ERP Solutions","Coordinate business resources, people and operations.","HR\nFinance\nProcurement\nInventory\nProject management",null],
["booking-software","systems","Booking Systems","Manage appointments for salons, restaurants, consultants, coaches and personal trainers.","Appointment and booking workflows\nScheduling requirements\nCustomer booking interface",null],
["membership-software","systems","Membership Systems","Manage memberships for football clubs, churches, associations and community groups.","Membership records\nMember access\nMembership administration",null],
["care-compliance","industry","Care Agency Management","Digital tools for care agency administration and staff management.","Compliance portal: policies, staff records and audits\nRecruitment portal: job posting and applicant tracking\nStaff platform: training records, supervision logs and annual reviews\nPerformance dashboard and KPI reporting",null],
["recruitment-crm","industry","Recruitment Agency CRM","Organise customer and candidate management in a dedicated platform.","CRM\nCandidate management systems",null],
["trades-crm","industry","Trades Business CRM","Manage customers and quotation workflows for trades businesses.","Customer relationship management\nQuotation system",null],
["church-management","industry","Church Management Systems","Support church administration and community participation.","Membership system\nVolunteer management",null],
["club-management","industry","Club Management Systems","Support the administration of grassroots football clubs.","Player registration\nMembership fees\nAttendance tracking\nFixtures management",null],
["business-reporting","modules","Reporting & Dashboards","Bring key operational information into useful reports.","Reporting requirements\nBusiness performance dashboards",null],
["lead-management","modules","Lead & Customer Management","Track enquiries and customer relationships.","Lead management\nCustomer management",null],
["staff-management","modules","HR & Staff Management","Organise staff information and HR workflows.","HR requirements\nStaff records",null],
["inventory-procurement","modules","Inventory & Procurement","Coordinate stock and purchasing workflows.","Inventory\nProcurement",null],
["finance-module","modules","Finance Management","Develop finance workflows suited to the business.","Finance requirements\nReporting",null],
["project-management","modules","Project Management","Coordinate project information and management workflows.","Project management\nReporting",null],
["document-management","modules","Document Storage","Organise business documents and access requirements.","Document storage\nAccess requirements",null],
["ai-chatbots","ai","AI Chatbots","Explore AI-powered chat assistants for websites, WhatsApp and Facebook Messenger.","Website chatbots\nWhatsApp chatbots\nFacebook Messenger chatbots\nAnswer enquiries\nAppointment booking and lead generation",null],
["ai-knowledge-assistants","ai","AI Knowledge Assistants","Help authorised employees find answers from your organisation’s approved documents.","Policies\nProcedures\nTraining manuals\nDocument-based question answering",null],
["ai-customer-service","ai","AI Customer Service","Explore round-the-clock automated support for routine customer enquiries.","24/7 automated support assistants\nRoutine enquiry handling\nHuman escalation arrangements agreed during planning",null],
["ai-content-creation","ai","AI Content Creation","Support your content production with AI-assisted drafting and review.","Blog posts\nSocial media content\nProduct descriptions",null],
["ai-data-analysis","ai","AI Data Analysis","Explore business intelligence tools to help make sense of your business information.","Business intelligence dashboards\nData analysis requirements",null],
["workflow-automation","automation","Workflow Automation","Reduce repetitive administration through tailored automated workflows.","Email workflows\nInvoice workflows\nReports\nStaff onboarding\nCustomer onboarding",null],
["microsoft-automation","automation","Microsoft Automation","Connect supported Microsoft tools to streamline internal business processes.","Power Automate\nMicrosoft Forms\nSharePoint\nTeams workflows",null],
["crm-automation","automation","CRM Automation","Connect lead capture and follow-up workflows to your customer management system.","Lead capture\nFollow-up sequences",null]
];
export function defaultOfferings():Offering[]{return seeds.map(([id,kind,name,description,includes,slot],order)=>({_id:id,kind,name,description,includes,slot,guidePrice:"",alt:name+" illustrative artwork",published:true,order,seoTitle:name+" | Ziprus Creative",seoDescription:description}));}
export async function businessOfferings(){return (await getDatabase()).collection<Offering>("website_business_offerings");}
export async function readOfferings():Promise<Offering[]>{const rows=await (await businessOfferings()).find({}).toArray();return defaultOfferings().map(s=>{const r=rows.find(v=>v._id===s._id);return {...s,...r,_id:s._id,kind:s.kind,slot:s.slot};}).sort((a,b)=>a.order-b.order);}
export function offeringParent(kind:OfferingKind){return kind==="complete"?null:kind==="website"||kind==="enhancement"?"website-development":kind==="ai"||kind==="automation"?"ai-automation":"crm-erp";}
export async function getOfferings(){try{const [rows,services]=await Promise.all([readOfferings(),getServices()]);return rows.filter(s=>s.published&&(s.kind==="complete"||services.some(v=>v.published&&v.id===offeringParent(s.kind))));}catch{return [];}}
export const offeringUrl=(o:Offering)=>"/business-solutions/packages/"+o._id;
export const offeringEnquiry=(o:Offering)=>"/business-solutions/enquire?offering="+encodeURIComponent(o._id);
