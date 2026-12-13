"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {billingContractForJob,financeContractAllows} from "@/lib/commercial-finance-binding";
import {validProjectId} from "@/lib/customer-projects";
import {jobs,validDueDate} from "@/lib/creative-jobs";
import {financeStaff,jobFinances,amountPence,financeTotals,paymentMethods,expenseKinds,ukToday,type FinanceEntry,type JobFinance} from "@/lib/creative-finance";
const v=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(id:string,ok:boolean){revalidatePath("/admin");redirect("/admin?section=finance"+(validProjectId(id)?"&job="+encodeURIComponent(id):"")+"&"+(ok?"notice=finance-saved":"error=finance"));}
export async function saveFinance(f:FormData){
 const s=await financeStaff();if(!s)redirect("/admin?error=forbidden");
 const id=v(f,"jobId"),revision=Number(v(f,"revision")),mode=v(f,"mode");let ok=false;
 try{if(validProjectId(id)&&Number.isInteger(revision)&&revision>=0){
 const col=await jobFinances(),now=new Date(),contract=await billingContractForJob(id);
 if(mode==="create"&&revision===0){
 const j=await (await jobs()).findOne({_id:id,status:{$ne:"cancelled"}});
 if(j&&contract.state!=="review"&&Number.isSafeInteger(j.totalPence)&&j.totalPence>0){const row:JobFinance={_id:id,reference:"ZC-B-"+id.toUpperCase(),quoteReference:j.quoteReference,totalPence:j.totalPence,depositPence:contract.state==="bound"?contract.binding.depositPence:0,...(contract.state==="bound"?{contractBilling:contract.binding}:{}),dueDate:"",notes:"",entries:[],revision:1,createdAt:now,updatedAt:now,updatedBy:s._id};await col.updateOne({_id:id},{$setOnInsert:row},{upsert:true});const persisted=await col.findOne({_id:id});ok=!!persisted&&financeContractAllows(contract,persisted);}
 }else if(revision>0){
 const old=await col.findOne({_id:id,revision});
 if(old&&financeContractAllows(contract,old)){const filter={_id:id,revision};const stamp={updatedAt:now,updatedBy:s._id};
 if(mode==="details"&&!old.stripeLiveLock){
 const depositPence=old.contractBilling?old.contractBilling.depositPence:amountPence(v(f,"deposit")),dueDate=v(f,"dueDate"),notes=v(f,"notes");
 if((!old.contractBilling||amountPence(v(f,"deposit"))===old.contractBilling.depositPence)&&depositPence!==null&&depositPence<=old.totalPence&&validDueDate(dueDate)&&notes.length<=3000){const r=await col.updateOne(filter,{$set:{depositPence,dueDate,notes,...stamp},$inc:{revision:1}});ok=r.modifiedCount===1;}
 }else if(mode==="entry"){
 const entryId=v(f,"entryId"),kind=v(f,"kind"),amount=amountPence(v(f,"amount")),date=v(f,"date"),category=v(f,"category"),reference=v(f,"reference"),notes=v(f,"notes");
 const validCategory=kind==="payment"?paymentMethods.some(k=>k===category):kind==="expense"&&expenseKinds.some(k=>k===category);
 if((kind!=="payment"||!old.stripeLiveLock&&(contract.state==="legacy"||contract.state==="bound"&&contract.confirmation))&&validProjectId(entryId)&&!old.entries.some(e=>e.id===entryId)&&old.entries.length<500&&validCategory&&amount!==null&&amount>0&&date&&validDueDate(date)&&date<=ukToday()&&reference.length>0&&reference.length<=150&&notes.length<=1000&&f.get("confirmed")==="on"&&(kind!=="payment"||amount<=financeTotals(old).balance)){
 const entry:FinanceEntry={id:entryId,kind:kind==="payment"?"payment":"expense",amountPence:amount,date,category,reference,notes,createdAt:now,createdBy:s._id};
 const r=await col.updateOne(filter,{$push:{entries:entry},$set:stamp,$inc:{revision:1}});ok=r.modifiedCount===1;
 }
 }else if(mode==="void"){
 const entryId=v(f,"entryId"),reason=v(f,"reason"),entry=old.entries.find(e=>e.id===entryId&&!e.voidedAt);
 if(entry&&!entry.stripeLive&&!(old.stripeLiveLock&&(entry.kind==="payment"||entry.kind==="refund"))&&reason.length>=5&&reason.length<=500&&f.get("confirmed")==="on"){
 const entries=old.entries.map(e=>e.id===entryId?{...e,voidedAt:now,voidedBy:s._id,voidReason:reason}:e);
 const r=await col.updateOne(filter,{$set:{entries,...stamp},$inc:{revision:1}});ok=r.modifiedCount===1;
 }
 }
 }
 }
 }}catch{console.error("Finance record save failed");}
 back(id,ok);
}
