import "server-only";
import {marketingPerformance} from "@/lib/creative-marketing-performance";
import {jobs} from "@/lib/creative-jobs";
import {purchases} from "@/lib/creative-procurement";
import {quotations,proofs} from "@/lib/customer-projects";
import {ukToday,jobFinances} from "@/lib/creative-finance";
import {getCategories,offersCollection} from "@/lib/shop-catalogue";
import {readServices} from "@/lib/business-services";
import {communicationStaff} from "@/lib/creative-communication";
import {getDatabase} from "@/lib/mongodb";
export const assistantTasks=["priorities","marketing","sales","operations","finance","social-caption","newsletter","seo-content","customer-reply","email-review","email-draft","product-copy","service-copy","blog-article","sms-copy","question"] as const;
export type AssistantTask=typeof assistantTasks[number];
export const businessProfile={name:"Ziprus Creative",assistantName:"Hannah",location:"Cardiff, Wales, UK",market:"United Kingdom",language:"British English",currency:"GBP",divisions:["Shop products: printing, personalised gifts, clothing and branded merchandise","Business solutions: websites, software, CRM/ERP, AI automation, graphic design, digital marketing and corporate printing"],constraints:["Enquiry-led order requests, no online checkout payments","No invented prices, delivery dates, discounts, technical guarantees or customer details","No external platform metrics connected","No autonomous publishing or messaging"]};
export function aiConfigured(){return process.env.CREATIVE_AI_ENABLED==="true"&&!!process.env.CREATIVE_GROQ_API_KEY?.trim()&&["openai/gpt-oss-20b","openai/gpt-oss-120b","llama-3.1-8b-instant","llama-3.3-70b-versatile"].includes(process.env.CREATIVE_GROQ_MODEL||"");}
export async function businessSnapshot(){
 if(!await communicationStaff())throw Error("Forbidden");
 const today=ukToday(),now=new Date(),[marketing,operations,finance,catalogue]=await Promise.allSettled([
 (async()=>{const m=await marketingPerformance(7);return {days:7,from:m.start,to:m.today,newWebsiteRequests:m.newIdeas+m.newOrders,followUpsDue:m.dueReplies,contentDue:m.duePosts,openConversations:m.open,waitingConversations:m.waiting,awaitingQuotes:m.awaiting,eligibleNewsletterRecords:m.eligible,socialDrafts:m.drafts,plannedPosts:m.planned,heldNewsletters:m.held,smsPlans:m.smsDrafts,activeKeywords:m.keywords,preparedLinks:m.linkCount,weeklyEnquiries:m.activity.reduce((n,d)=>n+d.enquiries,0),weeklyOrderRequests:m.activity.reduce((n,d)=>n+d.orders,0),weeklyAcceptedQuotes:m.activity.reduce((n,d)=>n+d.accepted,0),weeklyAcceptedQuotePence:m.acceptedValue,weeklyManualPublications:m.activity.reduce((n,d)=>n+d.manualPosts,0)};})(),
 (async()=>{const [j,p,q,a]=await Promise.all([jobs(),purchases(),quotations(),proofs()]);const [activeJobs,overdueJobs,readyJobs,openSupplierRecords,lateSupplierRecords,expiredQuotes,awaitingArtwork]=await Promise.all([j.countDocuments({status:{$nin:["completed","cancelled"]}}),j.countDocuments({status:{$nin:["completed","cancelled"]},dueDate:{$gte:"2000-01-01",$lt:today}}),j.countDocuments({status:"ready"}),p.countDocuments({status:{$nin:["received","cancelled"]}}),p.countDocuments({status:{$nin:["received","cancelled"]},dueDate:{$gte:"2000-01-01",$lt:today}}),q.countDocuments({status:"awaiting",expiresAt:{$lte:now}}),a.countDocuments({status:"awaiting"})]);return {activeJobs,overdueJobs,readyJobs,openSupplierRecords,lateSupplierRecords,expiredQuotes,awaitingArtwork};})(),
 (async()=>{const rows=await (await jobFinances()).aggregate<{_id:null;billed:number;paid:number;outstanding:number;overdue:number}>([{$project:{totalPence:1,dueDate:1,paid:{$sum:{$map:{input:{$filter:{input:{$ifNull:["$entries",[]]},as:"e",cond:{$and:[{$eq:["$$e.kind","payment"]},{$eq:[{$ifNull:["$$e.voidedAt",null]},null]}]}}},as:"e",in:"$$e.amountPence"}}}}},{$group:{_id:null,billed:{$sum:"$totalPence"},paid:{$sum:"$paid"},outstanding:{$sum:{$subtract:["$totalPence","$paid"]}},overdue:{$sum:{$cond:[{$and:[{$ne:["$dueDate",""]},{$lt:["$dueDate",today]},{$gt:["$totalPence","$paid"]}]},1,0]}}}}]).toArray();const t=rows[0];return {internalBillingPence:t?.billed||0,recordedReceiptsPence:t?.paid||0,outstandingPence:t?.outstanding||0,overdueBillingRecords:t?.overdue||0,scope:"All internal billing records; not issued invoices or profit"};})(),
 (async()=>{const [c,o,s]=await Promise.all([getCategories(true),(await offersCollection()).find({published:true},{projection:{category:1,published:1}}).toArray(),readServices()]);const visible=new Set(c.filter(v=>v.published).map(v=>v._id));return {publishedCategories:visible.size,publishedOffers:o.filter(v=>v.published&&visible.has(v.category)).length,publishedServices:s.filter(v=>v.published).length};})()
 ]);
 return {asOf:now.toISOString(),ukDate:today,marketing:marketing.status==="fulfilled"?marketing.value:null,operations:operations.status==="fulfilled"?operations.value:null,finance:finance.status==="fulfilled"?finance.value:null,catalogue:catalogue.status==="fulfilled"?catalogue.value:null,externalMetrics:"Unavailable: provider integrations deferred"};
}
export type Snapshot=Awaited<ReturnType<typeof businessSnapshot>>;
export type Attention={label:string;count:number;href:string};
export function attentionItems(s:Snapshot):Attention[]{
 const m=s.marketing,o=s.operations,f=s.finance;
 return [{label:"Overdue jobs",count:o?.overdueJobs||0,href:"/admin?section=jobs&status=overdue"},{label:"Overdue supplier records",count:o?.lateSupplierRecords||0,href:"/admin?section=procurement"},{label:"Customer follow-ups due",count:m?.followUpsDue||0,href:"/admin?section=communication&view=inbox&kind=conversations&status=due"},{label:"New website requests",count:m?.newWebsiteRequests||0,href:"/admin?section=communication&view=inbox&status=new"},{label:"Overdue billing records",count:f?.overdueBillingRecords||0,href:"/admin?section=finance&status=overdue"},{label:"Artwork awaiting approval",count:o?.awaitingArtwork||0,href:"/admin?section=designs&status=awaiting"},{label:"Content due for manual posting",count:m?.contentDue||0,href:"/admin?section=communication&view=social&status=due"}].filter(a=>a.count>0);
}
export async function reserveAssistantRequest(staffId:string){
 const day=ukToday(),col=(await getDatabase()).collection<{_id:string;count:number;expiresAt:Date}>("creative_ai_limits"),expiry=new Date(Date.now()+3*86400000);
 await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
 const personal=await col.findOneAndUpdate({_id:"staff:"+staffId+":"+day},{$inc:{count:1},$setOnInsert:{expiresAt:expiry}},{upsert:true,returnDocument:"after"});if(!personal||personal.count>20)return false;
 const global=await col.findOneAndUpdate({_id:"all:"+day},{$inc:{count:1},$setOnInsert:{expiresAt:expiry}},{upsert:true,returnDocument:"after"});return !!global&&global.count<=50;
}
