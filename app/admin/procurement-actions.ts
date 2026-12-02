"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {validProjectId} from "@/lib/customer-projects";
import {jobs,isJobClosed,validDueDate} from "@/lib/creative-jobs";
import {suppliers,purchases,procurementStaff,supplierKinds,purchaseStatuses,transitions,purchaseClosed,parseSupplierCost,type Supplier,type PurchaseStatus,type Purchase} from "@/lib/creative-procurement";
const v=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(section:string,ok:boolean,job="",item=""){revalidatePath("/admin");redirect("/admin?section="+section+(validProjectId(job)?"&job="+encodeURIComponent(job):"")+(validProjectId(item)?"&item="+encodeURIComponent(item):"")+"&"+(ok?"notice=procurement-saved":"error=procurement"));}
export async function saveSupplier(f:FormData){
 const s=await procurementStaff();if(!s)redirect("/admin?error=forbidden");const id=v(f,"id"),revision=Number(v(f,"revision"));let ok=false;
 try{const name=v(f,"name"),kind=v(f,"kind") as Supplier["kind"],contact=v(f,"contact"),email=v(f,"email"),phone=v(f,"phone"),website=v(f,"website"),notes=v(f,"notes"),active=f.get("active")==="on";
 let webOk=!website;try{const u=new URL(website);webOk=["http:","https:"].includes(u.protocol)&&!u.username&&!u.password;}catch{}
 if(validProjectId(id)&&Number.isInteger(revision)&&revision>=0&&name.length>0&&name.length<=150&&supplierKinds.includes(kind)&&contact.length<=150&&email.length<=254&&(!email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))&&phone.length<=40&&website.length<=400&&webOk&&notes.length<=3000){
 const col=await suppliers(),now=new Date(),data={name,kind,contact,email,phone,website,notes,active,updatedAt:now,updatedBy:s._id};
 if(revision===0){const r=await col.updateOne({_id:id},{$setOnInsert:{_id:id,...data,createdAt:now,revision:1}},{upsert:true});ok=r.upsertedCount===1||r.matchedCount===1;}
 else{const r=await col.updateOne({_id:id,revision},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }}catch{console.error("Supplier save failed");}back("suppliers",ok,"",id);
}
export async function savePurchase(f:FormData){
 const s=await procurementStaff();if(!s)redirect("/admin?error=forbidden");
 const id=v(f,"id"),revision=Number(v(f,"revision")),jobId=v(f,"jobId");let ok=false;
 try{const supplierId=v(f,"supplier"),description=v(f,"description"),status=v(f,"status") as PurchaseStatus,cost=v(f,"cost"),costPence=cost?parseSupplierCost(cost):null,dueDate=v(f,"dueDate"),supplierReference=v(f,"supplierReference"),tracking=v(f,"tracking"),notes=v(f,"notes");
 if(validProjectId(id)&&validProjectId(jobId)&&Number.isInteger(revision)&&revision>=0&&description.length>0&&description.length<=2000&&purchaseStatuses.includes(status)&&(!cost||costPence!==null)&&validDueDate(dueDate)&&supplierReference.length<=150&&tracking.length<=300&&notes.length<=3000&&(["requested","cancelled"].includes(status)||costPence!==null)){
 const col=await purchases(),now=new Date();const old=revision>0?await col.findOne({_id:id,revision,jobId}):null;
 const data={description,status,costPence,dueDate,supplierReference,tracking,notes,updatedAt:now,updatedBy:s._id};
 if(revision===0&&["requested","quoted"].includes(status)&&validProjectId(supplierId)){
 const [j,sp]=await Promise.all([(await jobs()).findOne({_id:jobId}),(await suppliers()).findOne({_id:supplierId,active:true})]);
 if(j&&!isJobClosed(j)&&sp){const row:Purchase={_id:id,reference:"ZC-P-"+id.toUpperCase(),jobId,jobReference:j.reference,supplierId:sp._id,supplierName:sp.name,...data,createdAt:now,revision:1};const r=await col.updateOne({_id:id},{$setOnInsert:row},{upsert:true});ok=r.upsertedCount===1||r.matchedCount===1;}
 }else if(old&&!purchaseClosed(old)&&transitions[old.status].includes(status)&&(!["ordered","cancelled","received"].includes(status)||old.status===status||f.get("confirmStatus")==="on")){
 const r=await col.updateOne({_id:id,revision,jobId,status:old.status},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;
 }
 }}catch{console.error("Procurement record save failed");}back("procurement",ok,jobId,id);
}
