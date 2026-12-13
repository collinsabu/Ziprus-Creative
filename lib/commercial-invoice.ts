import "server-only";
import {currentStaff} from "@/lib/cms-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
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
