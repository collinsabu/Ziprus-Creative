import "server-only";
import {currentStaff} from "@/lib/cms-auth";
import {currentCustomer,customerThrottle} from "@/lib/customer-auth";
import {quotations,resolveSource,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {contractReleaseAllowed,planAgreementPublication,planAgreementDecision} from "@/lib/commercial-contract-plan";
import {contractConfirmationConfigured} from "@/lib/commercial-confirmation-mail";
// Publication is explicitly disabled unless the existing durable sender is configured.
// Configuration is not proof of delivery; actual provider verification remains a release requirement.
export function commercialContractRelease(){
 const policyVersion=process.env.CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION||"";
 return contractReleaseAllowed({production:process.env.VERCEL_ENV==="production",enabled:process.env.CREATIVE_COMMERCIAL_CONTRACT_PUBLICATION_ENABLED==="true",confirmationReady:contractConfirmationConfigured(),vatStatus:process.env.CREATIVE_COMMERCIAL_VAT_STATUS||"",policyVersion})?policyVersion:null;
}
export async function publishCommercialAgreement(id:string,revision:number,digest:string,confirmed:boolean){
 const staff=await currentStaff(),version=commercialContractRelease();
 if(!staff||staff.role!=="owner"||staff.mustChange||!version||!confirmed||!validProjectId(id)||id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||!Number.isSafeInteger(revision)||! /^[a-f0-9]{64}$/.test(digest))return false;
 try{
  const col=await quotations(),q=await col.findOne({_id:id,revision,status:"draft","commercialAgreement.digest":digest,commercialPublication:{$exists:false},commercialDecision:{$exists:false}}),a=q?.commercialAgreement;
  if(!q||!a)return false;
  const source=await resolveSource(q.sourceKey);if(!source||source.customerId!==q.customerId)return false;
  const now=new Date(),p=await policyForAgreement(a),v=planAgreementPublication(q,p,staff._id,now,confirmed,version);
  if(!v)return false;
  const saved=await col.updateOne({_id:id,customerId:q.customerId,revision,status:"draft","commercialAgreement.digest":digest,commercialPublication:{$exists:false},commercialDecision:{$exists:false},expiresAt:{$gt:now}},{$set:{status:"awaiting",commercialPublication:v,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});
  return saved.modifiedCount===1;
 }catch{return false;}
}
export async function decideCommercialAgreement(id:string,revision:number,digest:string,decision:string,customerTypeConfirmed:boolean,paymentObligationConfirmed:boolean,note:string){
 const u=await currentCustomer(),version=commercialContractRelease();
 if(!u||!version||!validProjectId(id)||id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||!Number.isSafeInteger(revision)||! /^[a-f0-9]{64}$/.test(digest)||note.length>1000)return false;
 try{
  if(!await customerThrottle("commercial-contract-decision",u.email,6))return false;
  const col=await quotations(),q=await col.findOne({_id:id,customerId:u._id,revision,status:"awaiting","commercialAgreement.digest":digest,commercialDecision:{$exists:false}}),a=q?.commercialAgreement;
  if(!q||!a)return false;
  const p=await policyForAgreement(a);if(!p||p._id!==version)return false;
  const now=new Date(),d=planAgreementDecision(q,p,{customerId:u._id,revision,digest,decision,customerTypeConfirmed,paymentObligationConfirmed},now);
  if(!d)return false;
  const saved=await col.updateOne({_id:id,customerId:u._id,revision,status:"awaiting","commercialAgreement.digest":digest,"commercialPublication.policyDigest":p.digest,commercialDecision:{$exists:false},expiresAt:{$gt:now}},{$set:{status:d.decision,commercialDecision:d,respondedAt:now,response:note,updatedAt:now,...(d.decision==="accepted"?{commercialConfirmation:{state:"queued" as const,agreementDigest:d.agreementDigest,createdAt:now}}:{})},$inc:{revision:1}});
  return saved.modifiedCount===1;
 }catch{return false;}
}
