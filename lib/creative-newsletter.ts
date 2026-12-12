import "server-only";
import {getDatabase} from "@/lib/mongodb";
import type {CampaignAudience} from "@/lib/marketing-contact-types";
import type {DeliveryEvent} from "@/lib/marketing-delivery-events";
export const newsletterThemes=["products","business","news"] as const;
export const newsletterDestinations=[{path:"/shop",label:"Shop products"},{path:"/business-solutions",label:"Explore business solutions"},{path:"/blog",label:"Read our resources"},{path:"/contact",label:"Contact us"}] as const;
export type CampaignRecipient={email:string;state:"queued"|"sending"|"accepted"|"skipped"|"uncertain";providerId?:string;events?:Partial<Record<DeliveryEvent,Date>>;at?:Date};
export type CampaignDispatch={pilot?:boolean;live?:boolean;revision:number;audience:CampaignAudience;approvedAt:Date;approvedBy:string;schedule?:{enabled:boolean;notBefore:string;notAfter:string;authorisedBy:string;authorisedAt:Date};state:"queued"|"paused"|"complete"|"cancelled";recipients:CampaignRecipient[]};
export type NewsletterDesignContent=Pick<NewsletterCampaign,"subject"|"preheader"|"theme"|"headline"|"body"|"artworkUrl"|"artworkAlt"|"ctaLabel"|"ctaPath">;
export type RecipientSelection={groups:CampaignAudience[];emails:string[]};
export type NewsletterDesign=NewsletterDesignContent&{_id:string;name:string;revision:number;updatedAt:Date;updatedBy:string};
export async function newsletterDesigns(){return (await getDatabase()).collection<NewsletterDesign>("creative_newsletter_designs");}
export type NewsletterCampaign={hannahProposalId?:string;_id:string;name:string;audience?:CampaignAudience;selection?:RecipientSelection;subject:string;preheader:string;theme:typeof newsletterThemes[number];headline:string;body:string;artworkUrl:string;artworkAlt:string;ctaLabel:string;ctaPath:string;plannedDate:string;status:"draft"|"planned"|"archived"|"reviewed-held";review?:{audience?:CampaignAudience;revision:number;eligibleAtReview:number;reviewedAt:Date;reviewedBy:string;maxRecipients:number;mode:"held"};dispatch?:CampaignDispatch;history?:{kind:"reviewed"|"returned"|"render-tested";at:Date;by:string;revision:number;eligibleCount?:number;note:string}[];revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function newsletterCampaigns(){return (await getDatabase()).collection<NewsletterCampaign>("creative_newsletter_campaigns");}
