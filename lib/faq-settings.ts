import "server-only";
import {unstable_cache} from "next/cache";
import {getDatabase} from "@/lib/mongodb";
export const topicKeys=["general","printing","design","delivery","payment","support"] as const;
export type TopicKey=typeof topicKeys[number];
export type Topic={id:TopicKey;label:string;order:number};
export type Question={id:string;topic:TopicKey;question:string;answer:string;published:boolean;order:number};
const starter:[TopicKey,string,string][]=[
["general","What does Ziprus Creative do?","We provide print, design and business solutions, including printed products, branding, corporate merchandise and digital services."],
["general","Where are you based?","We are based in Cardiff, Wales, and serve customers across the UK. Contact us to discuss your requirements."],
["general","Do you work with individuals and businesses?","Yes. We welcome enquiries from individuals, businesses, organisations and event organisers."],
["general","Can you handle large or bulk orders?","Send us the product, quantity and required date. We will confirm available options, pricing and lead times."],
["general","How can I get a quote?","Use our Submit Your Idea or Contact Us form to describe your requirements. We will review your request and confirm the next steps."],
["printing","What printing products can I order?","Explore our shop for business cards, flyers, banners, stickers, personalised gifts, clothing and branded merchandise."],
["printing","What artwork should I provide?","Tell us what you would like to print. We will confirm the suitable file format, resolution, dimensions and any bleed requirements for your chosen product."],
["printing","Can I request a custom size or quantity?","Yes, send a custom enquiry with your dimensions, quantity and preferred finish so we can confirm what is available."],
["printing","Can I order samples?","Ask us about samples for your selected product. Availability and any charges will be confirmed before you proceed."],
["design","Can you help create my artwork?","We offer design and branding support. Tell us whether you need a new design or adjustments to existing artwork so we can agree the scope and price."],
["design","Will I see a design before printing?","Where artwork approval is required, we will agree the proof and approval process with you before production."],
["design","Do you provide websites and business systems?","Yes, our business solutions include website development, business systems, automation and digital marketing. Contact us to discuss your project."],
["delivery","How do I place an order?","Choose a product or package and submit an order request. We review the details and contact you to confirm the final price, design and delivery arrangements."],
["delivery","How long does delivery take?","Production and delivery depend on the product, quantity, artwork approval and destination. We confirm the expected timings before you accept your final order."],
["delivery","How much does delivery cost?","Delivery charges depend on the order and postcode. We confirm the cost before you accept your final order."],
["delivery","Can I request delivery by a particular date?","Include your required date when submitting your request. We will confirm whether it is achievable."],
["payment","Can I pay online?","Online payment is not currently collected through the website. We confirm payment arrangements separately when agreeing your order."],
["payment","Are website prices final?","Displayed prices are in pounds sterling. Custom options, delivery and applicable taxes may affect the final price, which we confirm before you agree to the order."],
["payment","Can I request an invoice?","Please tell us if you need an invoice and provide the relevant billing details when we confirm your order."],
["support","What if I receive a faulty or incorrect item?","Contact us with your order reference and details of the issue. We will explain the appropriate remedy. Your statutory rights are not affected."],
["support","Can I cancel or return my order?","Cancellation and return options depend on the product and circumstances. Please read our Returns & Refunds page and contact us for assistance."],
["support","How can I contact your team?","Use the Contact Us page for our current contact details and message form. Include your order reference if you have one."]
];
export const faqDefaults={eyebrow:"FAQ",heading:"Frequently Asked Questions",description:"Quick answers to common questions about our services.",imageAlt:"Illustrative printing and design workspace with branded merchandise and colour samples",seoTitle:"Frequently Asked Questions | Ziprus Creative",seoDescription:"Find answers about printing, artwork, branding, order requests, delivery, payment and customer support at Ziprus Creative."};
export type FaqContent=typeof faqDefaults;
export type FaqRecord={_id:string;revision:number;content:FaqContent;topics:Topic[];questions:Question[];updatedAt?:Date;updatedBy?:string};
export function defaultFaq():FaqRecord{return {_id:"faq",revision:0,content:{...faqDefaults},topics:topicKeys.map((id,i)=>({id,label:["General","Printing Services","Design & Branding","Orders & Delivery","Payment","Support"][i],order:i})),questions:starter.map(([topic,question,answer],i)=>({id:"starter-"+i,topic,question,answer,published:true,order:i}))};}
export async function faqCollection(){return (await getDatabase()).collection<FaqRecord>("website_faq_settings");}
export async function readFaq():Promise<FaqRecord>{return await (await faqCollection()).findOne({_id:"faq"})||defaultFaq();}
const cached=unstable_cache(readFaq,["ziprus-faq-v1"],{revalidate:120,tags:["ziprus-faq"]});
export async function getFaq(){try{return await cached();}catch{return defaultFaq();}}
