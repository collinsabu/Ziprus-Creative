import "server-only";
import {quotations} from "@/lib/customer-projects";
import {jobs} from "@/lib/creative-jobs";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {contractBillingBinding,isStructuredQuote,contractBillingMatches,contractConfirmationRecorded} from "@/lib/commercial-finance-binding-plan";
import type {JobFinance} from "@/lib/creative-finance";
export async function billingContractForJob(id:string){
 const [q,j]=await Promise.all([(await quotations()).findOne({_id:id}),(await jobs()).findOne({_id:id})]);
 if(!q||!j||q.status!=="accepted"||j.customerId!==q.customerId||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||j.totalPence!==q.totalPence||j.status==="cancelled")return {state:"review" as const};
 if(!isStructuredQuote(q))return {state:"legacy" as const};
 const p=q.commercialAgreement?await policyForAgreement(q.commercialAgreement):null,b=contractBillingBinding(q,j,p);
 return b?{state:"bound" as const,binding:b,confirmation:contractConfirmationRecorded(q,b)}:{state:"review" as const};
}
export function financeContractAllows(c:Awaited<ReturnType<typeof billingContractForJob>>,f:JobFinance){
 return c.state==="legacy"?!f.contractBilling:c.state==="bound"&&contractBillingMatches(f,c.binding);
}
