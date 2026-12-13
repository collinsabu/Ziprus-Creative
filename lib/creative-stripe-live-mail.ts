import "server-only";
import {createHash,randomUUID,timingSafeEqual} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {customers,validEmail,mailReady} from "@/lib/customer-auth";
import {jobFinances} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import type {LiveBinding} from "@/lib/stripe-live-evidence";
import {commercialReceipt} from "@/lib/stripe-live-receipt-plan";
import {commercialMailMessage} from "@/lib/stripe-live-mail-plan";
// One attempt per notice. Ambiguous delivery is reviewed, never automatically resent.
export async function processCommercialMailForScheduler(auth:string){
 const c=liveStripeConfig(),secret=process.env.CREATIVE_STRIPE_LIVE_CRON_SECRET?.trim()||"";
 if(!c||process.env.CREATIVE_STRIPE_LIVE_MAIL_ENABLED!=="true"||process.env.CREATIVE_STRIPE_LIVE_SCHEDULER_ENABLED!=="true"||!mailReady()||secret.length<32||secret.length>256||secret===c.key||secret===c.secret)return {http:404,status:"disabled"};
 if(auth.length>512||!timingSafeEqual(createHash("sha256").update(auth).digest(),createHash("sha256").update("Bearer "+secret).digest()))return {http:401,status:"unauthorized"};
 try{
  const db=await getDatabase(),col=await jobFinances(),now=new Date(),scope={"stripeLiveLock.accountId":c.accountId};
  // Expired claim means delivery may have succeeded. Preserve for owner review.
  await col.updateMany({...scope,stripeLiveMail:{$elemMatch:{state:"sending",claimedAt:{$lte:new Date(now.getTime()-300000)}}}},{$set:{"stripeLiveMail.$[n].state":"review","stripeLiveMail.$[n].outcome":"Delivery outcome uncertain; check email provider"}},{arrayFilters:[{"n.state":"sending","n.claimedAt":{$lte:new Date(now.getTime()-300000)}}]});
  const f=await col.findOne({...scope,stripeLiveMail:{$elemMatch:{state:"queued"}}},{sort:{updatedAt:1}});
  const n=f?.stripeLiveMail?.find(v=>v.state==="queued");
  if(!f||!n)return {http:200,status:"idle"};
  const token=randomUUID(),claim=await col.updateOne({_id:f._id,...scope,stripeLiveMail:{$elemMatch:{id:n.id,state:"queued"}}},{$set:{"stripeLiveMail.$.state":"sending","stripeLiveMail.$.claimedAt":now,"stripeLiveMail.$.claimToken":token}});
  if(claim.modifiedCount!==1)return {http:200,status:"busy"};
  const finish=async(state:"accepted"|"review",outcome:string,providerId="")=>{
   const r=await col.updateOne({_id:f._id,...scope,stripeLiveMail:{$elemMatch:{id:n.id,state:"sending",claimToken:token}}},{$set:{"stripeLiveMail.$.state":state,"stripeLiveMail.$.outcome":outcome,"stripeLiveMail.$.completedAt":new Date(),...(providerId?{"stripeLiveMail.$.providerId":providerId}:{})},$unset:{"stripeLiveMail.$.claimToken":""}});
   return {http:r.modifiedCount===1?200:503,status:r.modifiedCount===1?state:"retry"};
  };
  try{
   const lock=f.stripeLiveLock;
   if(!lock||!validProjectId(f._id)||f._id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||await db.collection("creative_stripe_checkout_tests").findOne({jobId:f._id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return await finish("review","Commercial ownership unavailable");
   const [q,j,u,b]=await Promise.all([(await quotations()).findOne({_id:f._id,customerId:lock.customerId,status:"accepted",revision:lock.quoteRevision}),(await jobs()).findOne({_id:f._id,customerId:lock.customerId}),(await customers()).findOne({_id:lock.customerId,verified:true},{projection:{email:1}}),db.collection<LiveBinding>("creative_stripe_live_bindings").findOne({_id:n.intentId,jobId:f._id,customerId:lock.customerId,accountId:c.accountId,quoteRevision:lock.quoteRevision})]);
   if(!q||!j||!u||!b||!validEmail(u.email)||u.email!==lock.customerId||q.reference!==f.quoteReference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey||q.totalPence!==f.totalPence||j.totalPence!==q.totalPence||lock.approvedTotalPence!==q.totalPence||!lock.approvedBy||!lock.approvedAt)return await finish("review","Recipient or approved billing mismatch");
   const s=f.stripeLiveSettled?.find(x=>x.intentId===b._id),r=s?commercialReceipt(f,b,s):null,entry=f.entries.find(e=>e.id===n.entryId);
   if(!r||!entry||entry.voidedAt||entry.kind!==n.kind||entry.amountPence!==n.amountPence||entry.stripeLive?.intentId!==n.intentId||n.id!==entry.id)return await finish("review","Receipt or transaction evidence mismatch");
   const message=commercialMailMessage(n,r,f._id);if(!message)return await finish("review","Mail template validation failed");
   const idem="zc-live-mail-v1-"+createHash("sha256").update(c.accountId+":"+f._id+":"+n.id).digest("hex");
   const resp=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.CUSTOMER_RESEND_API_KEY,"Idempotency-Key":idem},body:JSON.stringify({from:process.env.CUSTOMER_EMAIL_FROM,to:[u.email],...message}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
   const data=await resp.json().catch(()=>null);
   if(!resp.ok||!data||typeof data.id!=="string"||!/^[A-Za-z0-9-]{1,100}$/.test(data.id))return await finish("review","Provider acceptance not confirmed");
   return await finish("accepted","Email provider accepted; delivery not guaranteed",data.id);
  }catch{return await finish("review","Email outcome uncertain; check provider before any retry");}
 }catch{return {http:503,status:"unavailable"};}
}
