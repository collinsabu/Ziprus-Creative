import {currentCustomer} from "@/lib/customer-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {issuedInvoiceMatches} from "@/lib/commercial-invoice-issue-plan";
import {issuedInvoiceHtml} from "@/lib/commercial-invoice-issued-html";
export const runtime="nodejs";export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const missing=()=>new Response("Invoice not available",{status:404,headers});
export async function GET(_req:Request,{params}:{params:Promise<{quoteId:string}>}){
 try{
  const {quoteId}=await params;if(!validProjectId(quoteId))return missing();const u=await currentCustomer();if(!u)return missing();
  const q=await (await quotations()).findOne({_id:quoteId,customerId:u._id,status:"accepted"}),i=q?.commercialInvoiceDraft,v=q?.commercialIssuedInvoice,a=q?.commercialAgreement;
  if(!q||!i||!v||!a||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision?.decidedAt.getTime()||!issuedInvoiceMatches(q,await policyForAgreement(a),i,v))return missing();
  return new Response(issuedInvoiceHtml(i,v),{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
 }catch{return missing();}
}
