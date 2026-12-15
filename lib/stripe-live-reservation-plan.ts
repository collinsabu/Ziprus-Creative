export type CheckoutPurpose="deposit"|"balance";
export type CheckoutReservation={id:string;accountId:string;customerId:string;quoteId:string;quoteRevision:number;amountPence:number;purpose:CheckoutPurpose;createdAt:string;expiresAt:string;state:"reserved";idempotencyKey:string;sessionId?:string;instalmentReleaseDigest?:string};
type Scope={accountId:string;customerId:string;quoteId:string;quoteRevision:number};
type Billing=Scope&{total:number;deposit:number;net:number;revision:number;approved:boolean;hasManualHistory:boolean;reservation?:CheckoutReservation};
const uuid=(v:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const integer=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999;
export function planCheckoutReservation(b:Billing,request:Scope&{revision:number;purpose:string;expectedPence:number},id:string,now:string){
 const blocked=(reason:string)=>({state:"review" as const,reason});
 if(!b.approved||b.hasManualHistory||!uuid(b.quoteId)||!uuid(id)||!/^acct_[A-Za-z0-9]+$/.test(b.accountId)||!b.customerId||!Number.isSafeInteger(b.quoteRevision)||b.quoteRevision<1||!Number.isSafeInteger(b.revision)||b.revision<1||!integer(b.total)||!integer(b.deposit)||!integer(b.net)||b.total<30||b.deposit>b.total||b.net>b.total||!Number.isFinite(Date.parse(now)))return blocked("Billing approval or history requires review");
 if(request.accountId!==b.accountId||request.customerId!==b.customerId||request.quoteId!==b.quoteId||request.quoteRevision!==b.quoteRevision||request.revision!==b.revision)return blocked("Ownership or revision changed");
 const purpose:CheckoutPurpose=b.net<b.deposit?"deposit":"balance",amountPence=purpose==="deposit"?b.deposit-b.net:b.total-b.net;
 if(amountPence<30||amountPence>99999999||request.purpose!==purpose||request.expectedPence!==amountPence)return blocked("Payment amount or stage changed");
 if(b.reservation){
  const r=b.reservation;
  if(r.state!=="reserved"||!uuid(r.id)||r.accountId!==b.accountId||r.customerId!==b.customerId||r.quoteId!==b.quoteId||r.quoteRevision!==b.quoteRevision||r.amountPence!==amountPence||r.purpose!==purpose||r.idempotencyKey!=="zc-live-checkout-v1-"+r.id||!Number.isFinite(Date.parse(r.createdAt))||!Number.isFinite(Date.parse(r.expiresAt))||Date.parse(r.expiresAt)<=Date.parse(now))return blocked("Existing reservation requires provider recovery");
  return {state:"existing" as const,reservation:r};
 }
 const reservation:CheckoutReservation={id,accountId:b.accountId,customerId:b.customerId,quoteId:b.quoteId,quoteRevision:b.quoteRevision,amountPence,purpose,createdAt:now,expiresAt:new Date(Date.parse(now)+3600000).toISOString(),state:"reserved",idempotencyKey:"zc-live-checkout-v1-"+id};
 return {state:"ready" as const,reservation};
}
// Pure request preparation only. No Stripe call or payable link is generated here.
export function checkoutRequest(r:CheckoutReservation,now:string){
 const age=Date.parse(now)-Date.parse(r.createdAt),remaining=Date.parse(r.expiresAt)-Date.parse(now);
 if(!uuid(r.id)||!uuid(r.quoteId)||r.state!=="reserved"||!["deposit","balance"].includes(r.purpose)||!integer(r.amountPence)||r.amountPence<30||r.amountPence>99999999||r.idempotencyKey!=="zc-live-checkout-v1-"+r.id||!Number.isFinite(age)||age<0||!Number.isFinite(remaining)||remaining<1800000||remaining>86400000)return null;
 const back="https://zipruscreative.co.uk/account/quotations#quote-"+r.quoteId;
 return {idempotencyKey:r.idempotencyKey,params:{"mode":"payment","payment_method_types[0]":"card","adaptive_pricing[enabled]":"false","automatic_tax[enabled]":"false","client_reference_id":r.id,"line_items[0][quantity]":"1","line_items[0][price_data][currency]":"gbp","line_items[0][price_data][unit_amount]":String(r.amountPence),"line_items[0][price_data][product_data][name]":r.purpose==="deposit"?"Quotation deposit":"Quotation balance","metadata[reservation_id]":r.id,"payment_intent_data[metadata][reservation_id]":r.id,"success_url":back,"cancel_url":back,"expires_at":String(Math.floor(Date.parse(r.expiresAt)/1000))}};
}
