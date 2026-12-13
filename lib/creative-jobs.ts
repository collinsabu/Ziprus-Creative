import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {currentStaff,type Staff} from "@/lib/cms-auth";
export const jobStatuses=["planned","in-progress","awaiting-approval","on-hold","ready","completed","cancelled"] as const;
export type JobStatus=typeof jobStatuses[number];
export const jobLabels:Record<JobStatus,string>={planned:"Planned","in-progress":"In progress","awaiting-approval":"Awaiting approval","on-hold":"On hold",ready:"Ready for delivery",completed:"Completed",cancelled:"Cancelled"};
export const jobKinds=["Print & merchandise","Graphic design","Website development","Software & automation","Digital marketing","Other"] as const;
export type JobTask={id:string;title:string;done:boolean;completedAt?:Date;completedBy?:string};
export type Job={_id:string;reference:string;quoteReference:string;sourceKey:string;sourceReference:string;customerId:string;customerName:string;title:string;scope:string;totalPence:number;kind:typeof jobKinds[number];status:JobStatus;assigneeId:string;dueDate:string;tasks:JobTask[];internalNotes:string;customerUpdate:string;createdAt:Date;updatedAt:Date;updatedBy:string;revision:number;completedAt?:Date;stripeLiveLocked?:boolean};
export async function jobs(){return (await getDatabase()).collection<Job>("creative_jobs");}
export const canManageJobs=(s:Staff|null)=>!!s&&!s.mustChange&&["owner","manager","sales"].includes(s.role);
export const canViewJobs=(s:Staff|null)=>canManageJobs(s)||!!s&&!s.mustChange&&s.role==="operations";
export async function jobStaff(){const s=await currentStaff();return canViewJobs(s)?s:null;}
export const isJobClosed=(j:Job)=>j.status==="completed"||j.status==="cancelled";
export function validDueDate(s:string){if(!s)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
export function overdue(j:Job){const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const get=(type:string)=>parts.find(p=>p.type===type)?.value||"";const today=get("year")+"-"+get("month")+"-"+get("day");return !isJobClosed(j)&&!!j.dueDate&&j.dueDate<today;}
