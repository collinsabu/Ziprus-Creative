"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {newsletterCampaigns} from "@/lib/creative-newsletter";
import {eligibleAudienceCount} from "@/lib/marketing-contacts";
import {parseCampaignAudience} from "@/lib/marketing-contact-types";
import {newsletterRenderCheck,renderNewsletterTest} from "@/lib/newsletter-render";
import {validProjectId} from "@/lib/customer-projects";
export async function reviewNewsletter(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=String(f.get("id")||""),revision=Number(f.get("revision")),mode=String(f.get("mode")||"");let ok=false;
 try{if(validProjectId(id)&&Number.isSafeInteger(revision)&&revision>0){
 const col=await newsletterCampaigns(),c=await col.findOne({_id:id,revision}),now=new Date();
 if(c&&mode==="render-test"&&c.status!=="archived"){
 const rendered=renderNewsletterTest(c);
 if(rendered.html.length>0&&rendered.text.length>0){const r=await col.updateOne({_id:id,revision,status:c.status},{$push:{history:{$each:[{kind:"render-tested",at:now,by:staff._id,revision,note:"Internal HTML and plain text rendered; no email sent."}],$slice:-100}}});ok=r.modifiedCount===1;}
 }else if(c&&mode==="hold"&&["draft","planned"].includes(c.status)&&f.get("confirmed")==="on"&&!newsletterRenderCheck(c).length){
 const audience=parseCampaignAudience(c.audience??"all");if(!audience)throw Error("Invalid audience");
 const count=await eligibleAudienceCount(audience),cap=Number(f.get("maxRecipients")),tested=c.history?.some(h=>h.kind==="render-tested"&&h.revision===revision);
 if(tested&&Number.isInteger(cap)&&cap>=1&&cap<=1000){
 const r=await col.updateOne({_id:id,revision,status:c.status},{$set:{status:"reviewed-held",review:{audience,revision:revision+1,eligibleAtReview:count,reviewedAt:now,reviewedBy:staff._id,maxRecipients:cap,mode:"held"},updatedAt:now,updatedBy:staff._id},$inc:{revision:1},$push:{history:{$each:[{kind:"reviewed",at:now,by:staff._id,revision:revision+1,eligibleCount:count,note:"Content reviewed; held for configuration. Not approved for transmission."}],$slice:-100}}});ok=r.modifiedCount===1;
 }
 }else if(c&&mode==="return"&&c.status==="reviewed-held"&&f.get("confirmed")==="on"){
 const r=await col.updateOne({_id:id,revision,status:"reviewed-held",dispatch:{$exists:false}},{$set:{status:c.plannedDate?"planned":"draft",updatedAt:now,updatedBy:staff._id},$unset:{review:""},$inc:{revision:1},$push:{history:{$each:[{kind:"returned",at:now,by:staff._id,revision:revision+1,note:"Returned to draft; previous review no longer applies."}],$slice:-100}}});ok=r.modifiedCount===1;
 }
 }}catch{console.error("Newsletter preparation action failed");}
 revalidatePath("/admin");redirect("/admin?section=communication&view=campaigns"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=newsletter-review-saved":"error=newsletter-review"));
}
