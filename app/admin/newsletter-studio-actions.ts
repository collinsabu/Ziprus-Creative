"use server";
import {redirect} from "next/navigation";
import {randomUUID} from "node:crypto";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {newsletterCampaigns,newsletterDesigns,type NewsletterCampaign} from "@/lib/creative-newsletter";
import {validProjectId} from "@/lib/customer-projects";
import {throttle} from "@/lib/cms-auth";
import {studioContent,parseSelection,resolveSelection,ukScheduleTime} from "@/lib/newsletter-studio";
import {audienceHash,campaignManualLiveEnabled} from "@/lib/marketing-campaign-delivery";
import {quickLaunchCampaign} from "@/lib/marketing-quick-launch";
import {campaignSchedulingEnabled,scheduleWindow} from "@/lib/marketing-campaign-scheduler";
import {newsletterRenderCheck} from "@/lib/newsletter-render";
export type StudioResult={status:string;message?:string};
const root="/admin?section=communication&view=campaigns";
export async function saveEmailDesign(_prev:StudioResult,f:FormData):Promise<StudioResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const id=String(f.get("id")||""),rev=Number(f.get("revision")),name=String(f.get("name")||"").trim(),content=studioContent(f);
 if(!validProjectId(id)||!Number.isSafeInteger(rev)||rev<0||!name||name.length>120||!content)return {status:"invalid",message:"Check the design name and required content."};
 try{if(!await throttle("newsletter-design:"+staff._id))return {status:"limited"};const col=await newsletterDesigns(),data={...content,name,updatedAt:new Date(),updatedBy:staff._id};
 if(rev===0)await col.insertOne({_id:id,revision:1,...data});else if(!(await col.updateOne({_id:id,revision:rev},{$set:data,$inc:{revision:1}})).modifiedCount)return {status:"changed",message:"This design changed. Reopen it before editing."};
 }catch{return {status:"unavailable",message:"Could not confirm save. Check the design library before retrying."};}
 revalidatePath("/admin");redirect(root+"&kind=designs&notice=design-saved&notification="+randomUUID());
}
export async function submitCampaignStudio(_prev:StudioResult,f:FormData):Promise<StudioResult>{
 const staff=await communicationStaff();if(!staff)return {status:"forbidden"};
 const id=String(f.get("id")||""),rev=Number(f.get("revision")),name=String(f.get("name")||"").trim(),content=studioContent(f),selection=parseSelection(f),intent=String(f.get("intent")||"draft"),mode=String(f.get("sendMode")||"now");
 if(!validProjectId(id)||!Number.isSafeInteger(rev)||rev<0||!name||name.length>120||!content||!selection||!["draft","launch"].includes(intent)||!["now","schedule"].includes(mode))return {status:"invalid",message:"Check the campaign details."};
 const launching=intent==="launch";
 if(launching&&(staff.role!=="owner"||f.get("confirmed")!=="on"||!campaignManualLiveEnabled()||!campaignSchedulingEnabled()))return {status:"disabled",message:"Sending requires owner approval and the live scheduler."};
 const start=mode==="schedule"?ukScheduleTime(String(f.get("start")||"")):"";
 if(launching&&mode==="schedule"&&(!start||!scheduleWindow(start,new Date(new Date(start+":00Z").getTime()+7*86400000).toISOString().slice(0,16))))return {status:"invalid-window",message:"Choose an unambiguous UK time at least one minute ahead and within 30 days."};
 let outcome="draft";
 try{
 if(!await throttle("newsletter-studio:"+staff._id))return {status:"limited"};
 const now=new Date(),col=await newsletterCampaigns(),audience=selection.groups.length===1&&!selection.emails.length?selection.groups[0]:"all";
 const data={...content,name,selection,audience,plannedDate:"",status:"draft" as const,updatedAt:now,updatedBy:staff._id};
 const candidate:NewsletterCampaign={_id:id,...data,revision:rev+1,createdAt:now};
 if(newsletterRenderCheck(candidate).length)return {status:"invalid",message:"Check the design content."};
 let hash="";
 if(launching){const current=await resolveSelection(selection);const displayed=[...new Set(f.getAll("reviewEmails").map(String))].sort();if(!current.length||current.length>1000||audienceHash(current)!==audienceHash(displayed))return {status:"changed",message:"The recipient list changed or exceeds 1,000. Reload and review the current list."};hash=audienceHash(current);}
 if(rev===0)await col.insertOne(candidate);
 else{const r=await col.updateOne({_id:id,revision:rev,status:{$in:["draft","planned","reviewed-held"]},dispatch:{$exists:false}},{$set:data,$unset:{review:""},$inc:{revision:1}});if(!r.modifiedCount)return {status:"changed",message:"This campaign changed or was already approved. Reopen it."};}
 if(launching)outcome=await quickLaunchCampaign(candidate,staff._id,hash,mode as "now"|"schedule",start||"");
 }catch{return {status:"unavailable",message:"Could not confirm the result. Open Campaigns before retrying."};}
 revalidatePath("/admin");redirect(root+"&item="+encodeURIComponent(id)+"&"+(["draft","started","scheduled","queued","started-skipped","uncertain"].includes(outcome)?"notice="+encodeURIComponent("campaign-"+outcome):"error=campaign-launch")+"&notification="+randomUUID()+"#sales-detail");
}
// A future, untouched schedule can safely return to draft. No accepted or in-flight recipient may be reset.
export async function editScheduledCampaign(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect(root);
 const id=String(f.get("id")||""),revision=Number(f.get("revision"));let ok=false;
 if(validProjectId(id)&&Number.isSafeInteger(revision)&&f.get("confirmed")==="on"){
 const now=new Date(),r=await (await newsletterCampaigns()).updateOne({_id:id,revision,"dispatch.live":true,"dispatch.state":"queued","dispatch.schedule.notBefore":{$gt:now.toISOString()},"dispatch.recipients":{$not:{$elemMatch:{state:{$ne:"queued"}}}}},{$set:{status:"draft",updatedAt:now,updatedBy:staff._id},$unset:{dispatch:"",review:""},$inc:{revision:1},$push:{history:{$each:[{kind:"returned",at:now,by:staff._id,revision:revision+1,note:"Future untouched schedule cancelled for editing."}],$slice:-100}}});ok=!!r.modifiedCount;
 }
 revalidatePath("/admin");redirect(root+"&item="+encodeURIComponent(id)+"&"+(ok?"notice=campaign-editing":"error=campaign-edit-blocked")+"&notification="+randomUUID()+"#sales-detail");
}
