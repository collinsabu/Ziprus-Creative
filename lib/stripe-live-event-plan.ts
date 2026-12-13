type Obj=Record<string,unknown>;
const record=(v:unknown):Obj=>v&&typeof v==="object"&&!Array.isArray(v)?v as Obj:{};
const id=(v:unknown,p:string):v is string=>typeof v==="string"&&v.startsWith(p)&&v.length>p.length&&/^[A-Za-z0-9_]{1,240}$/.test(v);
export type LiveEventRef={eventId:string;kind:string;objectId:string;intentId:string|null;sessionId:string|null;chargeId:string|null;created:number};
export function liveEventRef(value:unknown,accountId:string):{state:"accepted";event:LiveEventRef}|{state:"ignored"|"invalid"}{
 const e=record(value),o=record(record(e.data).object);
 // This is a direct-account endpoint, not a Connect or organisation destination.
 if(e.object!=="event"||e.livemode!==true||!id(e.id,"evt_")||typeof e.type!=="string"||typeof e.created!=="number"||!Number.isSafeInteger(e.created)||e.created<=0||!id(accountId,"acct_")||(e.account!=null&&e.account!==accountId)||e.context!=null)return {state:"invalid"};
 let intentId:string|null=null,sessionId:string|null=null,chargeId:string|null=null;
 if(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"].includes(e.type)){
  if(o.object!=="checkout.session"||!id(o.id,"cs_live_")||o.livemode!==true)return {state:"invalid"};
  sessionId=o.id;if(id(o.payment_intent,"pi_"))intentId=o.payment_intent;
 }else if(e.type==="charge.refunded"){
  if(o.object!=="charge"||!id(o.id,"ch_")||o.livemode!==true)return {state:"invalid"};
  chargeId=o.id;if(id(o.payment_intent,"pi_"))intentId=o.payment_intent;
 }else if(["refund.created","refund.updated","refund.failed"].includes(e.type)){
  if(o.object!=="refund"||!id(o.id,"re_")||(o.livemode!=null&&o.livemode!==true))return {state:"invalid"};
  if(id(o.charge,"ch_"))chargeId=o.charge;if(id(o.payment_intent,"pi_"))intentId=o.payment_intent;
  if(!chargeId&&!intentId)return {state:"invalid"};
 }else if(["charge.dispute.created","charge.dispute.updated","charge.dispute.closed","charge.dispute.funds_withdrawn","charge.dispute.funds_reinstated"].includes(e.type)){
  if(o.object!=="dispute"||!id(o.id,"dp_")||!id(o.charge,"ch_")||(o.livemode!=null&&o.livemode!==true))return {state:"invalid"};
  chargeId=o.charge;if(id(o.payment_intent,"pi_"))intentId=o.payment_intent;
 }else return {state:"ignored"};
 return {state:"accepted",event:{eventId:e.id,kind:e.type,objectId:o.id as string,intentId,sessionId,chargeId,created:e.created}};
}
