import type {VerifiedLivePayment} from "./stripe-live-ledger-plan";
type Data=Record<string,unknown>;
export type LiveBinding={_id:string;sessionId:string;accountId:string;jobId:string;customerId:string;quoteRevision:number;amountPence:number;clientReference:string};
const isId=(v:unknown,p:string):v is string=>typeof v==="string"&&v.startsWith(p)&&/^[A-Za-z0-9_]{1,200}$/.test(v)&&v.length>p.length;
const amount=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0&&v<=999999999;
function date(v:unknown){if(typeof v!=="number"||!Number.isSafeInteger(v)||v<1||v>253402300799)return "";return new Date(v*1000).toISOString().slice(0,10);}
export function liveEvidence(b:LiveBinding,account:Data,session:Data,intent:Data,charge:Data,refundList:Data):VerifiedLivePayment|null{
 if(!isId(b._id,"pi_")||!isId(b.sessionId,"cs_live_")||!isId(b.accountId,"acct_")||!amount(b.amountPence)||!b.clientReference||account.object!=="account"||account.id!==b.accountId)return null;
 if(session.object!=="checkout.session"||session.id!==b.sessionId||session.livemode!==true||session.mode!=="payment"||session.status!=="complete"||session.payment_status!=="paid"||session.currency!=="gbp"||session.amount_total!==b.amountPence||session.payment_intent!==b._id||session.client_reference_id!==b.clientReference)return null;
 if(intent.object!=="payment_intent"||intent.id!==b._id||intent.livemode!==true||intent.currency!=="gbp"||intent.status!=="succeeded"||intent.amount!==b.amountPence||intent.amount_received!==b.amountPence||intent.latest_charge!==charge.id)return null;
 if(charge.object!=="charge"||!isId(charge.id,"ch_")||charge.livemode!==true||charge.payment_intent!==b._id||charge.currency!=="gbp"||charge.status!=="succeeded"||charge.captured!==true||charge.paid!==true||charge.disputed!==false||charge.amount!==b.amountPence||charge.amount_captured!==b.amountPence||!date(charge.created)||typeof charge.amount_refunded!=="number"||!Number.isSafeInteger(charge.amount_refunded)||charge.amount_refunded<0||charge.amount_refunded>b.amountPence)return null;
 if(refundList.object!=="list"||refundList.has_more!==false||!Array.isArray(refundList.data)||refundList.data.length>100)return null;
 const refunds:VerifiedLivePayment["refunds"]=[];
 for(const r of refundList.data){
  if(!r||r.object!=="refund"||!isId(r.id,"re_")||r.charge!==charge.id||r.payment_intent!==b._id||r.currency!=="gbp"||!amount(r.amount)||!date(r.created)||("livemode" in r&&r.livemode!==true))return null;
  // Failed/cancelled refunds must not be posted; pending or ambiguous ones need review.
  if(r.status==="failed"||r.status==="canceled")continue;
  if(r.status!=="succeeded")return null;
  refunds.push({id:r.id,amountPence:r.amount,date:date(r.created)});
 }
 if(new Set(refunds.map(r=>r.id)).size!==refunds.length||refunds.reduce((n,r)=>n+r.amountPence,0)!==charge.amount_refunded)return null;
 return {accountId:b.accountId,intentId:b._id,chargeId:charge.id,amountPence:b.amountPence,date:date(charge.created),refunds};
}
