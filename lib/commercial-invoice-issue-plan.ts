import {createHash} from "node:crypto";
import {invoiceDraftMatches,type InvoiceDraft} from "./commercial-invoice-plan";
import type {ApprovedPolicy} from "./commercial-policy-registry-plan";
import type {Job} from "./creative-jobs";
import type {JobFinance} from "./creative-finance";
import type {InvoiceLedgerReview} from "./commercial-invoice-finance-plan";
type AcceptedQuote=Parameters<typeof invoiceDraftMatches>[0];
export type IssuedInvoice={schema:1;reference:string;draftDigest:string;agreementDigest:string;customerId:string;issuedAt:string;issuedBy:string;digest:string};
const fingerprint=(v:Omit<IssuedInvoice,"digest">)=>createHash("sha256").update(JSON.stringify([v.schema,v.reference,v.draftDigest,v.agreementDigest,v.customerId,v.issuedAt,v.issuedBy])).digest("hex");
export function invoiceIssueEnabled(p:{production:boolean;enabled:boolean;nonVat:boolean;workflowVerified:boolean}){return p.production&&p.enabled&&p.nonVat&&p.workflowVerified;}
export function planInvoiceIssue(q:AcceptedQuote,p:ApprovedPolicy|null,i:InvoiceDraft,j:Job|null,f:JobFinance|null,r:InvoiceLedgerReview,owner:string,confirmed:boolean,now:Date):IssuedInvoice|null{
 if(!confirmed||!owner||!(now instanceof Date)||!Number.isFinite(now.getTime())||!invoiceDraftMatches(q,p,i)||now.getTime()<Date.parse(i.preparedAt)||!j||!f||j.status!=="completed"||j._id!==q._id||f._id!==q._id||j.customerId!==q.customerId||j.quoteReference!==q.reference||f.quoteReference!==q.reference||j.totalPence!==i.totalPence||f.totalPence!==i.totalPence||f.depositPence!==i.depositPence||r.state!=="recorded"||r.financeRevision!==f.revision||r.refundedPence!==0||!Number.isSafeInteger(r.netPence)||r.netPence<0||r.netPence>i.totalPence||r.grossPence!==r.netPence||r.outstandingPence!==i.totalPence-r.netPence)return null;
 const v:Omit<IssuedInvoice,"digest">={schema:1,reference:i.reference,draftDigest:i.digest,agreementDigest:i.agreementDigest,customerId:i.customerId,issuedAt:now.toISOString(),issuedBy:owner};
 return {...v,digest:fingerprint(v)};
}
export function issuedInvoiceMatches(q:AcceptedQuote,p:ApprovedPolicy|null,i:InvoiceDraft|undefined,v:IssuedInvoice|undefined){
 try{return !!i&&!!v&&invoiceDraftMatches(q,p,i)&&v.schema===1&&v.reference===i.reference&&v.draftDigest===i.digest&&v.agreementDigest===i.agreementDigest&&v.customerId===q.customerId&&!!v.issuedBy&&Number.isFinite(Date.parse(v.issuedAt))&&new Date(v.issuedAt).toISOString()===v.issuedAt&&Date.parse(v.issuedAt)>=Date.parse(i.preparedAt)&&v.digest===fingerprint(v);}catch{return false;}
}
