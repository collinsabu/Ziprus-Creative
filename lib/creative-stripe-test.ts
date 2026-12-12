import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {financeStaff,jobFinances,financeTotals,ukToday} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {validProjectId} from "@/lib/customer-projects";
import {throttle} from "@/lib/cms-auth";
type Mode="demo"|"deposit"|"balance";
type CheckoutTest={_id:string;jobId:string;mode:Mode;amountPence:number;financeRevision:number;providerScope:string;status:"creating"|"open"|"paid-test"|"expired"|"pending"|"uncertain";createdAt:Date;updatedAt:Date;createdBy:string;sessionId?:string;url?:string;expiresAt?:Date;diagnostic?:string;paymentMethodMode?:"card"|"dashboard";keyVersion?:2};
const root="https://zipruscreative.co.uk/admin?section=finance";
const collection=async()=>(await getDatabase()).collection<CheckoutTest>("creative_stripe_checkout_tests");
function configuration(){const key=(process.env.STRIPE_SECRET_KEY||"").trim();return {key,ready:process.env.CREATIVE_STRIPE_TEST_ENABLED==="true"&&/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key),scope:createHash("sha256").update(key).digest("hex")};}
const ok=(message:string)=>({ok:true,message});
const fail=(message:string)=>({ok:false,message});
function testUrl(value:unknown){if(typeof value!=="string")return "";try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/c/pay/cs_test_")?value:"";}catch{return "";}}
class ProviderError extends Error{}
async function stripe(path:string,body?:URLSearchParams,idempotency?:string){
 const c=configuration();if(!c.ready)throw Error("Test configuration only");
 const r=await fetch("https://api.stripe.com/v1/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+c.key,...(body?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(idempotency?{"Idempotency-Key":idempotency}:{})},...(body?{body:body.toString()}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const data=await r.json().catch(()=>null);if(!r.ok||!data){const code=typeof data?.error?.code==="string"&&/^[a-z0-9_]{1,80}$/.test(data.error.code)?data.error.code:"";const param=typeof data?.error?.param==="string"&&/^[a-zA-Z0-9_\[\].]{1,100}$/.test(data.error.param)?data.error.param:"";const type=data?.error?.type==="idempotency_error"?" · idempotency mismatch":"";throw new ProviderError("Stripe HTTP "+r.status+type+(code?" · "+code:"")+(param?" · parameter "+param:""));}return data;
}
async function owner(){const s=await financeStaff();return s?.active&&s.role==="owner"&&process.env.VERCEL_ENV==="production"?s:null;}
export async function paymentTestData(jobId=""){
 const staff=await financeStaff();if(!staff)throw Error("Forbidden");
 const c=configuration();
 const rows=c.ready?await (await collection()).find({jobId,providerScope:c.scope}).sort({createdAt:-1}).limit(5).toArray():[];
 return {ready:c.ready,owner:staff.role==="owner",rows:rows.map(r=>({id:r._id,mode:r.mode,amountPence:r.amountPence,status:r.status,updatedAt:r.updatedAt,url:r.status==="open"&&r.expiresAt&&r.expiresAt.getTime()>Date.now()?testUrl(r.url):"",diagnostic:r.diagnostic||"",refreshable:!!r.sessionId}))};
}
export async function createCheckoutTest(jobId:string,mode:Mode,revision:number,confirmed:boolean){
 const staff=await owner(),c=configuration();
 if(!staff||!confirmed||!c.ready)return fail("Owner confirmation and Stripe test configuration required.");
 if(!await throttle("stripe-test:"+staff._id)||!await throttle("stripe-test-global"))return fail("Test request limit reached.");
 let amount=100;
 if(mode==="demo"){if(jobId||revision!==0)return fail("Invalid demo request.");}
 else{
  if(!validProjectId(jobId)||!["deposit","balance"].includes(mode)||!Number.isSafeInteger(revision)||revision<1)return fail("Invalid billing request.");
  const [f,j]=await Promise.all([(await jobFinances()).findOne({_id:jobId,revision}),(await jobs()).findOne({_id:jobId,status:{$ne:"cancelled"}})]);
  if(!f||!j||f.totalPence!==j.totalPence)return fail("Billing record changed. Review current details.");
  const t=financeTotals(f);amount=mode==="deposit"?Math.min(t.depositRemaining,t.balance):t.balance;
 }
 if(!Number.isSafeInteger(amount)||amount<30||amount>99999999)return fail("Test amount must be between £0.30 and £999,999.99.");
 const col=await collection(),id=createHash("sha256").update(JSON.stringify([c.scope,jobId,mode,revision,ukToday()])).digest("hex"),now=new Date();
 let paymentMethodMode:"card"|"dashboard"="dashboard",keyVersion:2|undefined=2,legacyRecovery=false;
 const row:CheckoutTest={keyVersion,paymentMethodMode,_id:id,jobId,mode,amountPence:amount,financeRevision:revision,providerScope:c.scope,status:"creating",createdAt:now,updatedAt:now,createdBy:staff._id};
 try{await col.insertOne(row);}catch(e){if((e as {code?:number}).code!==11000)throw e;const prior=await col.findOne({_id:id,providerScope:c.scope});if(!prior||prior.status!=="uncertain"||prior.sessionId||prior.amountPence!==amount||Date.now()-prior.createdAt.getTime()>=23*3600000)return fail("A test for this billing version and purpose is already recorded today. Review its status below.");paymentMethodMode=prior.paymentMethodMode||"card";keyVersion=prior.keyVersion;
 // Legacy demo had an explicit payment-method rejection followed by a changed-body replay. Verify original parameters before rotating the key.
 legacyRecovery=!keyVersion&&mode==="demo"&&(/^Stripe HTTP 400(?: · [a-z0-9_]+)? · parameter payment_method_types(?:\[\d+\])?$/.test(prior.diagnostic||"")||(paymentMethodMode==="dashboard"&&prior.diagnostic==="Stripe HTTP 400"));
 const claim=await col.updateOne({_id:id,status:"uncertain",updatedAt:prior.updatedAt},{$set:{status:"creating",updatedAt:new Date()}});if(!claim.modifiedCount)return fail("Recovery already in progress. Review the existing test.");}
 try{
  const bodyFor=(method:"card"|"dashboard")=>new URLSearchParams({mode:"payment",...(method==="card"?{"payment_method_types[0]":"card"}:{}),"line_items[0][price_data][currency]":"gbp","line_items[0][price_data][unit_amount]":String(amount),"line_items[0][price_data][product_data][name]":"Ziprus Creative — TEST "+(mode==="demo"?"checkout":mode==="deposit"?"deposit":"balance"),"line_items[0][quantity]":"1",client_reference_id:id,success_url:root+(jobId?"&job="+encodeURIComponent(jobId):"")+"#stripe-test",cancel_url:root+(jobId?"&job="+encodeURIComponent(jobId):"")+"#stripe-test","adaptive_pricing[enabled]":"false","automatic_tax[enabled]":"false"});
  let data;
  if(legacyRecovery){
   try{data=await stripe("checkout/sessions",bodyFor("card"),"zc-test-"+id);}
   catch(e){
    if(!(e instanceof ProviderError)||!/^Stripe HTTP 400(?: · [a-z0-9_]+)? · parameter payment_method_types(?:\[\d+\])?$/.test(e.message))throw e;
    // Original request returned the explicit payment-method rejection. No new key for an ambiguous outcome.
    const claim=await col.updateOne({_id:id,status:"creating",keyVersion:{$exists:false}},{$set:{keyVersion:2,paymentMethodMode:"dashboard",updatedAt:new Date()}});
    if(!claim.modifiedCount)throw Error("Recovery state changed");
    keyVersion=2;paymentMethodMode="dashboard";
   }
  }
  if(!data)data=await stripe("checkout/sessions",bodyFor(paymentMethodMode),"zc-test-"+id+(keyVersion===2?"-v2":""));
  if(data.livemode!==false||data.mode!=="payment"||data.currency!=="gbp"||data.amount_total!==amount||data.client_reference_id!==id||typeof data.id!=="string"||!/^cs_test_[A-Za-z0-9]+$/.test(data.id)||!testUrl(data.url)||!Number.isFinite(data.expires_at))throw new ProviderError("Stripe returned a response that did not match the expected test session. Check the sandbox logs.");
  await col.updateOne({_id:id,status:"creating"},{$set:{status:"open",sessionId:data.id,url:testUrl(data.url),expiresAt:new Date(data.expires_at*1000),updatedAt:new Date()},$unset:{diagnostic:""}});
  return ok("Test checkout created. Open the link below and use a Stripe test card, not a real card.");
 }catch(e){const diagnostic=e instanceof ProviderError?e.message:"Connection or storage check incomplete.";await col.updateOne({_id:id,status:"creating"},{$set:{status:"uncertain",diagnostic,updatedAt:new Date()}});return fail(diagnostic+" — no payment verified. Review the diagnostic. Identical retries reuse their saved key; an unresolved outcome is not treated as a payment.");}
}
export async function refreshCheckoutTest(id:string){
 const staff=await owner(),c=configuration();if(!staff||!c.ready||!/^[a-f0-9]{64}$/.test(id))return fail("Invalid test request.");
 if(!await throttle("stripe-refresh:"+staff._id))return fail("Status check limit reached.");
 const col=await collection(),row=await col.findOne({_id:id,providerScope:c.scope});
 if(!row?.sessionId||!/^cs_test_[A-Za-z0-9]+$/.test(row.sessionId))return fail("No saved test session. Check Stripe test-mode dashboard.");
 const data=await stripe("checkout/sessions/"+row.sessionId);
 if(data.id!==row.sessionId||data.livemode!==false||data.mode!=="payment"||data.client_reference_id!==id||data.currency!=="gbp"||data.amount_total!==row.amountPence)return fail("Stripe details did not match. No status changed.");
 const status=data.status==="complete"&&data.payment_status==="paid"?"paid-test":data.status==="expired"?"expired":data.status==="open"?"open":"pending";
 await col.updateOne({_id:id,updatedAt:row.updatedAt},{$set:{status,updatedAt:new Date()},...(status!=="open"?{$unset:{url:""}}:{})});
 return ok(status==="paid-test"?"Stripe confirmed a simulated payment. No real money received and no finance entry created.":"Stripe test status: "+status+".");
}
