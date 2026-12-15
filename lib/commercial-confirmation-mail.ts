import "server-only";
import {createHash,randomUUID,timingSafeEqual} from "node:crypto";
import {customers,mailReady,validEmail} from "@/lib/customer-auth";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {policyForAgreement} from "@/lib/commercial-policy-registry";
import {acceptedAgreementText} from "@/lib/commercial-contract-plan";
import {confirmationClaimValid,confirmationMessage,confirmationWorkerEnabled} from "@/lib/commercial-confirmation-plan";
function config(){
 const secret=process.env.CREATIVE_COMMERCIAL_CONFIRMATION_CRON_SECRET?.trim()||"";
 if(!confirmationWorkerEnabled({production:process.env.VERCEL_ENV==="production",enabled:process.env.CREATIVE_COMMERCIAL_CONFIRMATION_ENABLED==="true",scheduler:process.env.CREATIVE_COMMERCIAL_CONFIRMATION_SCHEDULER_ENABLED==="true",mail:!!mailReady(),secret})||[process.env.CUSTOMER_RESEND_API_KEY,process.env.STRIPE_SECRET_KEY,process.env.STRIPE_WEBHOOK_SECRET,process.env.CREATIVE_STRIPE_LIVE_SECRET_KEY,process.env.CREATIVE_STRIPE_LIVE_WEBHOOK_SECRET,process.env.CREATIVE_STRIPE_LIVE_CRON_SECRET].some(v=>v?.trim()===secret))return null;
 return secret;
}
export function contractConfirmationConfigured(){return config()!==null;}
export async function processContractConfirmation(auth:string){
 const secret=config();if(!secret)return {http:404,status:"disabled"};
 if(auth.length>512||!timingSafeEqual(createHash("sha256").update(auth).digest(),createHash("sha256").update("Bearer "+secret).digest()))return {http:401,status:"unauthorized"};
 try{
  const col=await quotations(),now=new Date();
  await col.updateMany({"commercialConfirmation.state":"sending","commercialConfirmation.claimedAt":{$lte:new Date(now.getTime()-300000)}},{$set:{"commercialConfirmation.state":"review","commercialConfirmation.outcome":"Delivery outcome uncertain; check email provider","commercialConfirmation.completedAt":now},$unset:{"commercialConfirmation.claimToken":""}});
  const q=await col.findOne({status:"accepted","commercialConfirmation.state":"queued"},{sort:{"commercialConfirmation.createdAt":1}});
  if(!q)return {http:200,status:"idle"};
  const n=q.commercialConfirmation,d=q.commercialDecision,a=q.commercialAgreement;
  const filter={_id:q._id,revision:q.revision,status:"accepted" as const,"commercialConfirmation.state":"queued","commercialConfirmation.agreementDigest":n?.agreementDigest};
  if(!n||!d||!a||!confirmationClaimValid(n,d.agreementDigest,d.decidedAt)){
   await col.updateOne(filter,{$set:{"commercialConfirmation.state":"review","commercialConfirmation.outcome":"Invalid confirmation record","commercialConfirmation.completedAt":now}});
   return {http:200,status:"review"};
  }
  const token=randomUUID(),claimed=await col.updateOne(filter,{$set:{"commercialConfirmation.state":"sending","commercialConfirmation.claimedAt":now,"commercialConfirmation.claimToken":token}});
  if(claimed.modifiedCount!==1)return {http:200,status:"busy"};
  const finish=async(state:"accepted"|"review",outcome:string,providerId?:string)=>{
   const saved=await col.updateOne({_id:q._id,revision:q.revision,"commercialConfirmation.state":"sending","commercialConfirmation.claimToken":token},{$set:{"commercialConfirmation.state":state,"commercialConfirmation.outcome":outcome,"commercialConfirmation.completedAt":new Date(),...(providerId?{"commercialConfirmation.providerId":providerId}:{})},$unset:{"commercialConfirmation.claimToken":""}});
   return {http:saved.modifiedCount===1?200:503,status:saved.modifiedCount===1?state:"unavailable"};
  };
  try{
   if(!validProjectId(q._id)||q._id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||!q.respondedAt||q.respondedAt.getTime()!==d.decidedAt.getTime())return await finish("review","Acceptance evidence mismatch");
   const [p,u]=await Promise.all([policyForAgreement(a),(await customers()).findOne({_id:q.customerId,verified:true},{projection:{email:1}})]);
   const doc=acceptedAgreementText(q,p);
   if(!doc||!u||!validEmail(u.email)||u.email!==q.customerId)return await finish("review","Agreement or recipient mismatch");
   const message=confirmationMessage(q.reference,a.digest,doc);
   if(!message)return await finish("review","Confirmation template unavailable");
   const {idempotencyKey,...body}=message;
   const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.CUSTOMER_RESEND_API_KEY,"Idempotency-Key":idempotencyKey},body:JSON.stringify({from:process.env.CUSTOMER_EMAIL_FROM,to:[u.email],...body}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data||typeof data.id!=="string"||!/^[A-Za-z0-9-]{1,100}$/.test(data.id))return await finish("review","Provider acceptance unconfirmed");
   return await finish("accepted","Email provider accepted; delivery not guaranteed",data.id);
  }catch{return await finish("review","Email outcome uncertain; check provider before any retry");}
 }catch{return {http:503,status:"unavailable"};}
}
