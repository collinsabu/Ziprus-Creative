import "server-only";
import {currentCustomer} from "@/lib/customer-auth";
import {jobFinances} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {quotations,validProjectId} from "@/lib/customer-projects";
import {getDatabase} from "@/lib/mongodb";
import type {LiveBinding} from "@/lib/stripe-live-evidence";
import {commercialReceipt,type CommercialReceipt} from "@/lib/stripe-live-receipt-plan";
// Read-only; historic receipts do not depend on checkout being enabled.
export async function customerCommercialReceipts(id:string):Promise<CommercialReceipt[]>{
 if(process.env.VERCEL_ENV!=="production"||!validProjectId(id)||id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return [];
 try{
  const u=await currentCustomer();if(!u)return [];
  const db=await getDatabase();
  if(await db.collection("creative_stripe_checkout_tests").findOne({jobId:id,pilotCustomerId:{$exists:true}},{projection:{_id:1}}))return [];
  const [q,j,f]=await Promise.all([(await quotations()).findOne({_id:id,customerId:u._id,status:"accepted"}),(await jobs()).findOne({_id:id,customerId:u._id}),(await jobFinances()).findOne({_id:id,"stripeLiveLock.customerId":u._id})]);
  const lock=f?.stripeLiveLock;
  if(!q||!j||!f||!lock||q.reference!==f.quoteReference||j.quoteReference!==q.reference||j.sourceKey!==q.sourceKey||j.totalPence!==q.totalPence||f.totalPence!==q.totalPence||lock.quoteRevision!==q.revision||lock.approvedTotalPence!==q.totalPence||!lock.approvedBy||!lock.approvedAt||!Array.isArray(f.stripeLiveSettled)||f.stripeLiveSettled.length>2||new Set(f.stripeLiveSettled.map(s=>s.purpose)).size!==f.stripeLiveSettled.length)return [];
  const bindings=await db.collection<LiveBinding>("creative_stripe_live_bindings").find({jobId:id,customerId:u._id,quoteRevision:q.revision,accountId:lock.accountId,_id:{$in:f.stripeLiveSettled.map(s=>s.intentId)}}).limit(3).toArray();
  const rows:CommercialReceipt[]=[];
  for(const s of f.stripeLiveSettled){const b=bindings.find(x=>x._id===s.intentId);const r=b?commercialReceipt(f,b,s):null;if(!r)return [];rows.push(r);}
  return rows;
 }catch{return [];}
}
