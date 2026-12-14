import {createHash} from "node:crypto";
import {payableJobStatus} from "./stripe-live-customer-plan";

// Pure planning foundation. Callers must authenticate the owner, read verified
// contract/ledger evidence and commit with a compare-and-set. No provider calls.
export type InstalmentPurpose="deposit"|"balance";
export type InstalmentContext={
 quoteId:string; customerId:string; agreementDigest:string; quoteRevision:number;
 financeRevision:number; jobRevision:number; jobStatus:string; totalPence:number;
 depositPence:number; paidPence:number; verifiedContract:boolean;
 verifiedConfirmation:boolean; verifiedLedger:boolean; unresolved:boolean;
 reservationExists:boolean;
};
export type InstalmentRelease={
 schema:1; quoteId:string; customerId:string; agreementDigest:string; quoteRevision:number;
 financeRevision:number; jobRevision:number; purpose:InstalmentPurpose;
 amountPence:number; paidPence:number; notBefore:string; releasedAt:string;
 releasedBy:string; reason:string; digest:string;
};
type ReleaseInput={purpose:InstalmentPurpose;amountPence:number;notBefore:string;ownerId:string;reason:string;confirmed:boolean;termsReviewed:boolean};
const uuid=(s:string)=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const digest=(s:string)=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const money=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=99999999;
const rev=(n:number)=>Number.isSafeInteger(n)&&n>=1;
const iso=(s:string)=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const clean=(s:string,min:number,max:number)=>typeof s==="string"&&s.trim()===s&&s.length>=min&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
function fingerprint(r:Omit<InstalmentRelease,"digest">){
 return createHash("sha256").update(JSON.stringify([r.schema,r.quoteId,r.customerId,r.agreementDigest,r.quoteRevision,r.financeRevision,r.jobRevision,r.purpose,r.amountPence,r.paidPence,r.notBefore,r.releasedAt,r.releasedBy,r.reason])).digest("hex");
}
export function instalmentCandidate(c:InstalmentContext){
 if(!c||!uuid(c.quoteId)||!clean(c.customerId,1,254)||!digest(c.agreementDigest)||!rev(c.quoteRevision)||!rev(c.financeRevision)||!rev(c.jobRevision)||!payableJobStatus(c.jobStatus)||c.verifiedContract!==true||c.verifiedConfirmation!==true||c.verifiedLedger!==true||c.unresolved!==false||c.reservationExists!==false||![c.totalPence,c.depositPence,c.paidPence].every(money)||c.totalPence<30||c.depositPence>c.totalPence||c.paidPence>c.totalPence)return null;
 if(c.paidPence===c.totalPence)return null;
 const purpose:InstalmentPurpose=c.paidPence<c.depositPence?"deposit":"balance";
 const amountPence=(purpose==="deposit"?c.depositPence:c.totalPence)-c.paidPence;
 return amountPence>=30?{purpose,amountPence}:null;
}
export function planInstalmentRelease(c:InstalmentContext,input:ReleaseInput,now:string):InstalmentRelease|null{
 const p=instalmentCandidate(c);
 if(!p||!input||input.confirmed!==true||input.termsReviewed!==true||input.purpose!==p.purpose||input.amountPence!==p.amountPence||!clean(input.ownerId,1,254)||!clean(input.reason,10,500)||!iso(now)||!iso(input.notBefore))return null;
 const r:Omit<InstalmentRelease,"digest">={schema:1,quoteId:c.quoteId,customerId:c.customerId,agreementDigest:c.agreementDigest,quoteRevision:c.quoteRevision,financeRevision:c.financeRevision,jobRevision:c.jobRevision,purpose:p.purpose,amountPence:p.amountPence,paidPence:c.paidPence,notBefore:input.notBefore,releasedAt:now,releasedBy:input.ownerId,reason:input.reason};
 return {...r,digest:fingerprint(r)};
}
// For the first reservation only. A future reservation adapter must bind the
// release digest atomically and handle already-open Stripe sessions separately.
export function instalmentReleaseMatches(c:InstalmentContext,r:InstalmentRelease|null|undefined,now:string){
 try{
  if(!r||r.schema!==1||!iso(now)||!iso(r.releasedAt)||!iso(r.notBefore)||Date.parse(now)<Math.max(Date.parse(r.releasedAt),Date.parse(r.notBefore))||r.digest!==fingerprint(r))return false;
  const expected=planInstalmentRelease(c,{purpose:r.purpose,amountPence:r.amountPence,notBefore:r.notBefore,ownerId:r.releasedBy,reason:r.reason,confirmed:true,termsReviewed:true},r.releasedAt);
  return !!expected&&expected.digest===r.digest;
 }catch{return false;}
}
