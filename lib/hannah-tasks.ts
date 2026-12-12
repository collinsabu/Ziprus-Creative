import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {ukToday} from "@/lib/creative-finance";
import {memoryCollection} from "@/lib/hannah-business-memory";
import {taskRoot,taskStatusLabels,taskAreas,type TaskQuestion,type TaskStatus,type TaskArea,type TaskPriority} from "@/lib/hannah-task-types";
import type {Filter} from "mongodb";
import type {ManagementSource} from "@/lib/hannah-management-questions";
export type ManagementTask={hannahProposalId?:string;_id:string;title:string;description:string;area:TaskArea;priority:TaskPriority;status:TaskStatus;dueDate:string;objectiveId:string;sourceQuestion:string;progressNote:string;revision:number;createdAt:Date;updatedAt:Date;updatedBy:string;completedAt?:Date;completedDay?:string};
export const tasks=async()=>(await getDatabase()).collection<ManagementTask>("creative_hannah_management_tasks");
export const taskDay=(date:string,days:number)=>new Date(Date.parse(date+"T12:00:00Z")+days*86400000).toISOString().slice(0,10);
const active:Filter<ManagementTask>={status:{$in:["open","in-progress","blocked"]}};
export function taskFilter(view:string,today=ukToday()):Filter<ManagementTask>{
 if(view==="today")return {...active,dueDate:today};
 if(view==="overdue")return {...active,dueDate:{$ne:"",$lt:today}};
 if(view==="week")return {...active,dueDate:{$gte:today,$lte:taskDay(today,6)}};
 if(view==="blocked")return {status:"blocked"};
 if(view==="completed")return {status:"completed",completedDay:{$gte:taskDay(today,-6),$lte:today}};
 if(view==="all")return {};
 return active;
}
export async function taskCounts(){
 if(!await communicationStaff())throw Error("Forbidden");
 const c=await tasks(),today=ukToday(),[open,due,overdue,blocked,completed]=await Promise.all(["open","today","overdue","blocked","completed"].map(k=>c.countDocuments(taskFilter(k,today))));
 return {today,open,due,overdue,blocked,completed};
}
export async function taskObjectives(){
 if(!await communicationStaff())throw Error("Forbidden");
 return (await memoryCollection()).find({kind:"objective",status:"active"}).sort({updatedAt:-1}).limit(200).toArray();
}
export async function objectiveProgress(){
 const objectives=await taskObjectives(),c=await tasks(),rows=await c.aggregate<{_id:{objectiveId:string;status:TaskStatus};count:number}>([{$match:{objectiveId:{$in:objectives.map(o=>o._id)}}},{$group:{_id:{objectiveId:"$objectiveId",status:"$status"},count:{$sum:1}}}]).toArray();
 return objectives.map(o=>{const match=rows.filter(r=>r._id.objectiveId===o._id),completed=match.filter(r=>r._id.status==="completed").reduce((n,r)=>n+r.count,0),total=match.filter(r=>r._id.status!=="cancelled").reduce((n,r)=>n+r.count,0);return {id:o._id,title:o.title,completed,total};});
}
export async function taskAnswer(q:TaskQuestion):Promise<ManagementSource[]>{
 if(!await communicationStaff())throw Error("Forbidden");
 if(q==="tasks-objectives"){
  const rows=await objectiveProgress();
  return [{label:"Task progress by active objective",status:"ok",detail:"Completed tasks versus non-cancelled linked tasks. This is not proof that an objective or sales target has been achieved. Up to 200 active objectives, showing 12.",count:rows.length,items:rows.slice(0,12).map(r=>({title:r.title,detail:r.total?r.completed+" of "+r.total+" linked tasks completed":"No linked tasks",href:taskRoot+"&category=all"}))}];
 }
 const view=q.slice(6),c=await tasks(),today=ukToday(),filter=taskFilter(view,today),[count,rows]=await Promise.all([c.countDocuments(filter),c.find(filter).sort({dueDate:1,updatedAt:-1}).limit(12).toArray()]);
 return [{label:"Management tasks · "+view,status:"ok",count,detail:"UK date "+today+". Showing up to 12 matching records. Completion is a recorded management status, not independent evidence of business outcomes.",items:rows.map(t=>({title:t.title,detail:taskAreas[t.area]+" · "+taskStatusLabels[t.status]+" · "+t.priority+" priority · "+(t.dueDate?"Due "+t.dueDate:"No deadline")+(t.progressNote?"\n"+t.progressNote:""),href:taskRoot+"&item="+t._id+"#task-editor"}))}];
}
