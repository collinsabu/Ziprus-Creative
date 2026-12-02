import "server-only";
import {contentDrafts,channels} from "@/lib/creative-communication";
import {emailConversations,conversationChannels,conversationLabels,channelFilter} from "@/lib/creative-email";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {smsPlans} from "@/lib/creative-sms";
import {eligibleNewsletterCount} from "@/lib/newsletter-consent";
import {campaignLinks} from "@/lib/creative-marketing";
import {seoResearch} from "@/lib/creative-seo";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {quotations} from "@/lib/customer-projects";
import {ukToday} from "@/lib/creative-finance";
export const shiftDay=(date:string,offset:number)=>{const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);};
export async function marketingPerformance(period:7|30){
 const today=ukToday(),start=shiftDay(today,1-period),days=Array.from({length:period},(_,i)=>shiftDay(start,i));
 // Broader UTC bounds include both BST and GMT; exact UK dates are selected after grouping.
 const bounds={$gte:new Date(shiftDay(start,-1)+"T00:00:00Z"),$lt:new Date(shiftDay(today,2)+"T00:00:00Z")};
 const [content,conversations,news,sms,links,research,ideas,orders,quotes]=await Promise.all([contentDrafts(),emailConversations(),newsletterCampaigns(),smsPlans(),campaignLinks(),seoResearch(),ideaRequests(),orderRequests(),quotations()]);
 const dueContent={status:"planned" as const,plannedDate:{$gte:"2000-01-01",$lte:today}};
 const dueFollow={status:{$in:["open","waiting"] as ("open"|"waiting")[]},followUpDate:{$gte:"2000-01-01",$lte:today}};
 const dailyGroup=(field:string)=>[{$group:{_id:{$dateToString:{format:"%Y-%m-%d",date:"$"+field,timezone:"Europe/London"}},count:{$sum:1}}}];
 type DayCount={_id:string;count:number};
 const [drafts,planned,duePosts,manualPosts,open,waiting,dueReplies,held,eligible,smsDrafts,keywords,linkCount,newIdeas,newOrders,awaiting,ideaDays,orderDays,acceptedDays,postedDays,bySocial,byInbox,nextPosts,nextReplies]=await Promise.all([
 content.countDocuments({status:"draft"}),content.countDocuments({status:"planned"}),content.countDocuments(dueContent),content.countDocuments({status:"published-manually"}),
 conversations.countDocuments({status:"open"}),conversations.countDocuments({status:"waiting"}),conversations.countDocuments(dueFollow),
 news.countDocuments({status:"reviewed-held"}),eligibleNewsletterCount(),sms.countDocuments({status:{$in:["draft","planned"]}}),
 research.countDocuments({kind:"keyword",status:{$ne:"archived"}}),links.countDocuments({archived:false}),
 ideas.countDocuments({status:"new"}),orders.countDocuments({status:"new"}),quotes.countDocuments({status:"awaiting",expiresAt:{$gt:new Date()}}),
 ideas.aggregate<DayCount>([{$match:{createdAt:bounds}},...dailyGroup("createdAt")]).toArray(),
 orders.aggregate<DayCount>([{$match:{createdAt:bounds}},...dailyGroup("createdAt")]).toArray(),
 quotes.aggregate<DayCount&{pence:number}>([{$match:{status:"accepted",respondedAt:bounds}},{$group:{_id:{$dateToString:{format:"%Y-%m-%d",date:"$respondedAt",timezone:"Europe/London"}},count:{$sum:1},pence:{$sum:"$totalPence"}}}]).toArray(),
 content.aggregate<DayCount>([{$match:{status:"published-manually",publishedAt:bounds}},...dailyGroup("publishedAt")]).toArray(),
 Promise.all(channels.map(async c=>({id:c.id,name:c.name,planned:await content.countDocuments({channel:c.id,status:"planned"}),recorded:await content.countDocuments({channel:c.id,status:"published-manually"})}))),
 Promise.all(conversationChannels.map(async c=>({id:c,name:conversationLabels[c],open:await conversations.countDocuments({...channelFilter(c),status:"open"}),waiting:await conversations.countDocuments({...channelFilter(c),status:"waiting"}),due:await conversations.countDocuments({...channelFilter(c),...dueFollow})}))),
 content.find(dueContent,{projection:{title:1,channel:1,plannedDate:1,plannedTime:1}}).sort({plannedDate:1,plannedTime:1}).limit(5).toArray(),
 conversations.find(dueFollow,{projection:{subject:1,channel:1,followUpDate:1,followUpNote:1}}).sort({followUpDate:1}).limit(5).toArray()
 ]);
 const lookup=(rows:DayCount[],date:string)=>rows.find(r=>r._id===date)?.count||0;
 const activity=days.map(date=>({date,enquiries:lookup(ideaDays,date),orders:lookup(orderDays,date),accepted:lookup(acceptedDays,date),manualPosts:lookup(postedDays,date)}));
 const acceptedValue=acceptedDays.filter(d=>days.includes(d._id)).reduce((n,d)=>n+d.pence,0);
 return {today,start,period,drafts,planned,duePosts,manualPosts,open,waiting,dueReplies,held,eligible,smsDrafts,keywords,linkCount,newIdeas,newOrders,awaiting,activity,acceptedValue,bySocial,byInbox,nextPosts,nextReplies};
}
