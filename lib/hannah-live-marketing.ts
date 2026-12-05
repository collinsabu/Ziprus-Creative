import "server-only";
import type {MarketingQuestion,ManagementSource} from "@/lib/hannah-management-questions";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
import {marketingContacts,eligibleAudienceCount} from "@/lib/marketing-contacts";
import {marketingGroups,audienceLabel} from "@/lib/marketing-contact-types";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {campaignTests} from "@/lib/marketing-test-delivery";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {campaignSchedulingEnabled,schedulerSecretConfigured,findDueScheduledCampaign} from "@/lib/marketing-campaign-scheduler";
import {schedulerChecks} from "@/lib/marketing-scheduler-check";
import {campaignDeliveryEnabled} from "@/lib/marketing-campaign-delivery";
import {campaignAnalytics} from "@/lib/marketing-campaign-analytics";
import {hannahMarketingPlan} from "@/lib/hannah-marketing";
const root="/admin?section=communication&view=campaigns";
const link=(kind:string)=>root+"&kind="+kind;
const unavailable=(label:string):ManagementSource=>({label,status:"unavailable",detail:"Source unavailable. No figures assumed.",items:[]});
async function safe(label:string,fn:()=>Promise<ManagementSource>):Promise<ManagementSource>{try{return await fn();}catch{return unavailable(label);}}
async function subscriberSource(){return safe("Newsletter subscription register",async()=>{
 const col=await subscribers(),[confirmed,eligible,pending,withdrawn,suppressed]=await Promise.all([col.countDocuments({status:"confirmed"}),col.countDocuments(eligibleNewsletterFilter()),col.countDocuments({status:"pending"}),col.countDocuments({status:"unsubscribed"}),col.countDocuments({suppressedAt:{$exists:true}})]);
 return {label:"Newsletter subscription register",status:"ok",count:confirmed,detail:"Confirmed status records: "+confirmed+". Eligible for marketing: "+eligible+". Pending: "+pending+". Unsubscribed: "+withdrawn+". Suppressed: "+suppressed+". Suppression may overlap other statuses. Internal test subscriptions are included if eligible.",items:[{title:"Review subscriber register",detail:"Confirmed status alone does not grant delivery eligibility.",href:link("subscribers")}]};
 });}
async function eligibleSource(){return safe("Current eligible marketing audience",async()=>{
 const [all,grouped,contacts]=await Promise.all([eligibleAudienceCount(),Promise.all(marketingGroups.map(g=>eligibleAudienceCount(g.id))), (await marketingContacts()).countDocuments({})]);
 const directoryEligible=grouped.reduce((a,b)=>a+b,0);
 return {label:"Current eligible marketing audience",status:"ok",count:all,detail:all+" eligible subscriber records in total, including "+directoryEligible+" classified directory contacts. "+contacts+" directory records overall. Group membership is not consent; unclassified subscribers may still be eligible for an all-subscriber campaign.",items:[{title:"Contacts and groups",detail:"Eligibility uses the current consent and suppression filter.",href:link("contacts")}]};
 });}
async function groupSource(){return safe("Eligible subscribers by group",async()=>{
 const groups=await Promise.all(marketingGroups.map(async g=>({g,count:await eligibleAudienceCount(g.id)}))),top=Math.max(0,...groups.map(g=>g.count));
 return {label:"Eligible subscribers by group",status:"ok",count:top,detail:top?"Largest classified group"+(groups.filter(g=>g.count===top).length>1?"s (tie): ":": ")+groups.filter(g=>g.count===top).map(g=>g.g.label).join(", ")+". This ranks eligible subscriber records, not market demand.":"No eligible subscribers in classified groups.",items:groups.sort((a,b)=>b.count-a.count).map(({g,count})=>({title:g.label,detail:count+" eligible subscribers",href:link("contacts")+"&category="+g.id}))};
 });}
async function scheduleSource(){return safe("Campaign scheduling",async()=>{
 const col=await newsletterCampaigns(),now=new Date().toISOString(),active={"dispatch.schedule.enabled":true,"dispatch.state":"queued" as const,"dispatch.schedule.notAfter":{$gt:now}},[count,rows,due,diagnostic]=await Promise.all([col.countDocuments(active),col.find(active,{projection:{name:1,"dispatch.schedule":1,"dispatch.audience":1}}).sort({"dispatch.schedule.notBefore":1}).limit(10).toArray(),findDueScheduledCampaign(),(await schedulerChecks()).findOne({_id:"diagnostic"})]);
 const fresh=!!diagnostic&&Date.now()-diagnostic.lastAt.getTime()<15*60000;
 return {label:"Campaign scheduling",status:"ok",count,detail:count+" enabled, unexpired queued schedules. "+(due?"A campaign is currently due by the scheduler selector.":"No due campaign found.")+" Live dispatch "+(campaignSchedulingEnabled()?"enabled":"disabled")+". Authentication "+(schedulerSecretConfigured()?"configured":"not configured")+". Diagnostic runs: "+(diagnostic?.count||0)+"; "+(fresh?"recent connection.":diagnostic?"last connection is stale.":"no recorded connection.")+" Diagnostics never send emails.",items:[...rows.map(r=>({title:r.name,detail:audienceLabel(r.dispatch?.audience)+" · starts "+(r.dispatch?.schedule?.notBefore||"unknown")+" UTC ISO timestamp",href:root+"&item="+encodeURIComponent(r._id)})),{title:"Scheduler diagnostics",detail:diagnostic?"Last successful check: "+diagnostic.lastAt.toISOString():"No successful check recorded",href:link("scheduled")}]};
 });}
async function resendSource(){return safe("Resend delivery verification",async()=>{
 const col=await campaignTests(),[accepted,sent,delivered,latest]=await Promise.all([col.countDocuments({state:"accepted"}),col.countDocuments({"events.sent":{$exists:true}}),col.countDocuments({"events.delivered":{$exists:true}}),col.findOne({"events.delivered":{$exists:true}},{sort:{"events.delivered":-1},projection:{events:1}})]);
 return {label:"Resend delivery verification",status:"ok",count:delivered,detail:"Signing secret "+(marketingWebhookConfigured()?"configured":"missing or invalid")+". Internal tests accepted: "+accepted+"; verified sent: "+sent+"; verified delivered: "+delivered+". "+(latest?.events?.delivered?"Latest recorded delivered event: "+latest.events.delivered.toISOString()+". ":"No verified delivered event recorded. ")+"Live subscriber delivery "+(campaignDeliveryEnabled()?"enabled":"disabled")+". Recorded tests demonstrate historical connectivity, not current provider availability or every delivery event type.",items:[{title:"Webhook verification",detail:"Review signed internal test events separately from live campaign analytics.",href:link("analytics")}]};
 });}
async function performanceSource(){return safe("Live campaign performance",async()=>{
 const a=await campaignAnalytics(),t=a.totals;
 return {label:"Live campaign performance",status:"ok",count:t.delivered,detail:"Recorded delivered: "+t.delivered+"; provider accepted: "+t.accepted+"; bounced: "+t.bounced+"; complaints: "+t.complained+"; failed: "+t.failed+"; suppressed: "+t.suppressed+"; delayed: "+t.delayed+"; unresolved: "+t.uncertain+". "+(t.accepted?"Recorded delivery coverage: "+(t.delivered/t.accepted*100).toFixed(1)+"%.":"No provider-accepted live campaign records; delivery coverage unavailable.")+" Events may overlap; excludes internal tests. No open/click or inbox placement measurement.",items:a.recommendations.map(title=>({title,detail:"Rules-based recommendation from recorded outcomes.",href:link("analytics")}))};
 });}
async function focusSource(){return safe("Suggested campaign focus",async()=>{
 const plan=await hannahMarketingPlan();
 if(!plan.knowledgeAvailable)return unavailable("Suggested campaign focus");
 const items=plan.opportunities.slice(0,4).map(s=>({title:s.name,detail:s.angle+" Published offering: "+[s.shop?.name,s.business?.name].filter(Boolean).join(" / ")+". Suggested channels: "+s.channel+". Confirm scope and pricing.",href:"/admin?section=assistant&view=marketing"}));
 return {label:"Suggested campaign focus",status:plan.truncated?"partial":"ok",count:items.length,detail:"Planning ideas based on published offerings, not proven demand or engagement. Review consent, audience relevance and launch safeguards before sending.",items};
 });}
async function attentionSource(){return safe("Marketing priorities",async()=>{
 const plan=await hannahMarketingPlan();if(!plan.marketingAvailable)return unavailable("Marketing priorities");
 return {label:"Marketing priorities",status:"ok",count:plan.priorities.length,detail:"Recorded workload signals from the marketing dashboard. Review source records before acting.",items:plan.priorities.map(p=>({title:p.label,detail:p.detail,href:p.href}))};
 });}
export async function liveMarketingSources(question:MarketingQuestion):Promise<ManagementSource[]>{
 switch(question){
 case "subscribers":return [await subscriberSource()];
 case "eligible":return [await eligibleSource()];
 case "groups":return [await groupSource()];
 case "schedules":return [await scheduleSource()];
 case "resend":return [await resendSource()];
 case "campaign-performance":return [await performanceSource()];
 case "campaign-focus":return Promise.all([groupSource(),focusSource()]);
 case "marketing-attention":return Promise.all([attentionSource(),scheduleSource(),resendSource(),performanceSource()]);
 }
}
