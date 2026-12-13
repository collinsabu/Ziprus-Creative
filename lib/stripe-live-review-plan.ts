export const maxManualRetries=3;
export function reviewRetryAllowed(eventId:string,kind:string,state:string,retries:number,reason:string){
 return /^evt_[A-Za-z0-9_]{1,200}$/.test(eventId)&&state==="review"&&["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.expired","charge.refunded","refund.created","refund.updated","refund.failed"].includes(kind)&&Number.isSafeInteger(retries)&&retries>=0&&retries<maxManualRetries&&reason.trim().length>=10&&reason.trim().length<=500;
}
