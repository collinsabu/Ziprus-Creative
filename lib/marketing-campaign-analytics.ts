import "server-only";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {eligibleAudienceCount} from "@/lib/marketing-contacts";
import {marketingGroups} from "@/lib/marketing-contact-types";
export async function campaignAnalytics(){
 const col=await newsletterCampaigns();
 const [counts,groups,recent]=await Promise.all([
  col.aggregate<{_id:null;approved:number;accepted:number;queued:number;skipped:number;uncertain:number;delivered:number;bounced:number;complained:number;failed:number;delayed:number;suppressed:number}>([
   {$match:{dispatch:{$exists:true}}},{$unwind:"$dispatch.recipients"},{$project:{r:"$dispatch.recipients",queueState:"$dispatch.state"}},{$group:{_id:null,approved:{$sum:1},accepted:{$sum:{$cond:[{$eq:["$r.state","accepted"]},1,0]}},queued:{$sum:{$cond:[{$and:[{$eq:["$r.state","queued"]},{$in:["$queueState",["queued","paused"]]}]},1,0]}},skipped:{$sum:{$cond:[{$eq:["$r.state","skipped"]},1,0]}},uncertain:{$sum:{$cond:[{$in:["$r.state",["sending","uncertain"]]},1,0]}},delivered:{$sum:{$cond:[{$ne:[{$ifNull:["$r.events.delivered",null]},null]},1,0]}},bounced:{$sum:{$cond:[{$ne:[{$ifNull:["$r.events.bounced",null]},null]},1,0]}},complained:{$sum:{$cond:[{$ne:[{$ifNull:["$r.events.complained",null]},null]},1,0]}},failed:{$sum:{$cond:[{$ne:[{$ifNull:["$r.events.failed",null]},null]},1,0]}},delayed:{$sum:{$cond:[{$ne:[{$ifNull:["$r.events.delivery_delayed",null]},null]},1,0]}},suppressed:{$sum:{$cond:[{$ne:[{$ifNull:["$r.events.suppressed",null]},null]},1,0]}}}}]).toArray(),
  Promise.all(marketingGroups.map(async g=>({label:g.label,eligible:await eligibleAudienceCount(g.id)}))),
  col.find({dispatch:{$exists:true}},{projection:{name:1,audience:1,"dispatch.state":1,"dispatch.recipients.state":1,"dispatch.recipients.events":1}}).sort({updatedAt:-1}).limit(10).toArray()
 ]);
 const totals=counts[0]||{approved:0,accepted:0,queued:0,skipped:0,uncertain:0,delivered:0,bounced:0,complained:0,failed:0,delayed:0,suppressed:0};
 return {totals,groups,recent:recent.map(c=>({id:c._id,name:c.name,state:c.dispatch?.state||"unknown",accepted:c.dispatch?.recipients.filter(r=>r.state==="accepted").length||0,delivered:c.dispatch?.recipients.filter(r=>r.events?.delivered).length||0})),recommendations:[...(totals.uncertain?["Investigate unresolved sending attempts before resuming delivery."]:[]),...(totals.bounced||totals.complained||totals.suppressed?["Review suppression records and audience quality; do not re-add excluded contacts."]:[]),...(!totals.accepted?["Complete internal test delivery and consent checks before launching a small pilot."]:[]),...(totals.accepted>totals.delivered?["Review missing provider delivery events before drawing conclusions about delivery performance."]:[]), "Choose a relevant confirmed audience and review the campaign message against published offerings."]};
}
