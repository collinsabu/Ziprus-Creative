import "server-only";
import {getDatabase} from "@/lib/mongodb";
export const newsletterThemes=["products","business","news"] as const;
export const newsletterDestinations=[{path:"/shop",label:"Shop products"},{path:"/business-solutions",label:"Explore business solutions"},{path:"/blog",label:"Read our resources"},{path:"/contact",label:"Contact us"}] as const;
export type NewsletterCampaign={_id:string;name:string;subject:string;preheader:string;theme:typeof newsletterThemes[number];headline:string;body:string;artworkUrl:string;artworkAlt:string;ctaLabel:string;ctaPath:string;plannedDate:string;status:"draft"|"planned"|"archived";revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function newsletterCampaigns(){return (await getDatabase()).collection<NewsletterCampaign>("creative_newsletter_campaigns");}
