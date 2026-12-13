import {currentStaff} from "@/lib/cms-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {jobs} from "@/lib/creative-jobs";
import {jobFinances} from "@/lib/creative-finance";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {invoiceDraftMatches} from "@/lib/commercial-invoice-plan";
import {getDatabase} from "@/lib/mongodb";
import type {LiveBinding} from "@/lib/stripe-live-evidence";
import {invoiceStripeReview} from "@/lib/commercial-invoice-stripe-plan";
import {invoiceLedgerReview} from "@/lib/commercial-invoice-finance-plan";
import {invoiceDraftHtml} from "@/lib/commercial-invoice-print";
export const runtime="nodejs";export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const missing=()=>new Response("Invoice draft not available",{status:404,headers});
export async function GET(_req:Request,{params}:{params:Promise<{quoteId:string}>}){
 try{
  const s=await currentStaff(),{quoteId}=await params;if(!s||s.role!=="owner"||s.mustChange||!validProjectId(quoteId))return missing();
  const q=await (await quotations()).findOne({_id:quoteId,status:"accepted"}),i=q?.commercialInvoiceDraft,a=q?.commercialAgreement;
  if(!q||!a||!i||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision?.decidedAt.getTime()||!invoiceDraftMatches(q,await policyForAgreement(a),i))return missing();
  const [j,f]=await Promise.all([(await jobs()).findOne({_id:quoteId}),(await jobFinances()).findOne({_id:quoteId})]);
  let review=invoiceLedgerReview(i,j,f);
  if(f?.stripeLiveLock){
   const db=await getDatabase(),lock=f.stripeLiveLock;
   const [bindings,unresolved,pilot]=await Promise.all([db.collection<LiveBinding>("creative_stripe_live_bindings").find({jobId:quoteId}).limit(3).toArray(),db.collection("creative_stripe_live_event_queue").findOne({accountId:lock.accountId,state:{$in:["queued","processing","review"]}},{projection:{_id:1}}),db.collection("creative_stripe_checkout_tests").findOne({jobId:quoteId,pilotCustomerId:{$exists:true}},{projection:{_id:1}})]);
   const fresh=await (await jobFinances()).findOne({_id:quoteId,revision:f.revision, stripeLiveReservation:{$exists:false}});
   review=invoiceStripeReview(i,j,fresh,{quoteRevision:q.revision,bindings,unresolved:!!unresolved,sandbox:!!pilot||quoteId===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID});
  }
  return new Response(invoiceDraftHtml(i,review),{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
 }catch{return missing();}
}
