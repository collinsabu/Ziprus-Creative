import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
import {eventNameForAudience,type CampaignAudience,type MarketingGroup} from "@/lib/marketing-contact-types";
import type {Filter} from "mongodb";
export type MarketingContact={_id:string;name:string;organisation:string;group:MarketingGroup;source:string;eventNames?:string[];createdAt:Date;createdBy:string;updatedAt:Date;updatedBy:string};
export async function marketingContacts(){return (await getDatabase()).collection<MarketingContact>("creative_marketing_contacts");}
export function audienceContactFilter(audience:Exclude<CampaignAudience,"all">):Filter<MarketingContact>{const event=eventNameForAudience(audience);return event?{eventNames:event}:{group:audience as MarketingGroup};}
function joinedAudienceFilter(audience:Exclude<CampaignAudience,"all">){const event=eventNameForAudience(audience);return event?{"contact.eventNames":event}:{"contact.group":audience};}
export async function marketingEventNames(){const rows=await (await marketingContacts()).aggregate<{_id:string}>([{$unwind:"$eventNames"},{$group:{_id:"$eventNames"}},{$sort:{_id:1}},{$limit:200}]).toArray();return rows.map(r=>r._id);}
export async function eligibleAudienceCount(audience:CampaignAudience="all"){
 const sub=await subscribers();
 if(audience==="all")return sub.countDocuments(eligibleNewsletterFilter());
 const rows=await sub.aggregate<{count:number}>([{$match:eligibleNewsletterFilter()},{$lookup:{from:"creative_marketing_contacts",localField:"_id",foreignField:"_id",as:"contact"}},{$match:joinedAudienceFilter(audience)},{$count:"count"}]).toArray();
 return rows[0]?.count||0;
}

export async function eligibleAudienceEmails(audience:CampaignAudience,limit:number):Promise<string[]>{
 if(!Number.isSafeInteger(limit)||limit<1||limit>1001)throw Error("Invalid audience limit");
 const sub=await subscribers();
 if(audience==="all")return (await sub.find(eligibleNewsletterFilter(),{projection:{_id:1}}).sort({_id:1}).limit(limit).toArray()).map(r=>r._id);
 const rows=await sub.aggregate<{_id:string}>([{$match:eligibleNewsletterFilter()},{$lookup:{from:"creative_marketing_contacts",localField:"_id",foreignField:"_id",as:"contact"}},{$match:joinedAudienceFilter(audience)},{$sort:{_id:1}},{$limit:limit},{$project:{_id:1}}]).toArray();
 return rows.map(r=>r._id);
}
