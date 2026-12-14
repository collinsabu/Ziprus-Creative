export type ChargeReview={state:"matched"|"refunded"|"part-refunded"|"disputed"|"review";refundedPence:number|null};
export function checkTestCharge(intent:Record<string,unknown>,charge:Record<string,unknown>,amount:number):ChargeReview{
 const review:ChargeReview={state:"review",refundedPence:null};
 if(!Number.isSafeInteger(amount)||amount<=0||intent.object!=="payment_intent"||intent.livemode!==false||typeof intent.id!=="string"||!/^pi_[A-Za-z0-9_]+$/.test(intent.id)||intent.currency!=="gbp"||intent.status!=="succeeded"||intent.amount!==amount||intent.amount_received!==amount)return review;
 if(charge.object!=="charge"||charge.livemode!==false||typeof charge.id!=="string"||!/^ch_[A-Za-z0-9_]+$/.test(charge.id)||intent.latest_charge!==charge.id||charge.payment_intent!==intent.id||charge.currency!=="gbp"||charge.status!=="succeeded"||charge.paid!==true||charge.captured!==true||charge.amount!==amount||charge.amount_captured!==amount)return review;
 const refunded=charge.amount_refunded;
 if(typeof refunded!=="number"||!Number.isSafeInteger(refunded)||refunded<0||refunded>amount||typeof charge.disputed!=="boolean")return review;
 return {state:charge.disputed?"disputed":refunded===amount?"refunded":refunded>0?"part-refunded":"matched",refundedPence:refunded};
}

// The caller must first verify the signed event envelope is sandbox-only.
// Stripe refund snapshots can omit livemode; charge snapshots must include it.
export function validTestRefundObject(item:unknown,chargeEvent:boolean):item is Record<string,unknown>{
 if(!item||typeof item!=="object"||Array.isArray(item))return false;
 const o=item as Record<string,unknown>;
 return chargeEvent?o.object==="charge"&&o.livemode===false:o.object==="refund"&&(o.livemode===undefined||o.livemode===false);
}
