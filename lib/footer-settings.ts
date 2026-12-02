import "server-only";
import {unstable_cache} from "next/cache";
import {cloudName} from "@/lib/brand-media";
import {getDatabase} from "@/lib/mongodb";
import {contactPhone,contactEmail} from "@/lib/contact-info";
export const footerLinkOptions=[{href:"/",label:"Home"},{href:"/shop",label:"Shop"},{href:"/shop/packages",label:"Packages"},{href:"/business-solutions",label:"Business Solutions"},{href:"/contact",label:"Contact"}] as const;
export const socialOptions=[{key:"facebook",name:"Facebook",host:"facebook.com"},{key:"instagram",name:"Instagram",host:"instagram.com"},{key:"linkedin",name:"LinkedIn",host:"linkedin.com"}] as const;
export type FooterLink={href:string;label:string};
export type FooterSettings={logoUrl?:string;phone:string;email:string;location:string;hours:string;description:string;quickHeading:string;contactHeading:string;socialHeading:string;links:FooterLink[];socials:Record<string,string>;tagline:string[];copyright:boolean};
type FooterRecord=FooterSettings & {_id:string;updatedAt:Date;updatedBy:string};
export function safeSocial(value:string,host:string){try{const u=new URL(value);return u.protocol==="https:"&&(u.hostname===host||u.hostname==="www."+host)&&!u.username&&!u.password&&!u.port&&u.pathname!=="/"?u.href:"";}catch{return "";}}
export function validPhone(value:string){return /^\+?[0-9 ()-]{7,24}$/.test(value)&&value.replace(/\D/g,"").length>=7;}
export function telFor(value:string){const digits=value.replace(/[ ()-]/g,"");return digits.startsWith("0")?"+44"+digits.slice(1):digits;}
export function validEmail(value:string){return value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);}
export function defaultFooter():FooterSettings{return {phone:contactPhone,email:contactEmail,location:"Cardiff, Wales, United Kingdom",hours:"",description:"",quickHeading:"Quick Links",contactHeading:"Get in Touch",socialHeading:"Follow Us",links:footerLinkOptions.map(v=>({...v})),socials:{facebook:safeSocial(process.env.ZIPRUS_FACEBOOK_URL||"","facebook.com"),instagram:safeSocial(process.env.ZIPRUS_INSTAGRAM_URL||"","instagram.com"),linkedin:safeSocial(process.env.ZIPRUS_LINKEDIN_URL||"","linkedin.com")},tagline:["Design","Print","Technology","Digital Solutions"],copyright:false};}
export function safeFooterLogo(value:unknown):string|null{if(typeof value!=="string"||!cloudName())return null;try{const u=new URL(value);const prefix="/"+cloudName()+"/image/upload/";return u.origin==="https://res.cloudinary.com"&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.startsWith(prefix)&&/^v[0-9]+\/ziprus-creative\/website\/footer-logo\.(png|webp|jpe?g)$/.test(u.pathname.slice(prefix.length))?u.href:null;}catch{return null;}}
export async function footerCollection(){return (await getDatabase()).collection<FooterRecord>("website_footer_settings");}
export async function readFooter():Promise<FooterSettings>{const row=await (await footerCollection()).findOne({_id:"footer"});if(!row)return defaultFooter();const {_id,updatedAt,updatedBy,...data}=row;return {...defaultFooter(),...data};}
const cachedFooter=unstable_cache(readFooter,["ziprus-footer-v1"],{revalidate:120,tags:["ziprus-footer"]});
export async function getFooter():Promise<FooterSettings>{try{return await cachedFooter();}catch{return defaultFooter();}}
