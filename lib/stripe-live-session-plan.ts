import type {CheckoutReservation} from "./stripe-live-reservation-plan";
import type {LiveBinding} from "./stripe-live-evidence";
type Data=Record<string,unknown>;
const id=(v:unknown,p:string):v is string=>typeof v==="string"&&v.startsWith(p)&&v.length>p.length&&/^[A-Za-z0-9_]{1,240}$/.test(v);
const object=(v:unknown):Data=>v&&typeof v==="object"&&!Array.isArray(v)?v as Data:{};
export function sessionMatches(r:CheckoutReservation,s:Data){
 return r.state==="reserved"&&id(s.id,"cs_live_")&&(!r.sessionId||r.sessionId===s.id)&&s.object==="checkout.session"&&s.livemode===true&&s.mode==="payment"&&s.currency==="gbp"&&s.amount_total===r.amountPence&&s.client_reference_id===r.id&&object(s.metadata).reservation_id===r.id&&s.expires_at===Math.floor(Date.parse(r.expiresAt)/1000);
}
export function checkoutUrl(r:CheckoutReservation,s:Data,now:number){
 if(!sessionMatches(r,s)||s.status!=="open"||s.payment_status!=="unpaid"||typeof s.expires_at!=="number"||s.expires_at*1000<=now||typeof s.url!=="string")return null;
 try{const u=new URL(s.url);return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/c/pay/")?s.url:null;}catch{return null;}
}
// Paid binding can be derived only after the session identity has been saved.
export function bindingFromPaidSession(r:CheckoutReservation,s:Data):LiveBinding|null{
 if(!r.sessionId||!sessionMatches(r,s)||s.status!=="complete"||s.payment_status!=="paid"||!id(s.payment_intent,"pi_"))return null;
 return {_id:s.payment_intent,sessionId:r.sessionId,accountId:r.accountId,jobId:r.quoteId,customerId:r.customerId,quoteRevision:r.quoteRevision,amountPence:r.amountPence,clientReference:r.id};
}
