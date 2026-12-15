import "server-only";
import type {Quote} from "@/lib/customer-projects";
import type {Job} from "@/lib/creative-jobs";
import {financeTotals,type JobFinance} from "@/lib/creative-finance";
import {instalmentReleaseMatches,type InstalmentContext} from "@/lib/commercial-instalment-release-plan";
import type {ContractBillingBinding} from "@/lib/commercial-finance-binding-plan";
import {settledHistoryValid} from "@/lib/stripe-live-settlement-plan";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {contractBillingBinding,contractBillingMatches,contractConfirmationRecorded} from "@/lib/commercial-finance-binding-plan";
export async function commercialPaymentBinding(q:Quote,j:Job,f:JobFinance){
 const a=q.commercialAgreement;if(!a)return null;
 const p=await policyForAgreement(a);
 if(!p||p._id!==process.env.CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION)return null;
 const b=contractBillingBinding(q,j,p);
 if(!b||!contractBillingMatches(f,b)||!contractConfirmationRecorded(q,b))return null;
 if(f.stripeLiveLock&&(f.stripeLiveLock.agreementDigest!==b.agreementDigest||f.stripeLiveLock.approvedDepositPence!==b.depositPence))return null;
 return b;
}

 // Call only after the existing verified agreement, confirmation and unresolved-event checks.
export function instalmentContext(q:Quote,j:Job,f:JobFinance,b:ContractBillingBinding,accountId:string):InstalmentContext{
 return {quoteId:q._id,customerId:q.customerId,agreementDigest:b.agreementDigest,quoteRevision:q.revision,financeRevision:f.revision,jobRevision:j.revision,jobStatus:j.status,totalPence:f.totalPence,depositPence:f.depositPence,paidPence:financeTotals(f).paid,verifiedContract:true,verifiedConfirmation:true,verifiedLedger:settledHistoryValid(f,accountId),unresolved:false,reservationExists:!!f.stripeLiveReservation};
}
// Before reservation bind the current revisions; afterwards bind the same release
// digest to the reservation, allowing finance revisions from session persistence.
export function approvedInstalmentMatches(q:Quote,j:Job,f:JobFinance,b:ContractBillingBinding,accountId:string,now:string){
 const release=f.stripeLiveInstalmentRelease,r=f.stripeLiveReservation;
 if(!release||!f.stripeLiveLock||!release.releasedBy||!f.stripeLiveLock.approvedBy)return false;
 const context=instalmentContext(q,j,f,b,accountId);
 if(!r)return instalmentReleaseMatches(context,release,now);
 if(r.instalmentReleaseDigest!==release.digest||r.purpose!==release.purpose||r.amountPence!==release.amountPence||r.quoteId!==q._id||r.quoteRevision!==q.revision||r.customerId!==q.customerId||r.accountId!==accountId||f.revision<=release.financeRevision||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)<Math.max(Date.parse(release.notBefore),Date.parse(release.releasedAt)))return false;
 return instalmentReleaseMatches({...context,financeRevision:release.financeRevision,reservationExists:false},release,now);
}
