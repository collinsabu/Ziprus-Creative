import "server-only";
import {financeStaff} from "@/lib/creative-finance";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import {getDatabase} from "@/lib/mongodb";
import type {LiveQueueItem} from "@/lib/stripe-live-worker-plan";
import {reviewRetryAllowed,maxManualRetries} from "@/lib/stripe-live-review-plan";
// Retry only: cannot approve, dismiss, write ledger entries, or alter reservation state.
export async function retryReviewedLiveEvent(eventId:string,reason:string,confirmed:boolean){
 const staff=await financeStaff(),c=liveStripeConfig();
 if(!confirmed||staff?.role!=="owner"||!c||process.env.CREATIVE_STRIPE_LIVE_WORKER_ENABLED!=="true"||process.env.CREATIVE_STRIPE_LIVE_POSTING_ENABLED!=="true"||!/^evt_[A-Za-z0-9_]{1,200}$/.test(eventId))return false;
 try{
  const col=(await getDatabase()).collection<LiveQueueItem>("creative_stripe_live_event_queue"),id=c.accountId+":"+eventId;
  const row=await col.findOne({_id:id,accountId:c.accountId,state:"review"});
  if(!row||!reviewRetryAllowed(eventId,row.kind,row.state,row.manualRetries??0,reason))return false;
  const now=new Date(),history={by:staff._id,at:now,reason:reason.trim(),previousOutcome:row.outcome||"",previousAttempts:row.attempts??0};
  const result=await col.updateOne({_id:id,accountId:c.accountId,state:"review",kind:row.kind,...(row.manualRetries===undefined?{manualRetries:{$exists:false}}:{manualRetries:row.manualRetries}),$or:[{manualRetries:{$exists:false}},{manualRetries:{$lt:maxManualRetries}}]},{$set:{state:"queued",attempts:0,nextAttemptAt:now,outcome:"Owner requested provider re-verification"},$inc:{manualRetries:1},$push:{reviewHistory:history},$unset:{processedAt:"",claimToken:"",leaseUntil:""}});
  return result.modifiedCount===1;
 }catch{return false;}
}
