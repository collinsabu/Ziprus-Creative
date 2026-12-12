"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {memoryId} from "@/lib/hannah-memory-types";
import {managementQuestions} from "@/lib/hannah-management-questions";
import {taskAreas,taskPriorities,type TaskArea,type TaskPriority} from "@/lib/hannah-task-types";
import {actionRoot,actionKinds,actionChannels,validActionContent,type ActionKind,type ActionChannel} from "@/lib/hannah-action-types";
import {proposals,handoffApproved} from "@/lib/hannah-action-proposals";
const value=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)).trim():"";
function finish(id:string,status:string){revalidatePath("/admin");redirect(actionRoot+(memoryId(id)?"&item="+id:"")+"&status="+status+"#action-editor");}
export async function saveActionProposal(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=value(f,"id"),revision=Number(value(f,"revision")),kind=value(f,"kind") as ActionKind,title=value(f,"title"),body=value(f,"body"),channel=(value(f,"channel")||"facebook") as ActionChannel,area=(value(f,"area")||"management") as TaskArea,priority=(value(f,"priority")||"normal") as TaskPriority,sourceQuestion=value(f,"sourceQuestion"),origin=value(f,"origin")==="chat"?"chat" as const:value(f,"origin")==="live-answer"?"live-answer" as const:"manual" as const;
 let result="failed";
 try{
 if(!memoryId(id)||!Number.isSafeInteger(revision)||revision<0||!actionKinds.includes(kind)||!actionChannels.includes(channel)||!Object.hasOwn(taskAreas,area)||!taskPriorities.includes(priority)||!validActionContent(kind,title,body,channel)||sourceQuestion&&!managementQuestions.some(q=>q.id===sourceQuestion)||f.get("confirmed")!=="on"||!await throttle("hannah-proposal-save:"+staff._id))throw Error("invalid");
 const c=await proposals(),now=new Date(),values={kind,title,body,channel,area,priority,updatedAt:now,updatedBy:staff._id};
 if(!revision){const r=await c.updateOne({_id:id},{$setOnInsert:{...values,origin,sourceQuestion,status:"draft",revision:1,createdAt:now}},{upsert:true});result=r.upsertedCount?"saved":"stale";}
 else{const r=await c.updateOne({_id:id,revision,status:"draft"},{$set:values,$inc:{revision:1}});result=r.modifiedCount?"saved":"stale";}
 }catch{}finish(id,result);
}
export async function reviewActionProposal(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect("/admin?error=forbidden");
 const id=value(f,"id"),revision=Number(value(f,"revision")),mode=value(f,"mode");let result="failed";
 try{
 if(!memoryId(id)||!Number.isSafeInteger(revision)||revision<1||f.get("confirmed")!=="on"||!await throttle("hannah-proposal-review:"+staff._id))throw Error("invalid");
 const c=await proposals(),now=new Date();
 if(mode==="approve"||mode==="reject"){
 const r=await c.updateOne({_id:id,revision,status:"draft"},{$set:{status:mode==="approve"?"approved":"rejected",updatedAt:now,updatedBy:staff._id,...(mode==="approve"?{approvedAt:now,approvedBy:staff._id}:{})},$inc:{revision:1}});result=r.modifiedCount?(mode==="approve"?"approved":"rejected"):"stale";
 }else if(mode==="transfer")result=await handoffApproved(id,revision)?"transferred":"stale";
 }catch{}finish(id,result);
}
