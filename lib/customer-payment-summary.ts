import "server-only";
import {currentCustomer} from "@/lib/customer-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {jobs} from "@/lib/creative-jobs";
import {jobFinances} from "@/lib/creative-finance";
import type {PaymentSummary} from "@/lib/customer-payment-types";
// Only customer-safe fields leave this server helper. Never consult sandbox records.
export async function customerPaymentSummaries(quoteIds:string[]):Promise<Record<string,PaymentSummary>>{
 const u=await currentCustomer();
 if(!u)return {};
 const ids=[...new Set(quoteIds.filter(validProjectId))].slice(0,100);
 if(!ids.length)return {};
 const out:Record<string,PaymentSummary>={};
 try{
  const quotes=await (await quotations()).find({_id:{$in:ids},customerId:u._id,status:"accepted"},{projection:{_id:1,reference:1,totalPence:1,sourceKey:1,customerId:1}}).toArray();
  for(const q of quotes)out[q._id]={state:"preparing"};
  const ownIds=quotes.map(q=>q._id);
  if(!ownIds.length)return out;
  const ownedJobs=await (await jobs()).find({_id:{$in:ownIds},customerId:u._id},{projection:{_id:1,status:1,quoteReference:1,sourceKey:1,totalPence:1,customerId:1}}).toArray();
  const records=await (await jobFinances()).find({_id:{$in:ownedJobs.map(j=>j._id)}},{projection:{_id:1,quoteReference:1,totalPence:1,depositPence:1,dueDate:1,entries:1}}).toArray();
  const jm=new Map(ownedJobs.map(j=>[j._id,j])),fm=new Map(records.map(f=>[f._id,f]));
  for(const q of quotes){
   const j=jm.get(q._id),f=fm.get(q._id);
   if(!j)continue;
   if(j.status==="cancelled"){out[q._id]={state:"cancelled"};continue;}
   if(j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey||j.totalPence!==q.totalPence){out[q._id]={state:"review"};continue;}
   if(!f)continue;
   if(f.quoteReference!==q.reference||f.totalPence!==q.totalPence||!Number.isSafeInteger(f.totalPence)||f.totalPence<=0||!Number.isSafeInteger(f.depositPence)||f.depositPence<0||f.depositPence>f.totalPence||!Array.isArray(f.entries)){out[q._id]={state:"review"};continue;}
   const payments=f.entries.filter(e=>(e.kind==="payment"||e.kind==="refund")&&!e.voidedAt);
   if(payments.some(e=>!Number.isSafeInteger(e.amountPence)||e.amountPence<=0||typeof e.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(e.date))){out[q._id]={state:"review"};continue;}
   const paid=payments.reduce((sum,e)=>sum+(e.kind==="refund"?-e.amountPence:e.amountPence),0);
   if(!Number.isSafeInteger(paid)||paid<0||paid>f.totalPence){out[q._id]={state:"review"};continue;}
   const history=payments.map((e,i)=>({key:String(i),date:e.date,amountPence:e.kind==="refund"?-e.amountPence:e.amountPence,label:e.kind==="refund"?"Refund recorded":"Payment recorded"})).sort((a,b)=>b.date.localeCompare(a.date));
   out[q._id]={state:"ready",totalPence:f.totalPence,depositPence:f.depositPence,paidPence:paid,balancePence:f.totalPence-paid,depositRemainingPence:Math.max(0,f.depositPence-paid),dueDate:typeof f.dueDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(f.dueDate)?f.dueDate:"",history};
  }
  return out;
 }catch{return Object.fromEntries(ids.map(id=>[id,{state:"unavailable"} as PaymentSummary]));}
}
