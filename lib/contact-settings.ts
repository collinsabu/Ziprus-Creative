import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {unstable_cache} from "next/cache";
export const contactDefaults={eyebrow:"CONTACT US",heading:"Get in Touch",description:"We’re here to help with your print, design and business solution needs.",detailsHeading:"Contact Details",formHeading:"Send Us a Message",imageAlt:"Illustrative printing and design workspace with branded merchandise and colour samples",seoTitle:"Contact Us | Cardiff, UK",seoDescription:"Contact Ziprus Creative for personalised printing, branded merchandise, graphic design, websites and business solutions in Cardiff and across the UK."};
export type ContactContent=typeof contactDefaults;
type ContactRecord=ContactContent & {_id:string;updatedAt:Date;updatedBy:string};
export async function contactCollection(){return (await getDatabase()).collection<ContactRecord>("website_contact_settings");}
export async function readContact(){const row=await (await contactCollection()).findOne({_id:"contact"});const result={...contactDefaults};for(const key of Object.keys(contactDefaults) as (keyof ContactContent)[]){if(typeof row?.[key]==="string"&&row[key].trim())result[key]=row[key];}return result;}
const cached=unstable_cache(readContact,["ziprus-contact-v1"],{revalidate:120,tags:["ziprus-contact"]});
export async function getContact(){try{return await cached();}catch{return contactDefaults;}}
