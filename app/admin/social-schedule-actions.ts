"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff,contentDrafts} from "@/lib/creative-communication";
import {socialScheduleEnabled,ukScheduleTime} from "@/lib/creative-social-scheduler";
import {socialPublishIssue} from "@/lib/creative-social-publish";
import {metaStatus} from "@/lib/creative-meta";
import {facebookStatus} from "@/lib/creative-facebook";
import {validProjectId} from "@/lib/customer-projects";
export async function changeSocialSchedule(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=String(f.get("id")||""),revision=Number(f.get("revision")),mode=String(f.get("mode")||"");
 let notice="";
 try{
  if(validProjectId(id)&&Number.isInteger(revision)&&revision>0){
   const col=await contentDrafts(),now=new Date();
   if(mode==="cancel"){
    const r=await col.updateOne({_id:id,revision,status:"scheduled"},{$set:{status:"planned",updatedAt:now,updatedBy:staff._id},$unset:{schedule:"",publicationIssue:""},$inc:{revision:1}});
    if(r.modifiedCount===1)notice="social-schedule-cancelled";
   }else if(mode==="schedule"&&socialScheduleEnabled()){
    const d=await col.findOne({_id:id,revision,status:{$in:["draft","planned"]}});
    if(d&&!socialPublishIssue(d)){
     const at=ukScheduleTime(d.plannedDate,d.plannedTime||"");
     const connection=d.channel==="facebook"?await facebookStatus():await metaStatus();
     if(at&&at.getTime()>now.getTime()+60000&&at.getTime()<=now.getTime()+90*86400000&&connection.record?.status==="verified"){
      const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:{status:"scheduled",schedule:{at,expiresAt:new Date(at.getTime()+2*3600000),by:staff._id,createdAt:now},updatedAt:now,updatedBy:staff._id},$unset:{publicationIssue:""},$inc:{revision:1}});
      if(r.modifiedCount===1)notice="social-scheduled";
     }
    }
   }
  }
 }catch{}
 revalidatePath("/admin");
 redirect("/admin?section=communication&view=social"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+(notice?"&notice="+notice:"&error=social-schedule")+"&notification="+randomUUID()+"#sales-detail");
}
