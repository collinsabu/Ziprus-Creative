import {agreementDraftMatches,type AgreementDraft} from "./commercial-agreement-plan";
import {approvedPolicyMatches,type ApprovedPolicy} from "./commercial-policy-registry-plan";
export type AgreementPublication={policyVersion:string;policyDigest:string;agreementDigest:string;publishedBy:string;publishedAt:Date;quoteRevision:number};
export type AgreementDecision={decision:"accepted"|"declined";customerId:string;agreementDigest:string;policyVersion:string;policyDigest:string;quoteRevision:number;decidedAt:Date;customerTypeConfirmed:boolean;paymentObligationConfirmed:boolean};
type ContractQuote=Parameters<typeof agreementDraftMatches>[0]&{commercialAgreement?:AgreementDraft;commercialPublication?:AgreementPublication;commercialDecision?:AgreementDecision};
export function contractReleaseAllowed(p:{production:boolean;enabled:boolean;confirmationReady:boolean;vatStatus:string;policyVersion:string}){
 return p.production&&p.enabled&&p.confirmationReady&&p.vatStatus==="not-registered"&&/^\d{4}-\d{2}-\d{2}-v[1-9]\d{0,3}$/.test(p.policyVersion);
}
const validTime=(d:Date)=>d instanceof Date&&Number.isFinite(d.getTime());
const goods=(a:AgreementDraft)=>["standard-goods","personalised-goods"].includes(a.billing.supplyType);
export function planAgreementPublication(q:ContractQuote,p:ApprovedPolicy|null,owner:string,now:Date,confirmed:boolean,configuredVersion:string):AgreementPublication|null{
 const a=q.commercialAgreement;
 if(!confirmed||!owner||!validTime(now)||q.status!=="draft"||!a||q.commercialPublication||q.commercialDecision||!goods(a)||!agreementDraftMatches(q,a)||q.expiresAt<=now||!p||!approvedPolicyMatches(p,a.policyVersion,a.termsText)||p._id!==configuredVersion||p.approvedAt.getTime()>now.getTime()||Date.parse(a.preparedAt)>now.getTime()||q.revision>=Number.MAX_SAFE_INTEGER)return null;
 return {policyVersion:p._id,policyDigest:p.digest,agreementDigest:a.digest,publishedBy:owner,publishedAt:now,quoteRevision:q.revision+1};
}
export function publishedAgreementMatches(q:ContractQuote,p:ApprovedPolicy|null){
 const a=q.commercialAgreement,v=q.commercialPublication;
 if(!a||!v||!p||q.status!=="awaiting"||q.commercialDecision||!goods(a)||q.revision!==v.quoteRevision||q.revision!==a.quoteRevision+1||v.agreementDigest!==a.digest||v.policyVersion!==p._id||v.policyDigest!==p.digest||!v.publishedBy||!validTime(v.publishedAt)||!approvedPolicyMatches(p,a.policyVersion,a.termsText)||v.publishedAt.getTime()<Math.max(Date.parse(a.preparedAt),p.approvedAt.getTime())||v.publishedAt>=q.expiresAt)return false;
 return agreementDraftMatches({...q,revision:a.quoteRevision},a);
}
export function planAgreementDecision(q:ContractQuote,p:ApprovedPolicy|null,r:{customerId:string;revision:number;digest:string;decision:string;customerTypeConfirmed:boolean;paymentObligationConfirmed:boolean},now:Date):AgreementDecision|null{
 const a=q.commercialAgreement,v=q.commercialPublication;
 if(!a||!v||!publishedAgreementMatches(q,p)||!validTime(now)||now<v.publishedAt||q.expiresAt<=now||q.revision>=Number.MAX_SAFE_INTEGER||r.customerId!==q.customerId||r.revision!==q.revision||r.digest!==a.digest||(r.decision!=="accepted"&&r.decision!=="declined")||r.decision==="accepted"&&(!r.customerTypeConfirmed||!r.paymentObligationConfirmed))return null;
 return {decision:r.decision,customerId:q.customerId,agreementDigest:a.digest,policyVersion:v.policyVersion,policyDigest:v.policyDigest,quoteRevision:q.revision+1,decidedAt:now,customerTypeConfirmed:r.decision==="accepted"&&r.customerTypeConfirmed,paymentObligationConfirmed:r.decision==="accepted"&&r.paymentObligationConfirmed};
}
