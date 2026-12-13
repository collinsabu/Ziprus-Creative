// Pure, provider-independent posting planner. Currency values are integer pence.
export type StripeIdentity={accountId:string;intentId:string;chargeId:string;refundId?:string};
export type LiveEntry={id:string;kind:"payment"|"expense"|"refund";amountPence:number;date:string;voidedAt?:unknown;stripeLive?:StripeIdentity};
export type VerifiedLivePayment={accountId:string;intentId:string;chargeId:string;amountPence:number;date:string;refunds:{id:string;amountPence:number;date:string}[]};
type Proposed={id:string;kind:"payment"|"refund";amountPence:number;date:string;stripeLive:StripeIdentity};
const money=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=999999999;
const validDate=(s:string)=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const identity=(s:string,p:string)=>typeof s==="string"&&s.startsWith(p)&&/^[A-Za-z0-9_]{1,200}$/.test(s)&&s.length>p.length;
export function planLivePosting(total:number,entries:LiveEntry[],e:VerifiedLivePayment){
 const review=(reason:string)=>({state:"review" as const,reason});
 if(!money(total)||!money(e.amountPence)||!identity(e.accountId,"acct_")||!identity(e.intentId,"pi_")||!identity(e.chargeId,"ch_")||!validDate(e.date)||!Array.isArray(entries)||entries.length>500||!Array.isArray(e.refunds)||e.refunds.length>100)return review("Invalid evidence");
 if(e.refunds.some(r=>!identity(r.id,"re_")||!money(r.amountPence)||!validDate(r.date)||r.date<e.date)||new Set(e.refunds.map(r=>r.id)).size!==e.refunds.length||e.refunds.reduce((n,r)=>n+r.amountPence,0)>e.amountPence)return review("Invalid refund evidence");
 if(new Set(entries.map(v=>v.id)).size!==entries.length)return review("Duplicate existing entries");
 const financial=entries.filter(v=>v.kind!=="expense");
 if(financial.some(v=>!["payment","refund"].includes(v.kind)||!v.stripeLive||v.voidedAt||!money(v.amountPence)||!validDate(v.date)||v.stripeLive.accountId!==e.accountId||!identity(v.stripeLive.intentId,"pi_")||!identity(v.stripeLive.chargeId,"ch_")||(v.kind==="payment"?v.id!=="stripe-payment:"+v.stripeLive.intentId||!!v.stripeLive.refundId:!v.stripeLive.refundId||!identity(v.stripeLive.refundId,"re_")||v.id!=="stripe-refund:"+v.stripeLive.refundId)))return review("Manual, voided or inconsistent payment history");
 const intentIds=[...new Set(financial.map(v=>v.stripeLive!.intentId))];
 for(const id of intentIds){
  const group=financial.filter(v=>v.stripeLive!.intentId===id),payments=group.filter(v=>v.kind==="payment");
  if(payments.length!==1||group.some(v=>v.stripeLive!.chargeId!==payments[0].stripeLive!.chargeId)||group.filter(v=>v.kind==="refund").reduce((n,v)=>n+v.amountPence,0)>payments[0].amountPence)return review("Stored payment and refund history disagrees");
 }
 const current=financial.filter(v=>v.stripeLive!.intentId===e.intentId);
 if(financial.some(v=>v.stripeLive!.intentId!==e.intentId&&(v.stripeLive!.chargeId===e.chargeId||e.refunds.some(r=>r.id===v.stripeLive!.refundId))))return review("Provider identity conflict");
 if(current.some(v=>v.stripeLive!.chargeId!==e.chargeId||v.kind==="payment"&&(v.amountPence!==e.amountPence||v.date!==e.date)||v.kind==="refund"&&!e.refunds.some(r=>r.id===v.stripeLive!.refundId&&r.amountPence===v.amountPence&&r.date===v.date)))return review("Previously posted evidence changed or disappeared");
 const gross=financial.filter(v=>v.kind==="payment").reduce((n,v)=>n+v.amountPence,0);
 const priorRefunds=financial.filter(v=>v.kind==="refund").reduce((n,v)=>n+v.amountPence,0);
 const stripeLive={accountId:e.accountId,intentId:e.intentId,chargeId:e.chargeId},added:Proposed[]=[];
 if(!current.some(v=>v.kind==="payment"))added.push({id:"stripe-payment:"+e.intentId,kind:"payment",amountPence:e.amountPence,date:e.date,stripeLive});
 for(const r of e.refunds)if(!current.some(v=>v.stripeLive!.refundId===r.id))added.push({id:"stripe-refund:"+r.id,kind:"refund",amountPence:r.amountPence,date:r.date,stripeLive:{...stripeLive,refundId:r.id}});
 const nextGross=gross+added.filter(v=>v.kind==="payment").reduce((n,v)=>n+v.amountPence,0);
 const nextRefunds=priorRefunds+added.filter(v=>v.kind==="refund").reduce((n,v)=>n+v.amountPence,0);
 const net=nextGross-nextRefunds;
 if(gross-priorRefunds<0||gross-priorRefunds>total||net<0||net>total||entries.length+added.length>500)return review("Payment exceeds billing value or ledger limits; reconcile manually");
 return {state:"ready" as const,added,gross:nextGross,refunds:nextRefunds,net,balance:total-net};
}
