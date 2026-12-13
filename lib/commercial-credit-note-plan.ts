import {createHash} from "node:crypto";
import {issuedInvoiceMatches,type IssuedInvoice} from "./commercial-invoice-issue-plan";
import type {InvoiceDraft} from "./commercial-invoice-plan";
import type {ApprovedPolicy} from "./commercial-policy-registry-plan";
type AcceptedQuote=Parameters<typeof issuedInvoiceMatches>[0];
export const creditReasons=["price-adjustment","returned-goods","incorrect-charge","agreed-cancellation"] as const;
export type CreditNoteDraft={schema:1;reference:string;invoiceReference:string;invoiceDigest:string;agreementDigest:string;customerId:string;currency:"GBP";amountPence:number;reason:typeof creditReasons[number];description:string;evidenceReference:string;preparedAt:string;preparedBy:string;digest:string};
const clean=(v:string,min:number,max:number)=>typeof v==="string"&&v.trim()===v&&v.length>=min&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
const fingerprint=(v:Omit<CreditNoteDraft,"digest">)=>createHash("sha256").update(JSON.stringify([v.schema,v.reference,v.invoiceReference,v.invoiceDigest,v.agreementDigest,v.customerId,v.currency,v.amountPence,v.reason,v.description,v.evidenceReference,v.preparedAt,v.preparedBy])).digest("hex");
export function prepareCreditNote(q:AcceptedQuote,p:ApprovedPolicy|null,i:InvoiceDraft|undefined,v:IssuedInvoice|undefined,input:{amountPence:number;reason:string;description:string;evidenceReference:string;preparedBy:string;confirmed:boolean},now:Date):CreditNoteDraft|null{
 if(!i||!v||!issuedInvoiceMatches(q,p,i,v)||!input.confirmed||!(now instanceof Date)||!Number.isFinite(now.getTime())||now.getTime()<Date.parse(v.issuedAt)||!Number.isSafeInteger(input.amountPence)||input.amountPence<1||input.amountPence>i.totalPence||!creditReasons.some(r=>r===input.reason)||!clean(input.description,10,2000)||!clean(input.evidenceReference,3,250)||!clean(input.preparedBy,1,254))return null;
 const draft:Omit<CreditNoteDraft,"digest">={schema:1,reference:"ZC-CN-"+q._id.toUpperCase()+"-01",invoiceReference:v.reference,invoiceDigest:v.digest,agreementDigest:i.agreementDigest,customerId:q.customerId,currency:"GBP",amountPence:input.amountPence,reason:input.reason as CreditNoteDraft["reason"],description:input.description,evidenceReference:input.evidenceReference,preparedAt:now.toISOString(),preparedBy:input.preparedBy};
 return {...draft,digest:fingerprint(draft)};
}
export function creditNoteMatches(q:AcceptedQuote,p:ApprovedPolicy|null,i:InvoiceDraft|undefined,v:IssuedInvoice|undefined,c:CreditNoteDraft|undefined){
 try{if(!c||c.schema!==1||c.digest!==fingerprint(c))return false;const expected=prepareCreditNote(q,p,i,v,{amountPence:c.amountPence,reason:c.reason,description:c.description,evidenceReference:c.evidenceReference,preparedBy:c.preparedBy,confirmed:true},new Date(c.preparedAt));return !!expected&&expected.digest===c.digest;}catch{return false;}
}
export function creditDraftSummary(i:InvoiceDraft,c:CreditNoteDraft){
 const money=(p:number)=>"£"+(p/100).toFixed(2);
 return ["ZIPRUS CREATIVE — CREDIT NOTE DRAFT (NOT ISSUED)",i.business.proprietor+", trading as "+i.business.tradingName,i.business.address,i.business.email,"","Proposed credit reference: "+c.reference,"Original invoice: "+c.invoiceReference,"Bill to: "+i.customerName,i.customerAddress,"Prepared (UTC): "+c.preparedAt,"Reason: "+c.reason,"Adjustment details: "+c.description,"Supporting reference: "+c.evidenceReference,"","Original invoice total: "+money(i.totalPence),"Proposed commercial credit: "+money(c.amountPence),"Proposed revised charge: "+money(i.totalPence-c.amountPence),"Not VAT registered — no VAT charged.","Internal review only. No credit has been issued, no money refunded, and no ledger or legal balance has been changed."].join("\n");
}
