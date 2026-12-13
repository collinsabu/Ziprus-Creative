import type {LiveEntry} from "./stripe-live-ledger-plan";
import type {LiveBinding} from "./stripe-live-evidence";
import type {SettledCheckout} from "./stripe-live-settlement-plan";
export type CommercialReceipt={reference:string;quoteReference:string;purpose:"deposit"|"balance";amountPence:number;paymentDate:string;recordedAt:string;refundPence:number;netPence:number};
type Billing={_id:string;quoteReference:string;entries:LiveEntry[];stripeLiveSettled?:SettledCheckout[]};
export function commercialReceipt(f:Billing,b:LiveBinding,s:SettledCheckout):CommercialReceipt|null{
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(f._id)||f.quoteReference!=="ZC-Q-"+f._id.toUpperCase()||b.jobId!==f._id||s.accountId!==b.accountId||s.intentId!==b._id||s.sessionId!==b.sessionId||s.reservationId!==b.clientReference||s.amountPence!==b.amountPence||!["deposit","balance"].includes(s.purpose)||!Number.isSafeInteger(s.amountPence)||s.amountPence<30||s.amountPence>99999999||!/^pi_[A-Za-z0-9_]{1,200}$/.test(b._id)||!/^cs_live_[A-Za-z0-9_]{1,200}$/.test(b.sessionId)||!/^acct_[A-Za-z0-9]+$/.test(b.accountId)||!(s.settledAt instanceof Date)||!Number.isFinite(s.settledAt.getTime())||!Array.isArray(f.entries)||!Array.isArray(f.stripeLiveSettled)||f.stripeLiveSettled.filter(x=>x.intentId===b._id).length!==1)return null;
 const entries=f.entries.filter(e=>e.stripeLive?.intentId===b._id),payments=entries.filter(e=>e.kind==="payment"),p=payments[0];
 if(payments.length!==1||!p||p.id!=="stripe-payment:"+b._id||p.amountPence!==b.amountPence||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||!Number.isFinite(Date.parse(p.date))||!p.stripeLive||!/^ch_[A-Za-z0-9_]+$/.test(p.stripeLive.chargeId)||p.stripeLive.refundId||new Set(entries.map(e=>e.id)).size!==entries.length||entries.some(e=>e.voidedAt||e.stripeLive?.accountId!==b.accountId||e.stripeLive?.chargeId!==p.stripeLive?.chargeId||!Number.isSafeInteger(e.amountPence)||e.amountPence<=0||!(e.kind==="payment"||e.kind==="refund"&&!!e.stripeLive?.refundId&&/^re_[A-Za-z0-9_]+$/.test(e.stripeLive.refundId)&&e.id==="stripe-refund:"+e.stripeLive.refundId)))return null;
 const refundPence=entries.filter(e=>e.kind==="refund").reduce((n,e)=>n+e.amountPence,0);
 if(refundPence>p.amountPence)return null;
 return {reference:"ZC-R-"+f._id.toUpperCase()+"-"+(s.purpose==="deposit"?"D":"B"),quoteReference:f.quoteReference,purpose:s.purpose,amountPence:p.amountPence,paymentDate:p.date,recordedAt:s.settledAt.toISOString(),refundPence,netPence:p.amountPence-refundPence};
}
