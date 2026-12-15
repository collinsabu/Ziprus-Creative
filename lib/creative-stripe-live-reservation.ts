import "server-only";
import {commercialPaymentBinding,instalmentContext,approvedInstalmentMatches} from "@/lib/commercial-payment-eligibility";
import {instalmentCandidate,planInstalmentRelease} from "@/lib/commercial-instalment-release-plan";
import {randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {financeStaff,financeTotals,type JobFinance} from "@/lib/creative-finance";
import {currentCustomer,customerThrottle} from "@/lib/customer-auth";
import {validProjectId,type Quote} from "@/lib/customer-projects";
import type {Job} from "@/lib/creative-jobs";
import {settledHistoryValid} from "@/lib/stripe-live-settlement-plan";
import {liveCustomerConfig} from "@/lib/creative-stripe-live-customer";
import {payableJobStatus,payableJobStatuses} from "@/lib/stripe-live-customer-plan";
import {planCheckoutReservation,checkoutRequest} from "@/lib/stripe-live-reservation-plan";
// Internal foundation only. No route or server action exposes these functions.
function account(){
 const key=process.env.CREATIVE_STRIPE_LIVE_SECRET_KEY?.trim()||"",id=process.env.CREATIVE_STRIPE_LIVE_ACCOUNT_ID||"";
 return process.env.VERCEL_ENV==="production"&&process.env.CREATIVE_STRIPE_LIVE_POSTING_ENABLED==="true"&&process.env.CREATIVE_STRIPE_LIVE_CHECKOUT_ENABLED==="true"&&/^(sk|rk)_live_[A-Za-z0-9_]+$/.test(key)&&/^acct_[A-Za-z0-9]+$/.test(id)?id:"";
}
const fail=(message:string)=>({ok:false as const,message});
const matching=(q:Quote|null,j:Job|null,f:JobFinance|null)=>!!q&&!!j&&!!f&&q.status==="accepted"&&payableJobStatus(j.status)&&j.customerId===q.customerId&&j.sourceKey===q.sourceKey&&j.quoteReference===q.reference&&f.quoteReference===q.reference&&j.totalPence===q.totalPence&&f.totalPence===q.totalPence&&Number.isSafeInteger(f.totalPence)&&f.totalPence>=30&&Number.isSafeInteger(f.depositPence)&&f.depositPence>=0&&f.depositPence<=f.totalPence&&Array.isArray(f.entries);
const excluded=async(db:Awaited<ReturnType<typeof getDatabase>>,id:string)=>id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||!!await db.collection("creative_stripe_checkout_tests").findOne({jobId:id,pilotCustomerId:{$exists:true}},{projection:{_id:1}});
export async function approveLiveQuote(id:string,expectedFinanceRevision:number,expectedTotal:number,confirmed:boolean,next?:{purpose:string;amountPence:number;reason:string}){
 const staff=await financeStaff(),accountId=account();
 if(!liveCustomerConfig()||!staff||staff.role!=="owner"||!confirmed||!accountId||!validProjectId(id)||!Number.isSafeInteger(expectedFinanceRevision)||!Number.isSafeInteger(expectedTotal))return fail("Live approval unavailable");
 try{
  const db=await getDatabase();if(await excluded(db,id))return fail("Sandbox job excluded");
  if(await db.collection("creative_stripe_live_event_queue").findOne({accountId,state:{$in:["queued","processing","review"]}},{projection:{_id:1}}))return fail("Payment review required");
  // Job and billing locks commit together. A racing cancellation updates the same job document.
  const session=db.client.startSession();
  try{
   return await session.withTransaction(async()=>{
    const qc=db.collection<Quote>("customer_quotations"),jc=db.collection<Job>("creative_jobs"),fc=db.collection<JobFinance>("creative_job_finances");
    const q=await qc.findOne({_id:id},{session}),j=await jc.findOne({_id:id},{session}),f=await fc.findOne({_id:id},{session});
    if(!q||!j||!f||!matching(q,j,f)||f.revision!==expectedFinanceRevision||f.totalPence!==expectedTotal||f.stripeLiveReservation)return fail("Quote, job or financial history requires review");
    if(await db.collection("creative_stripe_live_event_queue").findOne({accountId,state:{$in:["queued","processing","review"]}},{session,projection:{_id:1}}))return fail("Payment review required");
    const binding=await commercialPaymentBinding(q,j,f);if(!binding)return fail("Verified commercial agreement and confirmation required");
    const prior=f.stripeLiveLock;
    if(next){
     if(!prior||!j.stripeLiveLocked||prior.accountId!==accountId||prior.customerId!==q.customerId||prior.quoteRevision!==q.revision||prior.approvedTotalPence!==f.totalPence||!prior.approvedBy||!prior.approvedAt)return fail("Approved billing unavailable");
    }else if(prior||j.stripeLiveLocked||f.entries.some(e=>e.kind!=="expense"))return fail("Existing billing requires reviewed instalment release");
    const now=new Date(),stamp=now.toISOString(),lock=prior||{accountId,customerId:q.customerId,quoteRevision:q.revision,approvedBy:staff._id,approvedAt:now,approvedTotalPence:f.totalPence,agreementDigest:binding.agreementDigest,approvedDepositPence:binding.depositPence};
    const context={...instalmentContext(q,j,f,binding,accountId),financeRevision:f.revision+1,jobRevision:j.revision+1};
    const candidate=instalmentCandidate(context);if(!candidate)return fail("No eligible instalment");
    if(next&&(next.purpose!==candidate.purpose||next.amountPence!==candidate.amountPence))return fail("Payment stage or amount changed");
    const release=planInstalmentRelease(context,{...candidate,notBefore:stamp,ownerId:staff._id,reason:next?next.reason.trim():"Owner confirmed the initial instalment is due under the accepted agreement.",confirmed,termsReviewed:confirmed},stamp);
    if(!release)return fail("Instalment release requires review");
    const job=await jc.updateOne({_id:id,revision:j.revision,status:{$in:[...payableJobStatuses]},stripeLiveLocked:next?true:{$ne:true}},{$set:{stripeLiveLocked:true,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}},{session});
    if(job.modifiedCount!==1)throw Error("Concurrent job change");
    const finance=await fc.updateOne({_id:id,revision:f.revision,stripeLiveReservation:{$exists:false},...(next?{"stripeLiveLock.accountId":accountId}:{stripeLiveLock:{$exists:false}})},{$set:{stripeLiveLock:lock,stripeLiveInstalmentRelease:release,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}},{session});
    if(finance.modifiedCount!==1)throw Error("Concurrent billing change");
    return {ok:true as const,message:"Reviewed instalment released"};
   });
  }finally{await session.endSession();}
 }catch{return fail("Approval not saved; review records before retrying");}
}
export async function reserveLiveQuoteCheckout(id:string,revision:number,quoteRevision:number,purpose:string,expectedPence:number,confirmed:boolean){
 const accountId=account();
 if(!liveCustomerConfig()||!accountId||!confirmed||!validProjectId(id))return fail("Live checkout unavailable");
 try{
  const u=await currentCustomer();if(!u||!await customerThrottle("live-quote-reservation",u.email,6))return fail("Customer authentication required");
  const db=await getDatabase();if(await excluded(db,id))return fail("Sandbox job excluded");
  const fc=db.collection<JobFinance>("creative_job_finances"),q=await db.collection<Quote>("customer_quotations").findOne({_id:id,customerId:u._id,status:"accepted",revision:quoteRevision}),j=await db.collection<Job>("creative_jobs").findOne({_id:id,customerId:u._id,stripeLiveLocked:true}),f=await fc.findOne({_id:id});
  if(!q||!j||!f||!matching(q,j,f)||!f.stripeLiveLock||f.stripeLiveLock.accountId!==accountId||f.stripeLiveLock.customerId!==u._id||f.stripeLiveLock.quoteRevision!==q.revision||f.stripeLiveLock.approvedTotalPence!==f.totalPence||!f.stripeLiveLock.approvedBy||!f.stripeLiveLock.approvedAt)return fail("Approved billing unavailable");
  const binding=await commercialPaymentBinding(q,j,f);if(!binding)return fail("Verified commercial agreement and confirmation required");
  // Further checkout requires exact settled history; any refund or unresolved event blocks it.
  if(!settledHistoryValid(f,accountId)||await db.collection("creative_stripe_live_event_queue").findOne({accountId,state:{$in:["queued","processing","review"]}},{projection:{_id:1}}))return fail("Payment review required");
  const now=new Date(),scope={accountId,customerId:u._id,quoteId:id,quoteRevision:q.revision};
  if(!approvedInstalmentMatches(q,j,f,binding,accountId,now.toISOString()))return fail("The agreed instalment has not been released for payment");
  const plan=planCheckoutReservation({...scope,revision:f.revision,total:f.totalPence,deposit:f.depositPence,net:financeTotals(f).paid,approved:true,hasManualHistory:!settledHistoryValid(f,accountId),reservation:f.stripeLiveReservation},{...scope,quoteRevision,revision,purpose,expectedPence},randomUUID(),now.toISOString());
  if(plan.state==="review")return fail(plan.reason);
  const request=checkoutRequest(plan.reservation,now.toISOString());if(!request)return fail("Reservation requires recovery; no new checkout");
  if(plan.state==="ready"){
   plan.reservation.instalmentReleaseDigest=f.stripeLiveInstalmentRelease!.digest;
   const saved=await fc.updateOne({_id:id,revision:f.revision,stripeLiveReservation:{$exists:false},"stripeLiveLock.accountId":accountId,"stripeLiveLock.customerId":u._id,"stripeLiveLock.quoteRevision":q.revision,"stripeLiveInstalmentRelease.digest":f.stripeLiveInstalmentRelease!.digest},{$set:{stripeLiveReservation:plan.reservation,updatedAt:now,updatedBy:u._id},$inc:{revision:1}});
   if(saved.modifiedCount!==1)return fail("Billing changed; reload before retrying");
  }
  return {ok:true as const,reservation:plan.reservation,request};
 }catch{return fail("Checkout reservation unavailable");}
}
