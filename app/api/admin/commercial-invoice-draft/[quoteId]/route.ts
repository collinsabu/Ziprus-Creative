import {currentStaff} from "@/lib/cms-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {jobs} from "@/lib/creative-jobs";
import {jobFinances} from "@/lib/creative-finance";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {invoiceDraftMatches} from "@/lib/commercial-invoice-plan";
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
  return new Response(invoiceDraftHtml(i,invoiceLedgerReview(i,j,f)),{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
 }catch{return missing();}
}
