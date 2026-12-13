import type {CheckoutReservation} from "./stripe-live-reservation-plan";
import type {LiveBinding} from "./stripe-live-evidence";
import type {LiveEntry,VerifiedLivePayment} from "./stripe-live-ledger-plan";
export type SettledCheckout={reservationId:string;sessionId:string;intentId:string;accountId:string;amountPence:number;purpose:"deposit"|"balance";settledAt:Date};
type Billing={_id:string;totalPence:number;depositPence:number;entries:LiveEntry[];stripeLiveSettled?:SettledCheckout[];stripeLiveReservation?:CheckoutReservation};
export function settledHistoryValid(f:Billing,accountId:string){
 if(!Number.isSafeInteger(f.totalPence)||f.totalPence<30||!Number.isSafeInteger(f.depositPence)||f.depositPence<0||f.depositPence>f.totalPence||!Array.isArray(f.entries))return false;
 const history=f.stripeLiveSettled??[],payments=f.entries.filter(e=>e.kind!=="expense");
 if(!Array.isArray(history)||history.length>2||payments.length!==history.length||new Set(history.map(h=>h.intentId)).size!==history.length||new Set(history.map(h=>h.sessionId)).size!==history.length||new Set(history.map(h=>h.reservationId)).size!==history.length||new Set(payments.map(p=>p.id)).size!==payments.length)return false;
 let net=0;
 for(const h of history){
  const purpose=net<f.depositPence?"deposit":"balance",amount=purpose==="deposit"?f.depositPence-net:f.totalPence-net;
  const p=payments.find(x=>x.id==="stripe-payment:"+h.intentId);
  if(h.accountId!==accountId||h.purpose!==purpose||h.amountPence!==amount||amount<30||!Number.isSafeInteger(amount)||!/^cs_live_[A-Za-z0-9_]+$/.test(h.sessionId)||!/^pi_[A-Za-z0-9_]+$/.test(h.intentId)||!p||p.kind!=="payment"||p.voidedAt||p.amountPence!==amount||p.stripeLive?.accountId!==accountId||p.stripeLive.intentId!==h.intentId||!/^ch_[A-Za-z0-9_]+$/.test(p.stripeLive.chargeId)||p.stripeLive.refundId)return false;
  net+=amount;
 }
 return net<=f.totalPence;
}
export function settlementPlan(f:Billing,b:LiveBinding,e:VerifiedLivePayment,now:Date){
 const review=(reason:string)=>({state:"review" as const,reason});
 const history=f.stripeLiveSettled??[],r=f.stripeLiveReservation;
 if(!Array.isArray(history)||b.jobId!==f._id||b.accountId!==e.accountId||b._id!==e.intentId||b.amountPence!==e.amountPence)return review("Binding evidence conflict");
 const old=history.find(h=>h.intentId===b._id);
 if(old){
  const payment=f.entries.find(p=>p.id==="stripe-payment:"+b._id&&p.kind==="payment"&&!p.voidedAt&&p.amountPence===b.amountPence&&p.stripeLive?.accountId===b.accountId&&p.stripeLive.intentId===b._id&&p.stripeLive.chargeId===e.chargeId);
  return payment&&old.reservationId===b.clientReference&&old.sessionId===b.sessionId&&old.accountId===b.accountId&&old.amountPence===b.amountPence?{state:"already" as const}:review("Settlement history conflict");
 }
 if(!r||r.id!==b.clientReference||r.sessionId!==b.sessionId||r.accountId!==b.accountId||r.customerId!==b.customerId||r.quoteId!==b.jobId||r.quoteRevision!==b.quoteRevision||r.amountPence!==b.amountPence)return review("Reservation mismatch");
 if(!settledHistoryValid(f,b.accountId)||e.refunds.length||history.length>=2)return review("Refund or settlement history requires review");
 const net=history.reduce((n,h)=>n+h.amountPence,0),purpose=net<f.depositPence?"deposit":"balance",amount=purpose==="deposit"?f.depositPence-net:f.totalPence-net;
 if(r.purpose!==purpose||r.amountPence!==amount||amount<30||!Number.isSafeInteger(amount)||!Number.isFinite(now.getTime()))return review("Reserved amount changed");
 const record:SettledCheckout={reservationId:r.id,sessionId:b.sessionId,intentId:b._id,accountId:b.accountId,amountPence:amount,purpose,settledAt:now};
 return {state:"close" as const,record};
}
