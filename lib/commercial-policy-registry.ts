import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {currentStaff} from "@/lib/cms-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {agreementDraftMatches} from "@/lib/commercial-agreement-plan";
import {approvedPolicyMatches,policyApproval,policyApprovalEnabled,type ApprovedPolicy} from "@/lib/commercial-policy-registry-plan";
async function registry(){return (await getDatabase()).collection<ApprovedPolicy>("creative_commercial_policy_versions");}
export async function policyForAgreement(a:{policyVersion:string;termsText:string}){
 try{const p=await (await registry()).findOne({_id:a.policyVersion.slice(6)});return approvedPolicyMatches(p,a.policyVersion,a.termsText)?p:null;}catch{return null;}
}
export async function approveFrozenPolicy(id:string,revision:number,digest:string,confirmed:boolean){
 const staff=await currentStaff();
 if(!staff||staff.role!=="owner"||staff.mustChange||!policyApprovalEnabled(process.env.CREATIVE_COMMERCIAL_POLICY_APPROVAL_ENABLED)||!confirmed||!validProjectId(id)||!Number.isSafeInteger(revision)||! /^[a-f0-9]{64}$/.test(digest))return false;
 try{
  const q=await (await quotations()).findOne({_id:id,revision,status:"draft","commercialAgreement.digest":digest}),a=q?.commercialAgreement;
  if(!q||!a||!agreementDraftMatches(q,a)||q.expiresAt.getTime()<=Date.now())return false;
  const p=policyApproval(a.policyVersion,a.termsText,staff._id,new Date(),confirmed);if(!p)return false;
  const col=await registry();
  try{await col.updateOne({_id:p._id},{$setOnInsert:p},{upsert:true});}catch(e){if((e as {code?:number}).code!==11000)throw e;}
  return approvedPolicyMatches(await col.findOne({_id:p._id}),a.policyVersion,a.termsText);
 }catch{return false;}
}
