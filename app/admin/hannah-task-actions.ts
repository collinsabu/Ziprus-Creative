"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {memoryCollection} from "@/lib/hannah-business-memory";
import {memoryId} from "@/lib/hannah-memory-types";
import {managementQuestions} from "@/lib/hannah-management-questions";
import {taskRoot,taskAreas,taskStatuses,taskPriorities,type TaskArea,type TaskStatus,type TaskPriority} from "@/lib/hannah-task-types";
import {tasks} from "@/lib/hannah-tasks";
import {ukToday} from "@/lib/creative-finance";
const field=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)).trim():"";
function finish(id:string,status:string){revalidatePath("/admin");redirect(taskRoot+(memoryId(id)?"&item="+id:"")+"&status="+status+"#task-editor");}
function validDate(v:string){if(!v)return true;try{return /^\d{4}-\d{2}-\d{2}$/.test(v)&&v>="2000-01-01"&&v<="2100-12-31"&&new Date(v+"T12:00:00Z").toISOString().slice(0,10)===v;}catch{return false;}}
export async function saveManagementTask(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect("/admin?error=forbidden");
 const id=field(f,"id"),revision=Number(field(f,"revision")),title=field(f,"title"),description=field(f,"description"),area=field(f,"area") as TaskArea,priority=field(f,"priority") as TaskPriority,status=field(f,"status") as TaskStatus,dueDate=field(f,"dueDate"),objectiveId=field(f,"objectiveId"),progressNote=field(f,"progressNote"),sourceQuestion=field(f,"sourceQuestion");
 let result="failed";
 try{
 if(!memoryId(id)||!Number.isSafeInteger(revision)||revision<0||!title||title.length>120||description.length>2000||progressNote.length>1200||!Object.hasOwn(taskAreas,area)||!taskPriorities.includes(priority)||!taskStatuses.includes(status)||!validDate(dueDate)||!["on"].includes(field(f,"confirmed"))||!await throttle("hannah-task-write:"+staff._id))throw Error("invalid");
 if((status==="completed"||status==="blocked"||status==="cancelled")&&!progressNote){result="note-required";throw Error("note");}
 if(sourceQuestion&&!managementQuestions.some(q=>q.id===sourceQuestion))throw Error("source");
 const c=await tasks(),existing=revision?await c.findOne({_id:id,revision}):null;
 if(revision&&!existing){result="stale";throw Error("stale");}
 if(objectiveId&&(!memoryId(objectiveId)||(!await (await memoryCollection()).findOne({_id:objectiveId,kind:"objective",status:"active"})&&existing?.objectiveId!==objectiveId))){result="objective-unavailable";throw Error("objective");}
 const now=new Date(),completion=status==="completed"?{completedAt:existing?.status==="completed"&&existing.completedAt?existing.completedAt:now,completedDay:existing?.status==="completed"&&existing.completedDay?existing.completedDay:ukToday()}:{};
 const values={title,description,area,priority,status,dueDate,objectiveId,sourceQuestion:existing?.sourceQuestion||sourceQuestion,progressNote,updatedAt:now,updatedBy:staff._id,...completion};
 if(!revision){const r=await c.updateOne({_id:id},{$setOnInsert:{...values,createdAt:now,revision:1}},{upsert:true});result=r.upsertedCount?"saved":"stale";}
 else{const r=await c.updateOne({_id:id,revision},{$set:values,$inc:{revision:1},...(status!=="completed"?{$unset:{completedAt:"",completedDay:""}}:{})});result=r.modifiedCount?"saved":"stale";}
 }catch{}finish(id,result);
}
