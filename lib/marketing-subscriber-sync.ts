import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {subscribers} from "@/lib/blog-settings";
import type {MarketingContact} from "@/lib/marketing-contacts";
// Kept independent of newsletter-consent to avoid a runtime import cycle.
const eligible={status:"confirmed" as const,consentVersion:"newsletter-v1",confirmedAt:{$type:"date" as const},unsubscribeId:{$regex:/^[a-f0-9]{48}$/},withdrawnAt:{$exists:false},suppressedAt:{$exists:false},directoryExcludedAt:{$exists:false}};
export async function syncConfirmedContact(email:string){
 const sub=await subscribers(),row=await sub.findOne({...eligible,_id:email},{projection:{_id:1,confirmedAt:1}});
 if(!row)return false;
 const contacts=(await getDatabase()).collection<MarketingContact>("creative_marketing_contacts"),now=new Date();
 const result=await contacts.updateOne({_id:email},{$setOnInsert:{_id:email,name:"",organisation:"",group:"general",source:"Confirmed website newsletter subscription",createdAt:now,createdBy:"newsletter-confirmation",updatedAt:now,updatedBy:"newsletter-confirmation"}},{upsert:true});
 // If a withdrawal/removal raced the insert, remove only an untouched automatically added record.
 if(result.upsertedCount&&!await sub.findOne({...eligible,_id:email},{projection:{_id:1}})){
  await contacts.deleteOne({_id:email,createdBy:"newsletter-confirmation",updatedBy:"newsletter-confirmation",updatedAt:now});return false;
 }
 return result.upsertedCount===1;
}
export async function missingSubscriberContacts(limit=101){
 const sub=await subscribers();
 return sub.aggregate<{_id:string}>([{$match:eligible},{$lookup:{from:"creative_marketing_contacts",localField:"_id",foreignField:"_id",as:"contact"}},{$match:{contact:{$size:0}}},{$sort:{_id:1}},{$limit:limit},{$project:{_id:1}}]).toArray();
}
export async function syncExistingSubscribers(){
 const rows=await missingSubscriberContacts(100);let added=0;
 for(const row of rows)if(await syncConfirmedContact(row._id))added++;
 return added;
}
