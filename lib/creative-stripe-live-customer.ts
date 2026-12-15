import "server-only";
import {commercialPaymentBinding,approvedInstalmentMatches} from "@/lib/commercial-payment-eligibility";
import {currentCustomer} from "@/lib/customer-auth";
import {jobFinances,financeTotals} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {getDatabase} from "@/lib/mongodb";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import {settledHistoryValid} from "@/lib/stripe-live-settlement-plan";
import {customerPaymentOption,customerReleaseAllowed,initialCommercialPolicyAllowed,payableJobStatus} from "@/lib/stripe-live-customer-plan";
import {checkoutRequest} from "@/lib/stripe-live-reservation-plan";
export function liveCustomerConfig(){
 const c=liveStripeConfig(),cron=process.env.CREATIVE_STRIPE_LIVE_CRON_SECRET?.trim()||"";
 if(!c||!customerReleaseAllowed({intake:!!c,worker:process.env.CREATIVE_STRIPE_LIVE_WORKER_ENABLED==="true",posting:process.env.CREATIVE_STRIPE_LIVE_POSTING_ENABLED==="true",checkout:process.env.CREATIVE_STRIPE_LIVE_CHECKOUT_ENABLED==="true",scheduler:process.env.CREATIVE_STRIPE_LIVE_SCHEDULER_ENABLED==="true",credential:cron.length>=32&&cron.length<=256&&cron!==c.key&&cron!==c.secret&&cron!==(process.env.STRIPE_WEBHOOK_SECRET||"").trim(),released:process.env.CREATIVE_STRIPE_LIVE_CUSTOMER_RELEASE_ENABLED==="true",commercialPolicy:initialCommercialPolicyAllowed(process.env.CREATIVE_COMMERCIAL_VAT_STATUS,process.env.CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION)}))return null;
 return c;
}
// Read-only: no provider calls or credentials returned to the browser.
export async function commercialCustomerOption(id:string){
 const c=liveCustomerConfig();if(!c||!validProjectId(id)||id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return null;
 try{
  const u=await currentCustomer();if(!u)return null;
  const db=await getDatabase();
  if(await db.collection("creative_stripe_checkout_tests").findOne({jobId:id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return null;
  const [q,j,f]=await Promise.all([(await quotations()).findOne({_id:id,customerId:u._id,status:"accepted"}),(await jobs()).findOne({_id:id,customerId:u._id,stripeLiveLocked:true}),(await jobFinances()).findOne({_id:id,"stripeLiveLock.customerId":u._id})]);
  const lock=f?.stripeLiveLock;if(!q||!j||!f||!lock)return null;
  const binding=await commercialPaymentBinding(q,j,f);if(!binding)return {state:"review" as const};
  const review={state:"review" as const};
  if(!payableJobStatus(j.status)||q.reference!==f.quoteReference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey||q.totalPence!==j.totalPence||q.totalPence!==f.totalPence||lock.accountId!==c.accountId||lock.quoteRevision!==q.revision||lock.approvedTotalPence!==f.totalPence||!lock.approvedBy||!lock.approvedAt||!settledHistoryValid(f,c.accountId))return review;
  const unresolved=!!await db.collection("creative_stripe_live_event_queue").findOne({accountId:c.accountId,state:{$in:["queued","processing","review"]}},{projection:{_id:1}});
  const p=customerPaymentOption(f.totalPence,f.depositPence,financeTotals(f).paid,true,unresolved,f.revision,q.revision);
  if(p.state!=="ready")return p;
  if(!approvedInstalmentMatches(q,j,f,binding,c.accountId,new Date().toISOString()))return review;
  const r=f.stripeLiveReservation;
  if(r&&(r.quoteId!==id||r.accountId!==c.accountId||r.customerId!==u._id||r.quoteRevision!==q.revision||r.purpose!==p.purpose||r.amountPence!==p.amountPence||!checkoutRequest(r,new Date().toISOString())))return review;
  return {...p,resume:!!r};
 }catch{return {state:"review" as const};}
}
