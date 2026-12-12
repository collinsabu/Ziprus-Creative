import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {memoryId,memorySensitive,memoryLabels,type MemoryKind,type MemoryPreview} from "@/lib/hannah-memory-types";
import type {ManagementSource} from "@/lib/hannah-management-questions";
export type BusinessMemory={_id:string;kind:MemoryKind;title:string;body:string;shareable:boolean;status:"active"|"archived";revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export const memoryCollection=async()=>(await getDatabase()).collection<BusinessMemory>("creative_hannah_business_memory");
export async function readMemory(){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const c=await memoryCollection(),[rows,active,archived]=await Promise.all([c.find({}).sort({updatedAt:-1}).limit(201).toArray(),c.countDocuments({status:"active"}),c.countDocuments({status:"archived"})]);
 return {rows:rows.slice(0,200),active,archived,truncated:rows.length>200,owner:staff.role==="owner"};
}
export async function memoryPreviews():Promise<MemoryPreview[]>{
 if(!await communicationStaff())throw Error("Forbidden");
 const rows=await (await memoryCollection()).find({status:"active",shareable:true}).sort({updatedAt:-1}).limit(50).toArray();
 return rows.filter(v=>!memorySensitive(v.title+" "+v.body)).map(v=>({id:v._id,revision:v.revision,title:v.title,body:v.body,kind:v.kind,updated:v.updatedAt.toISOString()}));
}
export async function approvedMemorySelection(value:unknown){
 if(!await communicationStaff())throw Error("Forbidden");
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid memory selection");
 const v=value as {id?:unknown;revision?:unknown};
 if(!memoryId(v.id)||typeof v.revision!=="number"||!Number.isSafeInteger(v.revision)||v.revision<1)throw Error("Invalid memory selection");
 const row=await (await memoryCollection()).findOne({_id:v.id,revision:v.revision,status:"active",shareable:true});
 if(!row||memorySensitive(row.title+" "+row.body))throw Error("Memory changed or is unavailable");
 return {title:row.title,category:memoryLabels[row.kind],body:row.body,updated:row.updatedAt.toISOString(),source:"Owner-maintained business guidance; not live metrics or permission to execute actions."};
}
export async function memoryAnswer(kind?:MemoryKind):Promise<ManagementSource[]>{
 if(!await communicationStaff())throw Error("Forbidden");
 const c=await memoryCollection(),filter={status:"active" as const,...(kind?{kind}:{})},[count,rows]=await Promise.all([c.countDocuments(filter),c.find(filter).sort({updatedAt:-1}).limit(12).toArray()]);
 return [{label:kind?memoryLabels[kind]+"s":"Saved business memory",status:"ok",count,detail:"Owner-maintained notes, not measured results. "+(count>12?"Showing 12 most recently updated of "+count+". ":"")+(count?"Review date and relevance before relying on a note.":"No notes saved in this category yet."),items:rows.map(v=>({title:v.title,detail:memoryLabels[v.kind]+" · Updated "+v.updatedAt.toLocaleDateString("en-GB",{timeZone:"Europe/London"})+" UK\n"+v.body,href:"/admin?section=assistant&view=memory&item="+v._id+"#memory-record"}))}];
}
