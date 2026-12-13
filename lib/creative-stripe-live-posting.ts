import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {jobFinances,type FinanceEntry} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {liveEvidence,type LiveBinding} from "@/lib/stripe-live-evidence";
import {planLivePosting} from "@/lib/stripe-live-ledger-plan";
import type {LiveMailNotice} from "@/lib/stripe-live-mail-plan";
import {settlementPlan} from "@/lib/stripe-live-settlement-plan";
// FOUNDATION ONLY: no public route, webhook, checkout creation or binding writer.
// Both the explicit live switch and a separately approved immutable binding are required.
export async function postVerifiedLiveStripePayment(intentId:string){
 const stop=(message:string)=>({ok:false,message});
 const key=process.env.CREATIVE_STRIPE_LIVE_SECRET_KEY?.trim()||"",accountId=process.env.CREATIVE_STRIPE_LIVE_ACCOUNT_ID||"";
 if(process.env.VERCEL_ENV!=="production"||process.env.CREATIVE_STRIPE_LIVE_POSTING_ENABLED!=="true"||! /^(sk|rk)_live_[A-Za-z0-9_]+$/.test(key)||!/^acct_[A-Za-z0-9]+$/.test(accountId)||!/^pi_[A-Za-z0-9_]{1,200}$/.test(intentId))return stop("Live posting disabled or invalid");
 try{
  const db=await getDatabase(),bindings=db.collection<LiveBinding>("creative_stripe_live_bindings");
  const b=await bindings.findOne({_id:intentId,accountId});
  if(!b||!validProjectId(b.jobId)||!/^cs_live_[A-Za-z0-9_]{1,200}$/.test(b.sessionId)||b.jobId===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return stop("No approved live binding");
  if(await db.collection("creative_stripe_checkout_tests").findOne({jobId:b.jobId,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return stop("Sandbox job excluded");
  const read=async(path:string):Promise<Record<string,unknown>>=>{
   const r=await fetch("https://api.stripe.com/v1/"+path,{headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
   if(!r.ok)throw Error("Provider evidence unavailable");
   return r.json();
  };
  const account=await read("account");if(account.id!==accountId)return stop("Wrong provider account");
  for(let attempt=0;attempt<3;attempt++){
   const col=await jobFinances();
   const [q,j,f]=await Promise.all([(await quotations()).findOne({_id:b.jobId,customerId:b.customerId,status:"accepted",revision:b.quoteRevision}),(await jobs()).findOne({_id:b.jobId,customerId:b.customerId,status:{$ne:"cancelled"}}),col.findOne({_id:b.jobId})]);
   if(!q||!j||!f||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||f.quoteReference!==q.reference||j.totalPence!==q.totalPence||f.totalPence!==q.totalPence||!Number.isSafeInteger(f.revision)||!j.stripeLiveLocked||!f.stripeLiveLock||f.stripeLiveLock.approvedTotalPence!==f.totalPence||!f.stripeLiveLock.approvedBy||!f.stripeLiveLock.approvedAt||f.stripeLiveLock.accountId!==accountId||f.stripeLiveLock.customerId!==b.customerId||f.stripeLiveLock.quoteRevision!==b.quoteRevision)return stop("Billing ownership or revision requires review");
   const [session,intent]=await Promise.all([read("checkout/sessions/"+encodeURIComponent(b.sessionId)),read("payment_intents/"+encodeURIComponent(intentId))]);
   if(typeof intent.latest_charge!=="string"||!/^ch_[A-Za-z0-9_]{1,200}$/.test(intent.latest_charge))return stop("Charge evidence unavailable");
   const charge=await read("charges/"+encodeURIComponent(intent.latest_charge));
   const refunds=await read("refunds?"+new URLSearchParams({charge:intent.latest_charge,limit:"100"}).toString());
   const e=liveEvidence(b,account,session,intent,charge,refunds);if(!e)return stop("Payment, refund or dispute evidence requires review");
   const plan=planLivePosting(f.totalPence,f.entries,e);if(plan.state==="review")return stop(plan.reason);
   const now=new Date(),settlement=settlementPlan(f,b,e,now);
   if(settlement.state==="review")return stop(settlement.reason);
   if(settlement.state==="already"&&!plan.added.length)return {ok:true,message:"Already posted",added:0};
   if(settlement.state==="close"&&!plan.added.some(v=>v.kind==="payment"))return stop("Existing payment without settlement requires review");
   // A single atomic update posts payment and individual refund records; manual edits share the revision guard.
   const newEntries:FinanceEntry[]=plan.added.map(v=>({...v,category:"Stripe (verified)",reference:v.stripeLive.refundId||v.stripeLive.intentId,notes:"Verified live Stripe provider transaction; not bank payout reconciliation.",createdAt:now,createdBy:"stripe-live"}));
   const notices:LiveMailNotice[]=plan.added.map(v=>({id:v.id,intentId:b._id,entryId:v.id,kind:v.kind,amountPence:v.amountPence,state:"queued",createdAt:now}));
   const saved=await col.updateOne({_id:f._id,revision:f.revision,"stripeLiveLock.accountId":accountId,"stripeLiveLock.customerId":b.customerId,"stripeLiveLock.quoteRevision":b.quoteRevision,...(settlement.state==="close"?{"stripeLiveReservation.id":b.clientReference,"stripeLiveReservation.sessionId":b.sessionId}:{})},{$push:{entries:{$each:newEntries},stripeLiveMail:{$each:notices},...(settlement.state==="close"?{stripeLiveSettled:settlement.record}:{})},$inc:{revision:1},$set:{updatedAt:now,updatedBy:"stripe-live"},...(settlement.state==="close"?{$unset:{stripeLiveReservation:"" as const}}:{})});
   if(saved.modifiedCount===1)return {ok:true,message:"Verified provider records posted",added:newEntries.length};
  }
  return stop("Concurrent billing change requires retry");
 }catch{return stop("Provider or ledger unavailable; reconcile before retrying");}
}
