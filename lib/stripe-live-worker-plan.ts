import type {LiveEventRef} from "./stripe-live-event-plan";
export type QueueState="queued"|"processing"|"complete"|"review";
export type LiveQueueItem=LiveEventRef&{_id:string;accountId:string;state:QueueState;receivedAt:Date;lastDeliveryAt:Date;deliveries:number;attempts?:number;leaseUntil?:Date;claimToken?:string;nextAttemptAt?:Date;processedAt?:Date;outcome?:string;manualRetries?:number;reviewHistory?:{by:string;at:Date;reason:string;previousOutcome:string;previousAttempts:number}[]};
export const maxAttempts=6;
export function workerEventKind(kind:string){
 if(["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(kind))return "checkout";
 if(["charge.refunded","refund.created","refund.updated","refund.failed"].includes(kind))return "refund";
 return "review";
}
export function sameEvent(a:LiveEventRef,b:LiveEventRef){
 return a.eventId===b.eventId&&a.kind===b.kind&&a.objectId===b.objectId&&a.sessionId===b.sessionId&&a.intentId===b.intentId&&a.chargeId===b.chargeId&&a.created===b.created;
}
export function retryPlan(attempt:number,now:number){
 if(!Number.isSafeInteger(attempt)||attempt<1||attempt>=maxAttempts||!Number.isFinite(now))return {state:"review" as const};
 return {state:"queued" as const,nextAttemptAt:new Date(now+Math.min(3600000,60000*2**(attempt-1)))};
}
