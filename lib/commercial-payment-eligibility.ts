import "server-only";
import type {Quote} from "@/lib/customer-projects";
import type {Job} from "@/lib/creative-jobs";
import type {JobFinance} from "@/lib/creative-finance";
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
