import "server-only";
import {currentStaff} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {prepareCreditNote} from "@/lib/commercial-credit-note-plan";
// One immutable internal draft per issued invoice. No issuance, financial posting or refund.
export async function createCreditNoteDraft(id:string,revision:number,invoiceDigest:string,amountPence:number,reason:string,description:string,evidenceReference:string,confirmed:boolean){
 const staff=await currentStaff();
 if(!staff||staff.role!=="owner"||staff.mustChange||!confirmed||!validProjectId(id)||!Number.isSafeInteger(revision)||! /^[a-f0-9]{64}$/.test(invoiceDigest)||id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return false;
 try{
  const db=await getDatabase();
  if(await db.collection("creative_stripe_checkout_tests").findOne({jobId:id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return false;
  const col=await quotations(),q=await col.findOne({_id:id,revision,status:"accepted","commercialIssuedInvoice.digest":invoiceDigest,commercialCreditDraft:{$exists:false}}),a=q?.commercialAgreement;
  if(!q||!a||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision?.decidedAt.getTime())return false;
  const c=prepareCreditNote(q,await policyForAgreement(a),q.commercialInvoiceDraft,q.commercialIssuedInvoice,{amountPence,reason,description,evidenceReference,preparedBy:staff._id,confirmed},new Date());
  if(!c)return false;
  const r=await col.updateOne({_id:id,revision,status:"accepted","commercialIssuedInvoice.digest":invoiceDigest,"commercialInvoiceDraft.digest":q.commercialInvoiceDraft!.digest,commercialCreditDraft:{$exists:false}},{$set:{commercialCreditDraft:c}});
  return r.modifiedCount===1;
 }catch{return false;}
}
