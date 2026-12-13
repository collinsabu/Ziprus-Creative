"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {staffCollection} from "@/lib/cms-auth";
import {quotations,resolveSource,validProjectId} from "@/lib/customer-projects";
import {jobs,jobStaff,canManageJobs,jobStatuses,jobKinds,validDueDate,isJobClosed,type Job,type JobStatus} from "@/lib/creative-jobs";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(id:string,ok:boolean){revalidatePath("/admin");revalidatePath("/account/projects");redirect("/admin?section=jobs"+(validProjectId(id)?"&job="+encodeURIComponent(id):"")+"&"+(ok?"notice=job-saved":"error=job"));}
export async function createJob(f:FormData){
 const s=await jobStaff();if(!s||!canManageJobs(s))redirect("/admin?error=forbidden");
 const id=val(f,"quoteId");let ok=false;
 try{if(validProjectId(id)){
  const q=await (await quotations()).findOne({_id:id,status:"accepted"});
  if(q){const source=await resolveSource(q.sourceKey);
   if(source&&source.customerId===q.customerId){
    const col=await jobs();const now=new Date();
    const row:Job={_id:q._id,reference:"ZC-J-"+q._id.toUpperCase(),quoteReference:q.reference,sourceKey:q.sourceKey,sourceReference:q.sourceReference,customerId:q.customerId,customerName:source.customerName,title:q.title,scope:q.scope,totalPence:q.totalPence,kind:"Other",status:"planned",assigneeId:"",dueDate:"",tasks:[],internalNotes:"",customerUpdate:"Your project has been created. Our team will confirm the next steps.",createdAt:now,updatedAt:now,updatedBy:s._id,revision:1};
    await col.updateOne({_id:id},{$setOnInsert:row},{upsert:true});ok=true;
   }
  }
 }}catch{console.error("Job creation failed");}
 back(id,ok);
}
export async function saveJob(f:FormData){
 const s=await jobStaff();if(!s)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),mode=val(f,"mode");let ok=false;
 try{if(validProjectId(id)&&Number.isInteger(revision)&&revision>0){
  const col=await jobs();const j=await col.findOne({_id:id,revision});const manage=canManageJobs(s);
  if(j&&(manage||j.assigneeId===s._id)&&!isJobClosed(j)){
   const filter={_id:id,revision,...(!manage?{assigneeId:s._id}:{})};const now=new Date();
   if(mode==="details"&&manage){
    const kind=val(f,"kind") as Job["kind"],status=val(f,"status") as JobStatus,assigneeId=val(f,"assignee"),dueDate=val(f,"dueDate"),internalNotes=val(f,"internalNotes"),customerUpdate=val(f,"customerUpdate");
    const assignee=assigneeId?await (await staffCollection()).findOne({_id:assigneeId,active:true,mustChange:false,role:{$in:["owner","manager","sales","operations"]}},{projection:{_id:1}}):null;
    if(jobKinds.includes(kind)&&jobStatuses.includes(status)&&validDueDate(dueDate)&&internalNotes.length<=5000&&customerUpdate.length<=2000&&(!assigneeId||assignee||assigneeId===j.assigneeId)&&(status!=="completed"||j.tasks.every(t=>t.done))&&(!["completed","cancelled"].includes(status)||f.get("confirmClose")==="on")){
     const r=await col.updateOne({...filter,...(["cancelled","completed"].includes(status)?{stripeLiveLocked:{$ne:true}}:{})},{$set:{kind,status,assigneeId,dueDate,internalNotes,customerUpdate,updatedAt:now,updatedBy:s._id,...(status==="completed"?{completedAt:now}:{})},$inc:{revision:1}});ok=r.modifiedCount===1;
    }
   }else if(mode==="add-task"&&manage&&j.tasks.length<100){
    const title=val(f,"title");if(title&&title.length<=180){const r=await col.updateOne(filter,{$push:{tasks:{id:randomUUID(),title,done:false}},$set:{updatedAt:now,updatedBy:s._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
   }else if(mode==="toggle-task"){
    const taskId=val(f,"taskId"),task=j.tasks.find(t=>t.id===taskId);
    if(task){const tasks=j.tasks.map(t=>t.id!==taskId?t:t.done?{id:t.id,title:t.title,done:false}:{...t,done:true,completedAt:now,completedBy:s._id});const r=await col.updateOne(filter,{$set:{tasks,updatedAt:now,updatedBy:s._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
   }
  }
 }}catch{console.error("Job update failed");}
 back(id,ok);
}
