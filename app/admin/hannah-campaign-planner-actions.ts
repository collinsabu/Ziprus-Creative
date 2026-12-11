"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {validProjectId} from "@/lib/customer-projects";
import {publishedKnowledge} from "@/lib/hannah-knowledge";
import {ukToday} from "@/lib/creative-finance";
import {shiftDay} from "@/lib/creative-marketing-performance";
import {campaignChannels,audiences,goals,buildCampaignItems,plans,sourceFingerprint,currentCampaignSource,campaignHandoff,handoffSupported,type CampaignPlan,type CampaignChannel} from "@/lib/hannah-campaign-planner";
const root="/admin?section=communication&view=overview&kind=campaign-planner";
const value=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)).trim():"";
function back(id:string,status:string){revalidatePath("/admin");redirect(root+(validProjectId(id)?"&item="+id:"")+"&status="+status+"#campaign-plan");}
function validDate(s:string){try{return /^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s+"T12:00:00Z").toISOString().slice(0,10)===s;}catch{return false;}}
export async function createCampaignPlan(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=value(f,"id"),name=value(f,"name"),path=value(f,"path"),audience=audiences.find(v=>v===value(f,"audience")),goal=goals.find(v=>v===value(f,"goal")),start=value(f,"start"),duration=value(f,"duration")==="30"?30:7;
 const chosen=[...new Set(f.getAll("channels").map(String))].filter((v):v is CampaignChannel=>campaignChannels.some(c=>c===v));let result="failed";
 try{
 if(!validProjectId(id)||!name||name.length>120||!audience||!goal||!validDate(start)||start<ukToday()||start>shiftDay(ukToday(),90)||!chosen.length||chosen.length>6||!await throttle("hannah-campaign-create:"+staff._id))throw Error("invalid");
 const source=(await publishedKnowledge()).records.find(v=>v.path===path);if(!source)throw Error("source");
 const now=new Date(),row:CampaignPlan={_id:id,name,audience,goal,start,duration,source,fingerprint:sourceFingerprint(source),items:buildCampaignItems(source,chosen,start,duration),status:"draft",revision:1,createdAt:now,updatedAt:now,updatedBy:staff._id};
 const r=await (await plans()).updateOne({_id:id},{$setOnInsert:row},{upsert:true});result=r.upsertedCount?"created":"exists";
 }catch{}back(id,result);
}
export async function editCampaignItem(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=value(f,"id"),itemId=value(f,"itemId"),revision=Number(value(f,"revision")),title=value(f,"title"),copy=value(f,"copy"),asset=value(f,"asset"),date=value(f,"date");let result="failed";
 try{
 if(!validProjectId(id)||!validProjectId(itemId)||!Number.isSafeInteger(revision)||revision<1||!title||title.length>120||!copy||copy.length>3000||asset.length>500||!validDate(date)||!await throttle("hannah-campaign-edit:"+staff._id))throw Error("invalid");
 const c=await plans(),p=await c.findOne({_id:id,revision,status:"draft"}),item=p?.items.find(i=>i.id===itemId);if(!p||!item||date<p.start||date>shiftDay(p.start,p.duration-1)){result="stale";throw Error("invalid");}
 const max=item.channel==="pinterest"?500:item.channel==="google-business"?1500:item.channel==="tiktok"?2200:3000;
 if(copy.length>max||item.channel==="pinterest"&&title.length>100||item.channel==="newsletter"&&/[\r\n]/.test(title))throw Error("length");
 const r=await c.updateOne({_id:id,revision,status:"draft","items.id":itemId},{$set:{"items.$.title":title,"items.$.copy":copy,"items.$.asset":asset,"items.$.date":date,updatedAt:new Date(),updatedBy:staff._id},$inc:{revision:1}});result=r.modifiedCount?"saved":"stale";
 }catch{}back(id,result);
}
export async function reviewCampaignPlan(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect("/admin?error=forbidden");
 const id=value(f,"id"),revision=Number(value(f,"revision")),mode=value(f,"mode"),itemId=value(f,"itemId");let result="failed";
 try{
 if(!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1||f.get("confirmed")!=="on"||!await throttle("hannah-campaign-review:"+staff._id))throw Error("invalid");
 const c=await plans(),p=await c.findOne({_id:id,revision});if(!p){result="stale";throw Error("stale");}
 if(p.status==="draft"&&(mode==="approve"||mode==="reject")){
 if(mode==="approve"&&!await currentCampaignSource(p)){result="source-changed";throw Error("changed");}
 const now=new Date(),r=await c.updateOne({_id:id,revision,status:"draft"},{$set:{status:mode==="approve"?"approved":"rejected",updatedAt:now,updatedBy:staff._id,...(mode==="approve"?{approvedAt:now,approvedBy:staff._id}:{})},$inc:{revision:1}});result=r.modifiedCount?(mode==="approve"?"approved":"rejected"):"stale";
 }else if(mode==="handoff"&&p.status==="approved"){
 if(!await currentCampaignSource(p)){result="source-changed";throw Error("changed");}
 const item=p.items.find(i=>i.id===itemId);if(!item||!handoffSupported(item.channel))throw Error("invalid");
 if(!item.handoffAt){
 await campaignHandoff(p,item,staff._id);
 await c.updateOne({_id:id,status:"approved","items.id":itemId},{$set:{"items.$.handoffAt":new Date(),updatedAt:new Date(),updatedBy:staff._id},$inc:{revision:1}});
 }
 result="handed-off";
 }
 }catch{}back(id,result);
}
