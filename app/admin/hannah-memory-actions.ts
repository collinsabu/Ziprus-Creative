"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {memoryCollection} from "@/lib/hannah-business-memory";
import {memoryId,memoryKind,memorySensitive} from "@/lib/hannah-memory-types";
const root="/admin?section=assistant&view=memory";
const field=(f:FormData,k:string)=>typeof f.get(k)==="string"?String(f.get(k)).trim():"";
function finish(id:string,result:string){revalidatePath("/admin");redirect(root+(memoryId(id)?"&item="+id:"")+"&status="+result+"#memory-record");}
export async function saveMemory(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect("/admin?error=forbidden");
 const id=field(f,"id"),revision=Number(field(f,"revision")),title=field(f,"title"),body=field(f,"body"),kind=field(f,"kind"),shareable=f.get("shareable")==="on";let result="failed";
 try{
 if(!memoryId(id)||!Number.isSafeInteger(revision)||revision<0||!memoryKind(kind)||!title||title.length>120||!body||body.length>1200||f.get("confirmed")!=="on"||!await throttle("hannah-memory-write:"+staff._id))throw Error("invalid");
 if(shareable&&memorySensitive(title+" "+body)){result="sensitive";throw Error("private");}
 const c=await memoryCollection(),now=new Date();
 if(revision===0){const r=await c.updateOne({_id:id},{$setOnInsert:{title,body,kind,shareable,status:"active",revision:1,createdAt:now,updatedAt:now,updatedBy:staff._id}},{upsert:true});result=r.upsertedCount?"saved":"stale";}
 else{const r=await c.updateOne({_id:id,revision,status:"active"},{$set:{title,body,kind,shareable,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});result=r.modifiedCount?"saved":"stale";}
 }catch{}finish(id,result);
}
export async function manageMemory(f:FormData){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")redirect("/admin?error=forbidden");
 const id=field(f,"id"),revision=Number(field(f,"revision")),mode=field(f,"mode");let result="failed";
 try{
 if(!memoryId(id)||!Number.isSafeInteger(revision)||revision<1||f.get("confirmed")!=="on"||!await throttle("hannah-memory-write:"+staff._id))throw Error("invalid");
 const c=await memoryCollection(),now=new Date();
 if(mode==="archive"||mode==="restore"){const r=await c.updateOne({_id:id,revision,status:mode==="archive"?"active":"archived"},{$set:{status:mode==="archive"?"archived":"active",shareable:false,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});result=r.modifiedCount?(mode==="archive"?"archived":"restored"):"stale";}
 else if(mode==="delete"){const r=await c.deleteOne({_id:id,revision,status:"archived"});result=r.deletedCount?"deleted":"stale";}
 }catch{}finish(result==="deleted"?"":id,result);
}
