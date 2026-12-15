import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {financeStaff,financeTotals,type JobFinance} from "@/lib/creative-finance";
import type {Job} from "@/lib/creative-jobs";
import {validProjectId,type Quote} from "@/lib/customer-projects";
import {settledHistoryValid} from "@/lib/stripe-live-settlement-plan";
import {closurePlan} from "@/lib/stripe-live-closure-plan";
import type {LiveBinding} from "@/lib/stripe-live-evidence";
import {commercialReceipt} from "@/lib/stripe-live-receipt-plan";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
export async function closeCommercialJob(id:string,revision:number,mode:string,confirmed:boolean,reason:string){
 const staff=await financeStaff(),c=liveStripeConfig();
 if(staff?.role!=="owner"||!c||!confirmed||!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1||!["complete","withdraw"].includes(mode)||reason.trim().length<10||reason.trim().length>500)return false;
 try{
  const db=await getDatabase();if(id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||await db.collection("creative_stripe_checkout_tests").findOne({jobId:id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return false;
  const session=db.client.startSession();
  try{
   return await session.withTransaction(async()=>{
    const fc=db.collection<JobFinance>("creative_job_finances"),jc=db.collection<Job>("creative_jobs"),qc=db.collection<Quote>("customer_quotations");
    const f=await fc.findOne({_id:id,revision},{session}),j=await jc.findOne({_id:id},{session}),q=await qc.findOne({_id:id,status:"accepted"},{session}),lock=f?.stripeLiveLock;
    if(!f||!j||!q||!lock||lock.accountId!==c.accountId||lock.customerId!==q.customerId||j.customerId!==q.customerId||lock.quoteRevision!==q.revision||lock.approvedTotalPence!==q.totalPence||!lock.approvedBy||!lock.approvedAt||f.quoteReference!==q.reference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey||j.totalPence!==q.totalPence||f.totalPence!==q.totalPence||!Array.isArray(f.entries))return false;
    const unresolved=!!await db.collection("creative_stripe_live_event_queue").findOne({accountId:c.accountId,state:{$in:["queued","processing","review"]}},{session,projection:{_id:1}});
    const bindings=await db.collection<LiveBinding>("creative_stripe_live_bindings").find({jobId:id},{session}).limit(4).toArray(),settled=f.stripeLiveSettled??[];
    const historyValid=settledHistoryValid(f,c.accountId)&&settled.every(s=>{const b=bindings.find(v=>v._id===s.intentId);return !!b&&b.customerId===q.customerId&&b.quoteRevision===q.revision&&!!commercialReceipt(f,b,s);});
    const plan=closurePlan({mode,approved:true,locked:j.stripeLiveLocked===true,closed:["cancelled","completed"].includes(j.status),reservation:!!f.stripeLiveReservation,unresolved,tasksDone:Array.isArray(j.tasks)&&j.tasks.every(t=>t.done),historyValid,total:f.totalPence,paid:financeTotals(f).paid,financialEntries:f.entries.filter(e=>e.kind!=="expense").length,settled:settled.length,expired:f.stripeLiveExpired?.length??0,notices:f.stripeLiveMail?.length??0,bindings:bindings.length});
    if(plan==="review")return false;
    const now=new Date(),audit:NonNullable<JobFinance["stripeLiveClosureHistory"]>[number]={mode:plan,by:staff._id,at:now,reason:reason.trim(),financeRevision:f.revision,jobRevision:j.revision};
    const saved=await fc.updateOne({_id:id,revision:f.revision,"stripeLiveLock.accountId":c.accountId,stripeLiveReservation:{$exists:false}},{$push:{stripeLiveClosureHistory:audit},$inc:{revision:1},$set:{updatedAt:now,updatedBy:staff._id},...(plan==="withdraw"?{ $unset:{stripeLiveLock:"" as const,stripeLiveInstalmentRelease:"" as const}}:{})},{session});
    if(saved.modifiedCount!==1)throw Error("Billing changed");
    const job=await jc.updateOne({_id:id,revision:j.revision,stripeLiveLocked:true,status:{$nin:["cancelled","completed"]}},{$inc:{revision:1},$set:{updatedAt:now,updatedBy:staff._id,...(plan==="complete"?{status:"completed" as const,completedAt:now,customerUpdate:"Your project has been completed. Your recorded payments and receipts remain available in My Quotations."}:{stripeLiveLocked:false})}},{session});
    if(job.modifiedCount!==1)throw Error("Job changed");
    return true;
   });
  }finally{await session.endSession();}
 }catch{return false;}
}
