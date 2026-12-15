import "server-only";
import {commercialPaymentBinding,approvedInstalmentMatches} from "@/lib/commercial-payment-eligibility";
import {getDatabase} from "@/lib/mongodb";
import {currentCustomer} from "@/lib/customer-auth";
import {jobFinances,financeTotals} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {checkoutRequest} from "@/lib/stripe-live-reservation-plan";
import {checkoutUrl,sessionMatches} from "@/lib/stripe-live-session-plan";
import {settledHistoryValid} from "@/lib/stripe-live-settlement-plan";
import {liveCustomerConfig} from "@/lib/creative-stripe-live-customer";
import {payableJobStatuses} from "@/lib/stripe-live-customer-plan";
// Unconnected server-only provider adapter. No customer action calls it.
// The idempotency key and expiry stay fixed; a lost response is never replaced by a new reservation.
export async function createReservedLiveSession(quoteId:string,reservationId:string){
 const fail=(message:string)=>({ok:false as const,message});
 const c=liveCustomerConfig();
 if(!c||process.env.CREATIVE_STRIPE_LIVE_POSTING_ENABLED!=="true"||process.env.CREATIVE_STRIPE_LIVE_CHECKOUT_ENABLED!=="true"||!validProjectId(quoteId)||!validProjectId(reservationId))return fail("Live checkout unavailable");
 try{
  const u=await currentCustomer();if(!u)return fail("Customer authentication required");
  const db=await getDatabase();if(quoteId===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||await db.collection("creative_stripe_checkout_tests").findOne({jobId:quoteId,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return fail("Sandbox excluded");
  const col=await jobFinances();
  const [f,q,j]=await Promise.all([col.findOne({_id:quoteId,"stripeLiveReservation.id":reservationId,"stripeLiveLock.customerId":u._id}), (await quotations()).findOne({_id:quoteId,customerId:u._id,status:"accepted"}),(await jobs()).findOne({_id:quoteId,customerId:u._id,stripeLiveLocked:true,status:{$in:[...payableJobStatuses]}})]);
  const r=f?.stripeLiveReservation,lock=f?.stripeLiveLock;
  if(!f||!q||!j||!r||!lock||r.id!==reservationId||r.quoteId!==quoteId||r.accountId!==c.accountId||r.customerId!==u._id||r.quoteRevision!==q.revision||lock.accountId!==c.accountId||lock.quoteRevision!==q.revision||lock.approvedTotalPence!==f.totalPence||!lock.approvedBy||!lock.approvedAt||q.reference!==f.quoteReference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey||q.totalPence!==f.totalPence||j.totalPence!==q.totalPence||!settledHistoryValid(f,c.accountId))return fail("Approved reservation requires review");
  const binding=await commercialPaymentBinding(q,j,f);if(!binding)return fail("Verified commercial agreement and confirmation required");
  if(await db.collection("creative_stripe_live_event_queue").findOne({accountId:c.accountId,state:{$in:["queued","processing","review"]}},{projection:{_id:1}}))return fail("Payment review required");
  if(!approvedInstalmentMatches(q,j,f,binding,c.accountId,new Date().toISOString()))return fail("Instalment release requires review");
  const t=financeTotals(f),purpose=t.paid<f.depositPence?"deposit":"balance",amount=purpose==="deposit"?t.depositRemaining:t.balance;
  if(r.amountPence!==amount||r.purpose!==purpose)return fail("Payment amount changed");
  const read=async(path:string,body?:URLSearchParams,key?:string)=>{
   const res=await fetch("https://api.stripe.com/v1/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+c.key,...(body?{"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":key!}:{})},...(body?{body}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error("Provider result unavailable");return await res.json() as Record<string,unknown>;
  };
  const account=await read("account");if(account.object!=="account"||account.id!==c.accountId)return fail("Provider account mismatch");
  let s:Record<string,unknown>;
  if(r.sessionId){if(!/^cs_live_[A-Za-z0-9_]{1,240}$/.test(r.sessionId))return fail("Stored session invalid");s=await read("checkout/sessions/"+encodeURIComponent(r.sessionId));}
  else{const request=checkoutRequest(r,new Date().toISOString());if(!request)return fail("Reservation requires recovery");s=await read("checkout/sessions",new URLSearchParams(request.params),request.idempotencyKey);}
  if(!sessionMatches(r,s)||typeof s.id!=="string")return fail("Provider session mismatch; review before retrying");
  // Save even a closed/paid session identity for recovery. Never store the checkout URL.
  if(!r.sessionId){
   const saved=await col.updateOne({_id:quoteId,revision:f.revision,"stripeLiveReservation.id":r.id,"stripeLiveReservation.sessionId":{$exists:false},"stripeLiveLock.customerId":u._id},{$set:{"stripeLiveReservation.sessionId":s.id,updatedAt:new Date(),updatedBy:u._id},$inc:{revision:1}});
   if(saved.modifiedCount!==1){const latest=await col.findOne({_id:quoteId,"stripeLiveReservation.id":r.id,"stripeLiveReservation.sessionId":s.id,"stripeLiveLock.customerId":u._id});if(!latest)return fail("Session needs recovery; no link returned");}
  }
  const url=checkoutUrl({...r,sessionId:s.id},s,Date.now());
  if(!url)return fail("Session is not open; review its provider status");
  return {ok:true as const,url};
 }catch{return fail("Checkout outcome uncertain; recover the same reservation");}
}
