import "server-only";
import {currentCustomer} from "@/lib/customer-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {acceptedAgreementText} from "@/lib/commercial-contract-plan";
export async function customerAcceptedAgreement(id:string){
 if(!validProjectId(id))return null;
 try{
  const u=await currentCustomer();if(!u)return null;
  const q=await (await quotations()).findOne({_id:id,customerId:u._id,status:"accepted"});
  if(!q?.commercialAgreement||!q.commercialDecision||!q.respondedAt||q.respondedAt.getTime()!==q.commercialDecision.decidedAt.getTime())return null;
  const p=await policyForAgreement(q.commercialAgreement),document=acceptedAgreementText(q,p);
  return document?{document,reference:q.reference}:null;
 }catch{return null;}
}
