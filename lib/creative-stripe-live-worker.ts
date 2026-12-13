import "server-only";
import {randomUUID,createHash,timingSafeEqual} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {financeStaff,type JobFinance} from "@/lib/creative-finance";
import type {Job} from "@/lib/creative-jobs";
import type {Quote} from "@/lib/customer-projects";
import type {LiveBinding} from "@/lib/stripe-live-evidence";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import {liveEventRef} from "@/lib/stripe-live-event-plan";
import {expiredCheckoutPlan} from "@/lib/stripe-live-expiry-plan";
import {settledHistoryValid} from "@/lib/stripe-live-settlement-plan";
import {bindingFromPaidSession} from "@/lib/stripe-live-session-plan";
import {postVerifiedLiveStripePayment} from "@/lib/creative-stripe-live-posting";
import {workerEventKind,sameEvent,retryPlan,maxAttempts,type LiveQueueItem} from "@/lib/stripe-live-worker-plan";
type Outcome={state:"complete"|"review"|"retry";reason:string};
const review=(reason:string):Outcome=>({state:"review",reason});
const retry=(reason:string):Outcome=>({state:"retry",reason});
const complete=(reason:string):Outcome=>({state:"complete",reason});
const valid=(v:string,p:string)=>v.startsWith(p)&&v.length>p.length&&/^[A-Za-z0-9_]{1,200}$/.test(v);
const bindingFields=["_id","sessionId","accountId","jobId","customerId","quoteRevision","amountPence","clientReference"] as const;
const sameBinding=(a:LiveBinding,b:LiveBinding)=>bindingFields.every(k=>a[k]===b[k]);
// Owner and dedicated authenticated scheduler entry points; one bounded claim per call.
// One event per call; retries are durable and bounded. No email or fulfilment side effects.
async function processEvent(row:LiveQueueItem,c:NonNullable<ReturnType<typeof liveStripeConfig>>):Promise<Outcome>{
 const db=await getDatabase();
 const read=async(path:string):Promise<Record<string,unknown>>=>{
  const r=await fetch("https://api.stripe.com/v1/"+path,{headers:{Authorization:"Bearer "+c.key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("Provider evidence unavailable");return await r.json();
 };
 if(!valid(row.eventId,"evt_")||row.accountId!==c.accountId||row._id!==c.accountId+":"+row.eventId)return review("Invalid queued identity");
 const account=await read("account");if(account.object!=="account"||account.id!==c.accountId)return review("Provider account mismatch");
 const event=liveEventRef(await read("events/"+encodeURIComponent(row.eventId)),c.accountId);
 if(event.state!=="accepted"||!sameEvent(event.event,row))return review("Provider event reference mismatch");
 if(row.kind==="checkout.session.expired"){
  if(!row.sessionId||!valid(row.sessionId,"cs_live_"))return review("Missing expired session identity");
  const finance=db.collection<JobFinance>("creative_job_finances");
  const previous=await finance.find({"stripeLiveExpired":{$elemMatch:{sessionId:row.sessionId,accountId:c.accountId}}}).limit(2).toArray();
  if(previous.length)return previous.length===1?complete("Verified expiry was already recorded"):review("Duplicate expiry records");
  const candidates=await finance.find({"stripeLiveReservation.sessionId":row.sessionId,"stripeLiveReservation.accountId":c.accountId}).limit(2).toArray();
  if(candidates.length!==1)return retry("Saved expired checkout reservation unavailable");
  const f=candidates[0],r=f.stripeLiveReservation,lock=f.stripeLiveLock;
  if(!r||!lock||r.quoteId!==f._id||r.customerId!==lock.customerId||r.quoteRevision!==lock.quoteRevision||lock.accountId!==c.accountId||lock.approvedTotalPence!==f.totalPence||!lock.approvedBy||!lock.approvedAt||!settledHistoryValid(f,c.accountId)||(f.stripeLiveExpired?.length??0)>=100)return review("Expired reservation requires review");
  if(f._id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||await db.collection("creative_stripe_checkout_tests").findOne({jobId:f._id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return review("Sandbox excluded");
  const [q,j]=await Promise.all([db.collection<Quote>("customer_quotations").findOne({_id:f._id,customerId:r.customerId,revision:r.quoteRevision,status:"accepted"}),db.collection<Job>("creative_jobs").findOne({_id:f._id,customerId:r.customerId,stripeLiveLocked:true,status:{$nin:["cancelled","completed"]}})]);
  if(!q||!j||q.totalPence!==f.totalPence||j.totalPence!==f.totalPence||q.reference!==f.quoteReference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey)return review("Quotation and job conflict");
  const s=await read("checkout/sessions/"+encodeURIComponent(row.sessionId));
  const i=typeof s.payment_intent==="string"&&valid(s.payment_intent,"pi_")?await read("payment_intents/"+encodeURIComponent(s.payment_intent)):null;
  const plan=expiredCheckoutPlan(r,row,s,i,new Date());if(plan.state!=="release")return review(plan.reason);
  const bound=await db.collection<LiveBinding>("creative_stripe_live_bindings").findOne({$or:[{sessionId:row.sessionId},{clientReference:r.id},...(plan.record.intentId?[{_id:plan.record.intentId}]:[])]});
  if(bound)return review("Existing payment binding prevents expiry release");
  const saved=await finance.updateOne({_id:f._id,revision:f.revision,"stripeLiveReservation.id":r.id,"stripeLiveReservation.sessionId":row.sessionId,"stripeLiveLock.accountId":c.accountId},{$push:{stripeLiveExpired:plan.record},$unset:{stripeLiveReservation:""},$inc:{revision:1},$set:{updatedAt:new Date(),updatedBy:"stripe-live"}});
  return saved.modifiedCount===1?complete("Verified unpaid checkout expired; reservation released"):retry("Reservation changed; retry verification");
 }
 const kind=workerEventKind(row.kind);
 if(kind==="review")return review("Dispute, expiry or failed checkout requires staff review");
 const bindings=db.collection<LiveBinding>("creative_stripe_live_bindings");
 let binding:LiveBinding|null=null;
 if(kind==="checkout"){
  if(!row.sessionId||!valid(row.sessionId,"cs_live_"))return review("Missing checkout identity");
  const session=await read("checkout/sessions/"+encodeURIComponent(row.sessionId));
  if(session.status!=="complete"||session.payment_status!=="paid")return retry("Checkout not confirmed paid");
  const intentId=typeof session.payment_intent==="string"?session.payment_intent:"";
  if(!valid(intentId,"pi_")||row.intentId&&row.intentId!==intentId)return review("Payment intent mismatch");
  binding=await bindings.findOne({_id:intentId});
  if(binding){
   if(binding.accountId!==c.accountId||binding.sessionId!==row.sessionId||binding.clientReference!==session.client_reference_id||binding.amountPence!==session.amount_total)return review("Stored binding conflict");
  }else{
   const finance=db.collection<JobFinance>("creative_job_finances");
   const candidates=await finance.find({"stripeLiveReservation.sessionId":row.sessionId,"stripeLiveReservation.accountId":c.accountId}).limit(2).toArray();
   if(candidates.length!==1)return retry("Exactly one saved checkout reservation required");
   const f=candidates[0],r=f.stripeLiveReservation,lock=f.stripeLiveLock;
   if(!r||!lock||!r.sessionId||r.quoteId!==f._id||r.customerId!==lock.customerId||r.quoteRevision!==lock.quoteRevision||lock.accountId!==c.accountId||lock.approvedTotalPence!==f.totalPence||!lock.approvedBy||!lock.approvedAt||!settledHistoryValid(f,c.accountId))return review("Approved reservation conflict");
   if(f._id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||await db.collection("creative_stripe_checkout_tests").findOne({jobId:f._id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return review("Sandbox job excluded");
   const [q,j]=await Promise.all([db.collection<Quote>("customer_quotations").findOne({_id:f._id,customerId:r.customerId,revision:r.quoteRevision,status:"accepted"}),db.collection<Job>("creative_jobs").findOne({_id:f._id,customerId:r.customerId,stripeLiveLocked:true,status:{$nin:["cancelled","completed"]}})]);
   if(!q||!j||q.totalPence!==f.totalPence||j.totalPence!==f.totalPence||f.quoteReference!==q.reference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey)return review("Quotation and job conflict");
   const proposed=bindingFromPaidSession(r,session);
   if(!proposed||proposed._id!==intentId)return review("Paid checkout binding mismatch");
   // Unique provider session and reservation identities, in addition to PaymentIntent _id.
   await bindings.createIndex({sessionId:1},{unique:true,name:"unique_live_session"});
   await bindings.createIndex({clientReference:1},{unique:true,name:"unique_live_reservation"});
   try{await bindings.updateOne({_id:intentId},{$setOnInsert:proposed},{upsert:true});}catch(error){if((error as {code?:number}).code!==11000)throw error;}
   binding=await bindings.findOne({_id:intentId});
   if(!binding||!sameBinding(binding,proposed))return review("Immutable binding conflict");
  }
 }else{
  let intentId=row.intentId||"";
  if(row.chargeId){
   if(!valid(row.chargeId,"ch_"))return review("Invalid charge identity");
   const charge=await read("charges/"+encodeURIComponent(row.chargeId));
   if(charge.object!=="charge"||charge.id!==row.chargeId||charge.livemode!==true||typeof charge.payment_intent!=="string"||!valid(charge.payment_intent,"pi_")||intentId&&intentId!==charge.payment_intent)return review("Refund charge mismatch");
   intentId=charge.payment_intent;
  }
  if(!valid(intentId,"pi_"))return review("Refund intent unavailable");
  binding=await bindings.findOne({_id:intentId,accountId:c.accountId});
  if(!binding)return retry("Original payment binding not posted yet");
 }
 if(!binding||binding.accountId!==c.accountId)return review("Binding unavailable");
 const result=await postVerifiedLiveStripePayment(binding._id);
 if(!result.ok)return retry(result.message);
 // Posting atomically records a successful settlement and releases its matching reservation.
 return complete(result.message);
}
function workerConfig(){const c=liveStripeConfig();return c&&process.env.CREATIVE_STRIPE_LIVE_WORKER_ENABLED==="true"&&process.env.CREATIVE_STRIPE_LIVE_POSTING_ENABLED==="true"?c:null;}
export async function processNextLiveEventForOwner(confirmed:boolean){
 const staff=await financeStaff(),c=workerConfig();
 if(!confirmed||!staff||staff.role!=="owner"||!c)return {ok:false,message:"Live event worker disabled"};
 return processNext(c);
}
export async function processNextLiveEventForScheduler(authorization:string){
 const c=workerConfig(),secret=process.env.CREATIVE_STRIPE_LIVE_CRON_SECRET?.trim()||"";
 if(!c||process.env.CREATIVE_STRIPE_LIVE_SCHEDULER_ENABLED!=="true"||secret.length<32||secret.length>256||secret===c.secret||secret===c.key)return {http:404,status:"disabled"};
 if(authorization.length>512||!timingSafeEqual(createHash("sha256").update(authorization).digest(),createHash("sha256").update("Bearer "+secret).digest()))return {http:401,status:"unauthorized"};
 const result=await processNext(c);
 return {http:result.message==="Live queue unavailable; check processing state"?503:200,status:result.ok?"processed-or-idle":"pending-or-review"};
}
async function processNext(c:NonNullable<ReturnType<typeof liveStripeConfig>>){
 try{
  const db=await getDatabase(),col=db.collection<LiveQueueItem>("creative_stripe_live_event_queue"),now=new Date(),claimToken=randomUUID();
  // Exhausted expired claims are surfaced, not lost or silently reprocessed.
  await col.updateMany({accountId:c.accountId,state:"processing",leaseUntil:{$lte:now},attempts:{$gte:maxAttempts}},{$set:{state:"review",outcome:"Retry limit reached after interrupted processing",processedAt:now},$unset:{claimToken:"",leaseUntil:"",nextAttemptAt:""}});
  const row=await col.findOneAndUpdate({accountId:c.accountId,$and:[{$or:[{attempts:{$exists:false}},{attempts:{$lt:maxAttempts}}]},{$or:[{state:"queued",$or:[{nextAttemptAt:{$exists:false}},{nextAttemptAt:{$lte:now}}]},{state:"processing",leaseUntil:{$lte:now}}]}]},{$set:{state:"processing",claimToken,leaseUntil:new Date(now.getTime()+300000)},$inc:{attempts:1}},{sort:{receivedAt:1},returnDocument:"after"});
  if(!row)return {ok:true,message:"No eligible queued event"};
  let result:Outcome;
  try{result=await processEvent(row,c);}catch{result=retry("Provider or database unavailable");}
  const done=new Date(),next=result.state==="retry"?retryPlan(row.attempts||0,done.getTime()):{state:result.state};
  const saved=await col.updateOne({_id:row._id,accountId:c.accountId,state:"processing",claimToken},{$set:{state:next.state,outcome:result.reason,processedAt:done,...("nextAttemptAt" in next?{nextAttemptAt:next.nextAttemptAt}:{})},$unset:{claimToken:"",leaseUntil:"",...(!("nextAttemptAt" in next)?{nextAttemptAt:""}:{})}});
  return saved.modifiedCount===1?{ok:next.state==="complete",message:result.reason,state:next.state}:{ok:false,message:"Worker claim changed; inspect audit"};
 }catch{return {ok:false,message:"Live queue unavailable; check processing state"};}
}
