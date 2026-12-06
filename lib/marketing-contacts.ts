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

export async function eligibleAudienceEmails(audience:CampaignAudience,limit:number):Promise<string[]>{
 if(!Number.isSafeInteger(limit)||limit<1||limit>1001)throw Error("Invalid audience limit");
 const sub=await subscribers();
 if(audience==="all")return (await sub.find(eligibleNewsletterFilter(),{projection:{_id:1}}).sort({_id:1}).limit(limit).toArray()).map(r=>r._id);
 const rows=await sub.aggregate<{_id:string}>([{$match:eligibleNewsletterFilter()},{$lookup:{from:"creative_marketing_contacts",localField:"_id",foreignField:"_id",as:"contact"}},{$match:{"contact.group":audience}},{$sort:{_id:1}},{$limit:limit},{$project:{_id:1}}]).toArray();
 return rows.map(r=>r._id);
}
