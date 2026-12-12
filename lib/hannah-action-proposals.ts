import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,contentDrafts,type ContentDraft} from "@/lib/creative-communication";
import {newsletterCampaigns,type NewsletterCampaign} from "@/lib/creative-newsletter";
import {tasks,type ManagementTask} from "@/lib/hannah-tasks";
import {actionRoot,actionDestinations,actionLabels,directAction,validActionContent,type ActionKind,type ActionChannel,type ActionStatus,type ActionQuestion} from "@/lib/hannah-action-types";
import type {TaskArea,TaskPriority} from "@/lib/hannah-task-types";
import type {ManagementSource} from "@/lib/hannah-management-questions";
export type Proposal={_id:string;kind:ActionKind;title:string;body:string;channel:ActionChannel;area:TaskArea;priority:TaskPriority;origin:"manual"|"chat"|"live-answer";sourceQuestion:string;status:ActionStatus;revision:number;createdAt:Date;updatedAt:Date;updatedBy:string;approvedAt?:Date;approvedBy?:string;transferredAt?:Date;transferredBy?:string};
export const proposals=async()=>(await getDatabase()).collection<Proposal>("creative_hannah_action_proposals");
export function destination(p:Proposal){const root=actionDestinations[p.kind];return p.status==="transferred"?(p.kind==="task"?root+"&item="+p._id+"#task-editor":p.kind==="social"?root+"&item="+p._id+"#sales-detail":p.kind==="newsletter"?root+"&item="+p._id:root):root;}
export async function actionData(view:string){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const c=await proposals(),filter=["draft","approved","rejected","transferred"].includes(view)?{status:view as ActionStatus}:{},[rows,draft,approved,transferred,rejected]=await Promise.all([c.find(filter).sort({updatedAt:-1}).limit(201).toArray(),c.countDocuments({status:"draft"}),c.countDocuments({status:"approved"}),c.countDocuments({status:"transferred"}),c.countDocuments({status:"rejected"})]);
 return {rows:rows.slice(0,200),truncated:rows.length>200,draft,approved,transferred,rejected,owner:staff.role==="owner"};
}
export async function handoffApproved(id:string,revision:number){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")throw Error("Forbidden");
 const c=await proposals(),p=await c.findOne({_id:id,revision,status:"approved"});
 if(!p||!directAction(p.kind)||!validActionContent(p.kind,p.title,p.body,p.channel))throw Error("Invalid proposal");
 const now=new Date(),common={_id:p._id,createdAt:now,updatedAt:now,updatedBy:staff._id,revision:1,hannahProposalId:p._id};
 // Stable proposal ID and insert-only writes allow retry after interrupted transfer.
 // Do not overwrite any destination content, even if it was subsequently edited.
 if(p.kind==="task"){
  const col=await tasks(),row:ManagementTask={...common,title:p.title,description:p.body,area:p.area,priority:p.priority,status:"open",dueDate:"",objectiveId:"",sourceQuestion:p.sourceQuestion,progressNote:""};
  await col.updateOne({_id:p._id},{$setOnInsert:row},{upsert:true});
  if(!await col.findOne({_id:p._id,hannahProposalId:p._id},{projection:{_id:1}}))throw Error("Destination conflict");
 }else if(p.kind==="social"){
  const col=await contentDrafts(),row:ContentDraft={...common,channel:p.channel,title:p.title,caption:p.body,plannedDate:"",artworkUrl:"",artworkAlt:"",status:"draft",...(p.channel==="google-business"?{googleAction:"NONE" as const,googleActionUrl:""}:{})};
  await col.updateOne({_id:p._id},{$setOnInsert:row},{upsert:true});
  if(!await col.findOne({_id:p._id,hannahProposalId:p._id},{projection:{_id:1}}))throw Error("Destination conflict");
 }else if(p.kind==="newsletter"){
  const col=await newsletterCampaigns(),row:NewsletterCampaign={...common,name:p.title,subject:p.title,preheader:"",headline:p.title,body:p.body,theme:"business",artworkUrl:"",artworkAlt:"",ctaLabel:"Explore business solutions",ctaPath:"/business-solutions",selection:{groups:[],emails:[]},plannedDate:"",status:"draft"};
  await col.updateOne({_id:p._id},{$setOnInsert:row},{upsert:true});
  if(!await col.findOne({_id:p._id,hannahProposalId:p._id},{projection:{_id:1}}))throw Error("Destination conflict");
 }
 const r=await c.updateOne({_id:p._id,revision,status:"approved"},{$set:{status:"transferred",transferredAt:now,transferredBy:staff._id,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});
 return r.modifiedCount===1||!!await c.findOne({_id:p._id,status:"transferred"});
}
export async function actionAnswer(q:ActionQuestion):Promise<ManagementSource[]>{
 const status=q==="actions-review"?"draft":q==="actions-approved"?"approved":"transferred",d=await actionData(status),count=status==="draft"?d.draft:status==="approved"?d.approved:d.transferred;
 return [{label:"Action proposals · "+status,status:"ok",count,detail:"Saved management proposals, not executed business actions. Showing up to 12 matching records. Transferred means a task or unscheduled draft was created, not published or delivered.",items:d.rows.slice(0,12).map(p=>({title:p.title,detail:actionLabels[p.kind]+" · "+p.status,href:actionRoot+"&item="+p._id+"#action-editor"}))}];
}
