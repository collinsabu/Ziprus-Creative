import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {unstable_cache} from "next/cache";
export const aboutDefaults={
 eyebrow:"ABOUT ZIPRUS CREATIVE",heading:"Ziprus Creative",description:"Your UK partner for print, design and business solutions.",
 profileHeading:"Who We Are",
 profile:"Ziprus Creative is a UK-based print, design and business solutions company, dedicated to helping brands, businesses and organisations stand out. We provide printed products, personalised gifts, corporate merchandise and event solutions, alongside digital services such as website development, business systems, AI automation and digital marketing.\n\nFrom simple print jobs to complete business solutions, we offer creative, reliable and cost-effective services tailored to your needs.",
 mission:"To provide quality, creative and practical printing, design and digital solutions that help our customers promote, grow and manage their brands.",
 vision:"To be a trusted UK creative and business solutions partner, known for quality, innovation and excellent customer service.",
 values:"Quality & Professionalism\nCustomer Focus\nCreativity & Innovation\nIntegrity & Reliability",
 benefits:"High-Quality Results\nA Wide Range of Solutions\nReliable Service\nFriendly Team\nGreat Value for Money\nDedicated Customer Support",
 callHeading:"Let’s Bring Your Ideas to Life",callDescription:"Whether it’s a print order, a branded merchandise project or a digital solution, we’re here to help.",
 bannerAlt:"Illustrative print workspace with branded stationery, mug and colour samples",
 profileAlt:"Illustrative creative design studio with computers and branded merchandise",
 seoTitle:"About Ziprus Creative | Print, Design & Digital Solutions Cardiff",
 seoDescription:"Discover Ziprus Creative, a Cardiff-based creative business offering personalised printing, design, branding and digital solutions across the UK."
};
export type AboutContent=typeof aboutDefaults;
type AboutRecord=AboutContent & {_id:string;updatedAt:Date;updatedBy:string};
export async function aboutCollection(){return (await getDatabase()).collection<AboutRecord>("website_about_settings");}
export async function readAbout(){const row=await (await aboutCollection()).findOne({_id:"about"});const result={...aboutDefaults};for(const key of Object.keys(aboutDefaults) as (keyof AboutContent)[]){if(typeof row?.[key]==="string"&&row[key].trim())result[key]=row[key];}return result;}
const cached=unstable_cache(readAbout,["ziprus-about-v1"],{revalidate:120,tags:["ziprus-about"]});
export async function getAbout(){try{return await cached();}catch{return aboutDefaults;}}
