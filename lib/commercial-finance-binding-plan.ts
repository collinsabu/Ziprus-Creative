import type {Quote} from "./customer-projects";
import type {Job} from "./creative-jobs";
import type {JobFinance} from "./creative-finance";
import type {ApprovedPolicy} from "./commercial-policy-registry-plan";
import {acceptedAgreementMatches} from "./commercial-contract-plan";
export type ContractBillingBinding={agreementDigest:string;quoteRevision:number;customerId:string;depositPence:number;totalPence:number};
export const isStructuredQuote=(q:Quote)=>!!(q.commercialDraft||q.commercialAgreement||q.commercialPublication||q.commercialDecision||q.commercialConfirmation);
export function contractBillingBinding(q:Quote|null,j:Job|null,p:ApprovedPolicy|null):ContractBillingBinding|null{
 try{
  if(!q||!j||j._id!==q._id||j.customerId!==q.customerId||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||j.totalPence!==q.totalPence||j.status==="cancelled"||!acceptedAgreementMatches(q,p)||!q.commercialAgreement||!q.commercialDecision||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision.decidedAt.getTime())return null;
  const a=q.commercialAgreement;
  return {agreementDigest:a.digest,quoteRevision:q.revision,customerId:q.customerId,depositPence:a.billing.depositPence,totalPence:a.billing.totalPence};
 }catch{return null;}
}
export function contractBillingMatches(f:JobFinance,b:ContractBillingBinding){
 const s=f.contractBilling;
 return !!s&&s.agreementDigest===b.agreementDigest&&s.quoteRevision===b.quoteRevision&&s.customerId===b.customerId&&s.depositPence===b.depositPence&&s.totalPence===b.totalPence&&f.totalPence===b.totalPence&&f.depositPence===b.depositPence;
}
export function contractConfirmationRecorded(q:Quote,b:ContractBillingBinding){
 const n=q.commercialConfirmation,d=q.commercialDecision;
 return !!n&&!!d&&n.state==="accepted"&&n.agreementDigest===b.agreementDigest&&n.createdAt instanceof Date&&n.createdAt.getTime()===d.decidedAt.getTime()&&n.completedAt instanceof Date&&Number.isFinite(n.completedAt.getTime())&&n.completedAt>=n.createdAt&&typeof n.providerId==="string"&&/^[A-Za-z0-9-]{1,100}$/.test(n.providerId);
}
