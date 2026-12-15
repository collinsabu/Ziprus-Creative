import "server-only";
import {currentStaff} from "@/lib/cms-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {getDatabase} from "@/lib/mongodb";
import type {Job} from "@/lib/creative-jobs";
import type {JobFinance} from "@/lib/creative-finance";
import {invoiceLedgerReview} from "@/lib/commercial-invoice-finance-plan";
import {invoiceStripeReview} from "@/lib/commercial-invoice-stripe-plan";
import {contractBillingBinding,contractBillingMatches,contractConfirmationRecorded} from "@/lib/commercial-finance-binding-plan";
import type {LiveBinding} from "@/lib/stripe-live-evidence";
import {invoiceIssueEnabled,planInvoiceIssue} from "@/lib/commercial-invoice-issue-plan";
import type {Quote} from "@/lib/customer-projects";
import {prepareInvoiceDraft} from "@/lib/commercial-invoice-plan";
// Internal draft creation only, independent of card payment activation.
export async function createCommercialInvoiceDraft(id:string,revision:number,customerName:string,customerAddress:string,supplyDate:string,confirmed:boolean){
 const s=await currentStaff();
 if(!s||s.role!=="owner"||s.mustChange||!confirmed||!validProjectId(id)||!Number.isSafeInteger(revision))return false;
 try{
  const col=await quotations(),q=await col.findOne({_id:id,revision,status:"accepted",commercialInvoiceDraft:{$exists:false}}),a=q?.commercialAgreement;
  if(!q||!a||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision?.decidedAt.getTime())return false;
  const p=await policyForAgreement(a),i=prepareInvoiceDraft(q,p,{customerName,customerAddress,supplyDate,preparedBy:s._id,confirmed},new Date());
  if(!i)return false;
  const r=await col.updateOne({_id:id,revision,status:"accepted","commercialAgreement.digest":a.digest,commercialInvoiceDraft:{$exists:false}},{$set:{commercialInvoiceDraft:i}});
  return r.modifiedCount===1;
 }catch{return false;}
}

// Separate operator verification gate: do not enable until correction and delivery procedures are approved.
export function commercialInvoiceRelease(){return invoiceIssueEnabled({production:process.env.VERCEL_ENV==="production",enabled:process.env.CREATIVE_COMMERCIAL_INVOICE_ISSUANCE_ENABLED==="true",nonVat:process.env.CREATIVE_COMMERCIAL_VAT_STATUS==="not-registered",workflowVerified:process.env.CREATIVE_COMMERCIAL_INVOICE_WORKFLOW_VERIFIED==="true"});}
export async function issueCommercialInvoice(id:string,revision:number,digest:string,confirmed:boolean){
 const s=await currentStaff();if(!s||s.role!=="owner"||s.mustChange||!commercialInvoiceRelease()||!confirmed||!validProjectId(id)||!Number.isSafeInteger(revision)||! /^[a-f0-9]{64}$/.test(digest)||id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return false;
 try{
  const db=await getDatabase(),col=db.collection<Quote>("customer_quotations"),jc=db.collection<Job>("creative_jobs"),fc=db.collection<JobFinance>("creative_job_finances");
  const initial=await col.findOne({_id:id,revision,status:"accepted","commercialInvoiceDraft.digest":digest,commercialIssuedInvoice:{$exists:false}}),a=initial?.commercialAgreement;
  if(!initial||!a)return false;const p=await policyForAgreement(a);if(!p)return false;
  const session=db.client.startSession();
  try{return await session.withTransaction(async()=>{
   const q=await col.findOne({_id:id,revision,status:"accepted","commercialInvoiceDraft.digest":digest,commercialIssuedInvoice:{$exists:false}},{session}),i=q?.commercialInvoiceDraft;
   if(!q||!i||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision?.decidedAt.getTime()||q.commercialConfirmation?.state!=="accepted"||q.commercialConfirmation.agreementDigest!==i.agreementDigest||!q.commercialConfirmation.providerId)return false;
   if(await db.collection("creative_stripe_checkout_tests").findOne({jobId:id,pilotCustomerId:{$exists:true}},{session,projection:{_id:1}}))return false;
   const j=await jc.findOne({_id:id},{session}),f=await fc.findOne({_id:id},{session});
   if(!j||!f||j.status!=="completed")return false;
   const binding=contractBillingBinding(q,j,p);
   if(!binding||!contractBillingMatches(f,binding)||!contractConfirmationRecorded(q,binding))return false;
   let review=invoiceLedgerReview(i,j,f);
   if(f.stripeLiveLock){
    const lock=f.stripeLiveLock;
    if(lock.agreementDigest!==binding.agreementDigest||lock.approvedDepositPence!==binding.depositPence||f.stripeLiveReservation)return false;
    const bindings=await db.collection<LiveBinding>("creative_stripe_live_bindings").find({jobId:id},{session}).limit(3).toArray();
    const unresolved=!!await db.collection("creative_stripe_live_event_queue").findOne({accountId:lock.accountId,state:{$in:["queued","processing","review"]}},{session,projection:{_id:1}});
    review=invoiceStripeReview(i,j,f,{quoteRevision:q.revision,bindings,unresolved,sandbox:false});
    // Only the fully settled, completed, refund-free card path is initially supported.
    if(review.state!=="recorded"||review.netPence!==i.totalPence||review.refundedPence!==0)return false;
   }
   const v=planInvoiceIssue(q,p,i,j,f,review,s._id,confirmed,new Date());
   if(!v)return false;
   // Touch the revision of both records to prevent racing changes during issuance.
   const jf=await jc.updateOne({_id:id,revision:j.revision,status:"completed"},{$inc:{revision:1}},{session});
   const ff=await fc.updateOne({_id:id,revision:f.revision},{$inc:{revision:1}},{session});
   if(jf.modifiedCount!==1||ff.modifiedCount!==1)throw Error("Concurrent invoice issue");
   const saved=await col.updateOne({_id:id,revision,status:"accepted","commercialInvoiceDraft.digest":digest,commercialIssuedInvoice:{$exists:false}},{$set:{commercialIssuedInvoice:v}},{session});
   if(saved.modifiedCount!==1)throw Error("Concurrent invoice issue");return true;
  });}finally{await session.endSession();}
 }catch{return false;}
}
