import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
import type {CampaignAudience,MarketingGroup} from "@/lib/marketing-contact-types";
export type MarketingContact={_id:string;name:string;organisation:string;group:MarketingGroup;source:string;createdAt:Date;createdBy:string;updatedAt:Date;updatedBy:string};
export async function marketingContacts(){return (await getDatabase()).collection<MarketingContact>("creative_marketing_contacts");}
export async function eligibleAudienceCount(audience:CampaignAudience="all"){
 const sub=await subscribers();
 if(audience==="all")return sub.countDocuments(eligibleNewsletterFilter());
 const rows=await sub.aggregate<{count:number}>([{$match:eligibleNewsletterFilter()},{$lookup:{from:"creative_marketing_contacts",localField:"_id",foreignField:"_id",as:"contact"}},{$match:{"contact.group":audience}},{$count:"count"}]).toArray();
 return rows[0]?.count||0;
}
