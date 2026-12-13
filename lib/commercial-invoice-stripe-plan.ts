import type {InvoiceDraft} from "./commercial-invoice-plan";
import type {JobFinance} from "./creative-finance";
import type {Job} from "./creative-jobs";
import type {LiveBinding} from "./stripe-live-evidence";
import type {InvoiceLedgerReview} from "./commercial-invoice-finance-plan";
import {commercialReceipt} from "./stripe-live-receipt-plan";
import {settledHistoryValid} from "./stripe-live-settlement-plan";
type Input={quoteRevision:number;bindings:LiveBinding[];unresolved:boolean;sandbox:boolean};
const review=(reason:string):InvoiceLedgerReview=>({state:"review",reason});
// Historical posted evidence only: this function does not claim current Stripe or bank balances.
export function invoiceStripeReview(i:InvoiceDraft,j:Job|null,f:JobFinance|null,x:Input):InvoiceLedgerReview{
 try{
  if(!j||!f||!f.stripeLiveLock||x.sandbox||x.unresolved||f.stripeLiveReservation)return review("Card payment evidence unavailable or unresolved");
  const l=f.stripeLiveLock,h=f.stripeLiveSettled??[];
  if(j._id!==f._id||i.reference!=="ZC-INV-"+j._id.toUpperCase()||j.customerId!==i.customerId||j.quoteReference!==i.quoteReference||f.quoteReference!==i.quoteReference||j.totalPence!==i.totalPence||f.totalPence!==i.totalPence||f.depositPence!==i.depositPence||j.status==="cancelled"||j.stripeLiveLocked!==true||!Number.isSafeInteger(f.revision)||f.revision<1||!Number.isSafeInteger(x.quoteRevision)||x.quoteRevision<1||l.quoteRevision!==x.quoteRevision||l.customerId!==i.customerId||l.approvedTotalPence!==i.totalPence||!l.approvedBy||!(l.approvedAt instanceof Date)||!Number.isFinite(l.approvedAt.getTime())||!/^acct_[A-Za-z0-9]+$/.test(l.accountId))return review("Approved billing identity mismatch");
  if(!Array.isArray(h)||h.length>2||!Array.isArray(f.entries)||f.entries.length>500||!Array.isArray(x.bindings)||x.bindings.length!==h.length||new Set(x.bindings.map(b=>b._id)).size!==x.bindings.length||new Set(f.entries.map(e=>e.id)).size!==f.entries.length)return review("Incomplete or duplicated ledger evidence");
  const financial=f.entries.filter(e=>e.kind!=="expense");
  if(f.entries.some(e=>!e.id||!Number.isSafeInteger(e.amountPence)||e.amountPence<=0||!["payment","refund","expense"].includes(e.kind)||e.kind==="expense"&&!!e.stripeLive)||financial.some(e=>e.voidedAt||!e.stripeLive||e.stripeLive.accountId!==l.accountId||!h.some(s=>s.intentId===e.stripeLive?.intentId)))return review("Unmatched, manual or voided payment entry");
  if(!settledHistoryValid({...f,entries:f.entries.filter(e=>e.kind!=="refund")},l.accountId))return review("Settlement stages do not match agreed instalments");
  let gross=0,refunds=0;const charges=new Set<string>();
  for(const s of h){
   const b=x.bindings.find(v=>v._id===s.intentId),payment=financial.find(e=>e.kind==="payment"&&e.stripeLive?.intentId===s.intentId);
   if(!b||b.customerId!==i.customerId||b.quoteRevision!==x.quoteRevision||!payment?.stripeLive||charges.has(payment.stripeLive.chargeId)||s.settledAt<l.approvedAt)return review("Payment binding or charge identity mismatch");
   const receipt=commercialReceipt(f,b,s);if(!receipt)return review("Payment or refund record requires review");
   const related=financial.filter(e=>e.stripeLive?.intentId===s.intentId);
   if(related.some(e=>!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!Number.isFinite(Date.parse(e.date))||new Date(e.date+"T00:00:00Z").toISOString().slice(0,10)!==e.date||e.date<payment.date))return review("Payment or refund dates require review");
   charges.add(payment.stripeLive.chargeId);gross+=receipt.amountPence;refunds+=receipt.refundPence;
  }
  const net=gross-refunds;if(!Number.isSafeInteger(net)||net<0||gross>i.totalPence||net>i.totalPence)return review("Recorded card totals require review");
  return {state:"recorded",grossPence:gross,refundedPence:refunds,netPence:net,outstandingPence:i.totalPence-net,financeRevision:f.revision,source:"stripe-posted"};
 }catch{return review("Invalid card payment evidence");}
}
