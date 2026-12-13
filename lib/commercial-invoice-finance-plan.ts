import type {InvoiceDraft} from "./commercial-invoice-plan";
import type {JobFinance} from "./creative-finance";
import type {Job} from "./creative-jobs";
export type InvoiceLedgerReview={state:"recorded";grossPence:number;refundedPence:number;netPence:number;outstandingPence:number;financeRevision:number;source?:"stripe-posted"}|{state:"review";reason:string};
const review=(reason:string):InvoiceLedgerReview=>({state:"review",reason});
export function invoiceLedgerReview(i:InvoiceDraft,j:Job|null,f:JobFinance|null):InvoiceLedgerReview{
 if(!j||!f)return review("Linked job and billing record required");
 if(j._id!==f._id||i.reference!=="ZC-INV-"+j._id.toUpperCase()||j.customerId!==i.customerId||j.quoteReference!==i.quoteReference||f.quoteReference!==i.quoteReference||j.totalPence!==i.totalPence||f.totalPence!==i.totalPence||f.depositPence!==i.depositPence||j.status==="cancelled"||!Number.isSafeInteger(f.revision)||f.revision<1)return review("Job, quotation or agreed billing mismatch");
 if(f.stripeLiveLock||f.stripeLiveReservation||f.stripeLiveSettled?.length||f.stripeLiveExpired?.length||f.stripeLiveClosureHistory?.length)return review("Card-payment reconciliation required");
 if(!Array.isArray(f.entries)||f.entries.length>500)return review("Invalid ledger");
 let gross=0,refunds=0;const ids=new Set<string>();
 for(const e of f.entries){
  if(!e.id||ids.has(e.id)||!Number.isSafeInteger(e.amountPence)||e.amountPence<1||!["payment","refund","expense"].includes(e.kind)||e.stripeLive)return review("Invalid or card-linked ledger entry");
  ids.add(e.id);if(e.voidedAt||e.kind==="expense")continue;
  if(e.kind==="payment")gross+=e.amountPence;else refunds+=e.amountPence;
 }
 // No manual refund workflow currently exists; do not guess how an unverified refund should be allocated.
 if(refunds!==0||!Number.isSafeInteger(gross)||gross>i.totalPence)return review("Payment or refund history requires reconciliation");
 return {state:"recorded",grossPence:gross,refundedPence:refunds,netPence:gross-refunds,outstandingPence:i.totalPence-gross+refunds,financeRevision:f.revision};
}
