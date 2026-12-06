import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
import {audienceContactFilter,marketingContacts} from "@/lib/marketing-contacts";
import type {CampaignAudience} from "@/lib/marketing-contact-types";
type PilotApproval={_id:string;recipients:string[];approvedAt:Date};
export async function pilotRecipients(){
 const row=await (await getDatabase()).collection<PilotApproval>("creative_marketing_pilot_config").findOne({_id:"approved"});
 const values=row?.recipients;
 if(!Array.isArray(values)||values.length!==2||new Set(values).size!==2||values.some(e=>typeof e!=="string"||e.length>254||e!==e.trim().toLowerCase()||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e)))return [];
 return [...values].sort();
}
export async function eligiblePilotRecipients(audience:CampaignAudience){
 const allowed=await pilotRecipients();if(!allowed.length)return [];
 const rows=await (await subscribers()).find({...eligibleNewsletterFilter(),_id:{$in:allowed}},{projection:{_id:1}}).sort({_id:1}).toArray();
 if(audience==="all")return rows.map(r=>r._id);
 const contacts=await (await marketingContacts()).find({_id:{$in:rows.map(r=>r._id)},...audienceContactFilter(audience)},{projection:{_id:1}}).toArray();
 const grouped=new Set(contacts.map(r=>r._id));return rows.filter(r=>grouped.has(r._id)).map(r=>r._id);
}
