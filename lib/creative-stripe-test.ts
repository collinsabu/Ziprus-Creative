import "server-only";
import {createHash} from "node:crypto";
import {after} from "next/server";
import {pilotMailMessage, pilotMailKey, type PilotMailKind} from "@/lib/quotation-pilot-mail";
import {validStripeSignature} from "@/lib/stripe-webhook-signature";
import {getDatabase} from "@/lib/mongodb";
import {financeStaff,jobFinances,financeTotals,ukToday} from "@/lib/creative-finance";
import {jobs} from "@/lib/creative-jobs";
import {validProjectId,quotations} from "@/lib/customer-projects";
import {throttle} from "@/lib/cms-auth";
import {getCategories,offersCollection} from "@/lib/shop-catalogue";
import {fixedLineAmount} from "@/lib/basket-pricing";
import {checkTestCharge,type ChargeReview} from "@/lib/stripe-test-reconciliation";
import {currentCustomer,customerThrottle,customers,validEmail,mailReady} from "@/lib/customer-auth";
import {quotationPilotPlan,type PilotPlan} from "@/lib/quotation-pilot-plan";
import {pilotReceiptProjection} from "@/lib/quotation-pilot-receipts";
import {ledgerPreview} from "@/lib/quotation-pilot-ledger";
import {planJournal,type SandboxJournal,type JournalPayment} from "@/lib/quotation-pilot-journal";
import {pilotAccountAllowed,pilotEffectKind} from "@/lib/quotation-pilot-security";
type Mode="decline-demo"|"product-demo"|"demo"|"webhook-demo"|"quote-deposit-demo"|"quote-balance-demo"|"deposit"|"balance";
type CheckoutTest={_id:string;jobId:string;mode:Mode;amountPence:number;financeRevision:number;providerScope:string;status:"creating"|"open"|"paid-test"|"expired"|"pending"|"failed-test"|"uncertain";createdAt:Date;updatedAt:Date;createdBy:string;pilotCustomerId?:string;sessionId?:string;url?:string;expiresAt?:Date;diagnostic?:string;paymentMethodMode?:"card"|"dashboard";keyVersion?:2;webhookEvents?:string[];webhookAt?:Date;webhookPaidAt?:Date;webhookType?:string;duplicateDeliveries?:number;lastDuplicateAt?:Date;reconciliation?:{state:ChargeReview["state"]|"unpaid";refundedPence:number|null;checkedAt:Date;detail:string;source?:"manual"|"webhook"};refundWebhookAt?:Date;failureEvents?:number;lastFailureAt?:Date;catalogueTest?:{id:string;name:string;unitPence:number;quantity:number}};
const root="https://zipruscreative.co.uk/admin?section=finance";
const demoQuoteTotal=1000,demoQuoteDeposit=400;
const testId=(scope:string,jobId:string,mode:Mode,revision:number,day:string)=>createHash("sha256").update(JSON.stringify([scope,jobId,mode,revision,day])).digest("hex");
const webhookPaid=(r:CheckoutTest|null|undefined,amount:number)=>!!r&&r.amountPence===amount&&r.status==="paid-test"&&!!r.webhookPaidAt&&testSessionId(r.sessionId);
const collection=async()=>(await getDatabase()).collection<CheckoutTest>("creative_stripe_checkout_tests");
type PilotMailRecord={_id:string;paymentId:string;kind:PilotMailKind;refundPence:number;status:"sending"|"accepted"|"failed"|"uncertain";createdAt:Date;completedAt?:Date;providerId?:string;reason?:string};
const pilotMailCollection=async()=>(await getDatabase()).collection<PilotMailRecord>("creative_stripe_pilot_mail");
function configuration(){const key=(process.env.STRIPE_SECRET_KEY||"").trim();return {key,ready:process.env.CREATIVE_STRIPE_TEST_ENABLED==="true"&&/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key),scope:createHash("sha256").update(key).digest("hex")};}
function webhookSecret(){return (process.env.STRIPE_WEBHOOK_SECRET||"").trim();}
const ok=(message:string)=>({ok:true,message});
const fail=(message:string)=>({ok:false,message});
// Use the authenticated provider's returned hosted URL, not a guessed path format.
function testUrl(value:unknown){if(typeof value!=="string"||value!==value.trim())return "";try{const u=new URL(value);return u.origin==="https://checkout.stripe.com"&&!u.username&&!u.password&&u.pathname!=="/"?value:"";}catch{return "";}}
function testSessionId(value:unknown):value is string{return typeof value==="string"&&/^cs_test_[A-Za-z0-9_]{1,200}$/.test(value);}
function sessionMismatch(data:Record<string,unknown>,reference:string,amount:number){
 const fields:string[]=[];
 if(data.object!=="checkout.session")fields.push("object");
 if(data.livemode!==false)fields.push("livemode");
 if(data.mode!=="payment")fields.push("mode");
 if(data.currency!=="gbp")fields.push("currency");
 if(data.amount_total!==amount)fields.push("amount_total");
 if(data.client_reference_id!==reference)fields.push("client_reference_id");
 if(!testSessionId(data.id))fields.push("id");
 return fields;
}
function sessionState(data:Record<string,unknown>){
 if(data.status==="complete"&&data.payment_status==="paid")return "paid-test" as const;
 if(data.status==="expired")return "expired" as const;
 if(data.status==="open"&&data.payment_status==="unpaid")return "open" as const;
 if(data.status==="complete"&&data.payment_status==="unpaid")return "pending" as const;
 return null;
}
class ProviderError extends Error{}
async function stripe(path:string,body?:URLSearchParams,idempotency?:string){
 const c=configuration();if(!c.ready)throw Error("Test configuration only");
 const r=await fetch("https://api.stripe.com/v1/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+c.key,...(body?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(idempotency?{"Idempotency-Key":idempotency}:{})},...(body?{body:body.toString()}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const data=await r.json().catch(()=>null);if(!r.ok||!data){const code=typeof data?.error?.code==="string"&&/^[a-z0-9_]{1,80}$/.test(data.error.code)?data.error.code:"";const param=typeof data?.error?.param==="string"&&/^[a-zA-Z0-9_\[\].]{1,100}$/.test(data.error.param)?data.error.param:"";const type=data?.error?.type==="idempotency_error"?" · idempotency mismatch":"";throw new ProviderError("Stripe HTTP "+r.status+type+(code?" · "+code:"")+(param?" · parameter "+param:""));}return data;
}
async function owner(){const s=await financeStaff();return s?.active&&s.role==="owner"&&process.env.VERCEL_ENV==="production"?s:null;}
async function catalogueTestChoices(){
 const categories=await getCategories();
 const rows=await (await offersCollection()).find({published:true,pricing:"fixed",category:{$in:categories.map(c=>c._id)}}).sort({name:1}).limit(200).toArray();
 return rows.filter(o=>(o.minQuantity||1)===1&&typeof o.pricePence==="number"&&fixedLineAmount(o.pricing,o.pricePence,1)!==null&&o.pricePence>=30&&o.pricePence<=99999999).map(o=>({id:o._id,name:o.name,kind:o.kind,pricePence:o.pricePence!}));
}
export async function paymentTestData(jobId=""){
 const staff=await financeStaff();if(!staff)throw Error("Forbidden");
 const c=configuration();
 const catalogue=c.ready&&!jobId&&staff.role==="owner"?await catalogueTestChoices().catch(()=>null):[];
 const day=ukToday(),depositId=testId(c.scope,"","quote-deposit-demo",0,day),balanceId=testId(c.scope,"","quote-balance-demo",0,day);
 const rows=c.ready?await (await collection()).find({jobId,providerScope:c.scope,mode:{$nin:["quote-deposit-demo","quote-balance-demo"]}}).sort({createdAt:-1}).limit(5).toArray():[];
 const scenario=c.ready&&!jobId?await (await collection()).find({_id:{$in:[depositId,balanceId]},providerScope:c.scope}).toArray():[];
 const reconciliationRows=c.ready&&!jobId&&staff.role==="owner"?await (await collection()).find({providerScope:c.scope},{projection:{_id:1,mode:1,amountPence:1,status:1,sessionId:1,webhookEvents:1,duplicateDeliveries:1,lastDuplicateAt:1,reconciliation:1,refundWebhookAt:1,failureEvents:1,lastFailureAt:1,catalogueTest:1,pilotCustomerId:1,jobId:1}}).sort({createdAt:-1}).limit(20).toArray():[];
 const pilotRows=reconciliationRows.filter(r=>r.pilotCustomerId&&r.jobId===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID&&r.pilotCustomerId===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_CUSTOMER_ID);
 const mailRows=pilotRows.length?await (await pilotMailCollection()).find({paymentId:{$in:pilotRows.map(r=>r._id)}},{projection:{paymentId:1,kind:1,refundPence:1,status:1,createdAt:1,completedAt:1}}).sort({createdAt:-1}).limit(100).toArray():[];
 const decline=c.ready&&!jobId&&staff.role==="owner"?await (await collection()).findOne({_id:testId(c.scope,"","decline-demo",0,day),providerScope:c.scope}):null;
 const deposit=scenario.find(r=>r._id===depositId),balance=scenario.find(r=>r._id===balanceId),depositPaid=webhookPaid(deposit,demoQuoteDeposit),balancePaid=depositPaid&&webhookPaid(balance,demoQuoteTotal-demoQuoteDeposit);
 return {ready:c.ready,webhookConfigured:c.ready&&webhookSecret().startsWith("whsec_"),owner:staff.role==="owner",catalogue,declineStarted:!!decline,reconciliation:reconciliationRows.map(r=>({id:r._id,reference:"TEST-"+r._id.slice(0,16).toUpperCase(),mode:r.mode,amountPence:r.amountPence,status:r.status,pilot:pilotRows.some(v=>v._id===r._id),mail:mailRows.filter(v=>v.paymentId===r._id).map(v=>({kind:v.kind,refundPence:v.refundPence,status:v.status,at:v.completedAt||v.createdAt})),hasSession:!!r.sessionId,eventCount:r.webhookEvents?.length||0,duplicateDeliveries:r.duplicateDeliveries||0,lastDuplicateAt:r.lastDuplicateAt,check:r.reconciliation,refundWebhookAt:r.refundWebhookAt,failureEvents:r.failureEvents||0,lastFailureAt:r.lastFailureAt,product:r.catalogueTest?.name||""})),quoteDemo:{day,total:demoQuoteTotal,deposit:demoQuoteDeposit,paid:(depositPaid?demoQuoteDeposit:0)+(balancePaid?demoQuoteTotal-demoQuoteDeposit:0),depositStarted:!!deposit,balanceStarted:!!balance,depositPaid,balancePaid,review:scenario.some(r=>r.reconciliation&&r.reconciliation.state!=="matched"&&r.reconciliation.state!=="unpaid")},rows:[...scenario,...(decline&&!rows.some(r=>r._id===decline._id)?[decline]:[]),...rows].map(r=>({id:r._id,mode:r.mode,pilot:!!r.pilotCustomerId,catalogueTest:r.catalogueTest,check:r.reconciliation,failureEvents:r.failureEvents||0,lastFailureAt:r.lastFailureAt,amountPence:r.amountPence,status:r.status,updatedAt:r.updatedAt,url:r.status==="open"&&r.expiresAt&&r.expiresAt.getTime()>Date.now()?testUrl(r.url):"",diagnostic:r.diagnostic||"",webhookAt:r.webhookAt,webhookPaidAt:r.webhookPaidAt,webhookType:r.webhookType,refreshable:!!r.sessionId||r.status==="uncertain"}))};
}
export async function createCheckoutTest(jobId:string,mode:Mode,revision:number,confirmed:boolean,productSelection=""){
 const staff=await owner(),c=configuration();
 if(!staff||!confirmed||!c.ready)return fail("Owner confirmation and Stripe test configuration required.");
 if(!await throttle("stripe-test:"+staff._id)||!await throttle("stripe-test-global"))return fail("Test request limit reached.");
 return createCheckoutTestInternal(staff._id,jobId,mode,revision,productSelection);
}
async function createCheckoutTestInternal(actorId:string,jobId:string,mode:Mode,revision:number,productSelection="",pilot?:{customerId:string;amount:number}){
 const c=configuration();if(!c.ready)return fail("Test configuration required.");
 const day=pilot?"customer-pilot-v1:"+pilot.customerId:ukToday();let amount=100,productKey="";let catalogueTest:CheckoutTest["catalogueTest"];
 if(pilot){
  if(!validProjectId(jobId)||!["deposit","balance"].includes(mode)||!Number.isSafeInteger(revision)||revision<1||!webhookSecret().startsWith("whsec_"))return fail("Invalid pilot checkout.");
  amount=pilot.amount;
 }else if(mode==="product-demo"){
  if(jobId||revision!==0||!webhookSecret().startsWith("whsec_"))return fail("Sandbox catalogue test requires configured automatic confirmation.");
  const [id,expected,...extra]=productSelection.split("|");
  if(extra.length||!id||id.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||!/^\d{1,8}$/.test(expected||""))return fail("Select a published fixed-price item.");
  const categories=await getCategories();const o=await (await offersCollection()).findOne({_id:id,published:true,pricing:"fixed",category:{$in:categories.map(c=>c._id)}});
  const price=o?fixedLineAmount(o.pricing,o.pricePence,1):null;
  if(!o||price===null||price!==Number(expected)||(o.minQuantity||1)!==1)return fail("Catalogue price or availability changed. Refresh before testing.");
  amount=price;catalogueTest={id:o._id,name:o.name,unitPence:price,quantity:1};productKey=createHash("sha256").update(JSON.stringify(catalogueTest)).digest("hex");
 }
 else
 if(mode==="quote-deposit-demo"||mode==="quote-balance-demo"){
  if(jobId||revision!==0||!webhookSecret().startsWith("whsec_"))return fail("Sandbox quotation test requires configured automatic confirmation.");
  if(mode==="quote-deposit-demo")amount=demoQuoteDeposit;
  else{
   const deposit=await (await collection()).findOne({_id:testId(c.scope,"","quote-deposit-demo",0,day),providerScope:c.scope,mode:"quote-deposit-demo"});
   if(deposit?.reconciliation&&deposit.reconciliation.state!=="matched")return fail("Deposit requires review before any further test payment.");
   if(!webhookPaid(deposit,demoQuoteDeposit))return fail("Wait for the verified deposit notification before testing the remaining balance.");
   amount=demoQuoteTotal-demoQuoteDeposit;
  }
 }
 else if(mode==="demo"||mode==="webhook-demo"||mode==="decline-demo"){if(jobId||revision!==0)return fail("Invalid demo request.");if((mode==="webhook-demo"||mode==="decline-demo")&&!webhookSecret().startsWith("whsec_"))return fail("Configure the sandbox webhook signing secret first.");}
 else{
  if(!validProjectId(jobId)||!["deposit","balance"].includes(mode)||!Number.isSafeInteger(revision)||revision<1)return fail("Invalid billing request.");
  const [f,j,q]=await Promise.all([(await jobFinances()).findOne({_id:jobId,revision}),(await jobs()).findOne({_id:jobId,status:{$ne:"cancelled"}}),(await quotations()).findOne({_id:jobId,status:"accepted"})]);
  if(!f||!j||!q||f.totalPence!==j.totalPence||j.totalPence!==q.totalPence||j.customerId!==q.customerId||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||f.quoteReference!==q.reference)return fail("Accepted quotation, job or billing record changed. Review current details.");
  const t=financeTotals(f);amount=mode==="deposit"?Math.min(t.depositRemaining,t.balance):t.balance;
 }
 if(!Number.isSafeInteger(amount)||amount<30||amount>99999999)return fail("Test amount must be between £0.30 and £999,999.99.");
 const col=await collection(),id=testId(c.scope,mode==="product-demo"?productKey:jobId,mode,revision,day),now=new Date();
 let paymentMethodMode:"card"|"dashboard"="dashboard",keyVersion:2|undefined=2,legacyRecovery=false;
 const row:CheckoutTest={keyVersion,paymentMethodMode,_id:id,jobId,mode,amountPence:amount,financeRevision:revision,providerScope:c.scope,status:"creating",createdAt:now,updatedAt:now,createdBy:actorId,...(pilot?{pilotCustomerId:pilot.customerId}:{}),...(catalogueTest?{catalogueTest}:{})};
 try{await col.insertOne(row);}catch(e){if((e as {code?:number}).code!==11000)throw e;const prior=await col.findOne({_id:id,providerScope:c.scope});if(!prior||prior.status!=="uncertain"||prior.sessionId||prior.amountPence!==amount||Date.now()-prior.createdAt.getTime()>=23*3600000)return fail("A test for this billing version and purpose is already recorded today. Review its status below.");paymentMethodMode=prior.paymentMethodMode||"card";keyVersion=prior.keyVersion;
 // Legacy demo had an explicit payment-method rejection followed by a changed-body replay. Verify original parameters before rotating the key.
 legacyRecovery=!keyVersion&&mode==="demo"&&(/^Stripe HTTP 400(?: · [a-z0-9_]+)? · parameter payment_method_types(?:\[\d+\])?$/.test(prior.diagnostic||"")||(paymentMethodMode==="dashboard"&&prior.diagnostic==="Stripe HTTP 400"));
 const claim=await col.updateOne({_id:id,status:"uncertain",updatedAt:prior.updatedAt},{$set:{status:"creating",updatedAt:new Date()}});if(!claim.modifiedCount)return fail("Recovery already in progress. Review the existing test.");}
 try{
  const returnUrl=pilot?"https://zipruscreative.co.uk/account/quotations#quote-"+encodeURIComponent(jobId):root+(jobId?"&job="+encodeURIComponent(jobId):"")+"#stripe-test";
  const bodyFor=(method:"card"|"dashboard")=>new URLSearchParams({mode:"payment",...(method==="card"?{"payment_method_types[0]":"card"}:{}),"line_items[0][price_data][currency]":"gbp","line_items[0][price_data][unit_amount]":String(amount),"line_items[0][price_data][product_data][name]":"Ziprus Creative — TEST "+(mode==="decline-demo"?"decline and retry":mode==="product-demo"?"catalogue item":mode==="demo"?"checkout":mode==="webhook-demo"?"automatic confirmation":mode==="deposit"?"deposit":mode==="quote-deposit-demo"?"quotation deposit":mode==="quote-balance-demo"?"quotation remaining balance":"balance"),"line_items[0][quantity]":"1",client_reference_id:id,success_url:returnUrl,cancel_url:returnUrl,"adaptive_pricing[enabled]":"false","automatic_tax[enabled]":"false"});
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
  const mismatch=sessionMismatch(data,id,amount);
  if(mismatch.length)throw new ProviderError("Stripe test response mismatch: "+mismatch.join(", "));
  // Keep the verified identity even when the hosted link is not usable.
  await col.updateOne({_id:id,status:"creating"},{$set:{sessionId:data.id}});
  const status=sessionState(data);
  if(status!=="open")throw new ProviderError("Checkout is not open and unpaid. Verify the existing test status.");
  if(!testUrl(data.url))throw new ProviderError("Stripe hosted checkout URL missing or not on the allowed Stripe origin.");
  if(!Number.isSafeInteger(data.expires_at)||data.expires_at*1000<=Date.now())throw new ProviderError("Checkout expiry is invalid or already passed.");
  await col.updateOne({_id:id,status:"creating"},{$set:{status:"open",sessionId:data.id,url:testUrl(data.url),expiresAt:new Date(data.expires_at*1000),updatedAt:new Date()},$unset:{diagnostic:""}});
  return ok("Test checkout created. Open the link below and use a Stripe test card, not a real card.");
 }catch(e){const diagnostic=e instanceof ProviderError?e.message:"Connection or storage check incomplete.";await col.updateOne({_id:id,status:"creating"},{$set:{status:"uncertain",diagnostic,updatedAt:new Date()}});return fail(diagnostic+" — no payment verified. Review the diagnostic. Identical retries reuse their saved key; an unresolved outcome is not treated as a payment.");}
}
export async function refreshCheckoutTest(id:string){
 const staff=await owner(),c=configuration();if(!staff||!c.ready||!/^[a-f0-9]{64}$/.test(id))return fail("Invalid test request.");
 if(!await throttle("stripe-refresh:"+staff._id))return fail("Status check limit reached.");
 const col=await collection(),row=await col.findOne({_id:id,providerScope:c.scope});
 if(!row||row.status==="creating")return fail("No recoverable test record, or another request is in progress.");
 let sessionId=row.sessionId;
 if(!sessionId){
  // Read-only lookup for a session already created by Stripe. Never POST during recovery.
  if(row.status!=="uncertain")return fail("No saved test session.");
  const q=new URLSearchParams({limit:"100","created[gte]":String(Math.floor(row.createdAt.getTime()/1000)-60),"created[lte]":String(Math.floor(row.updatedAt.getTime()/1000)+60)});
  const matches=new Set<string>();
  let complete=false;
  for(let page=0;page<3;page++){
   const list=await stripe("checkout/sessions?"+q.toString());
   if(list.object!=="list"||!Array.isArray(list.data)||typeof list.has_more!=="boolean")return fail("Stripe session list unavailable.");
   for(const v of list.data)if(v?.client_reference_id===id&&testSessionId(v.id))matches.add(v.id);
   if(!list.has_more){complete=true;break;}
   const last=list.data.at(-1);
   if(!testSessionId(last?.id))return fail("Stripe session list could not be fully verified.");
   q.set("starting_after",last.id);
  }
  if(!complete||matches.size!==1)return fail(matches.size>1?"Multiple matching test sessions. Review Stripe logs; no new link created.":"A unique existing session could not be verified. No new link created.");
  sessionId=Array.from(matches)[0];
 }
 if(!testSessionId(sessionId))return fail("Saved test session ID is invalid.");
 const data=await stripe("checkout/sessions/"+encodeURIComponent(sessionId));
 const mismatch=sessionMismatch(data,id,row.amountPence);
 if(data.id!==sessionId)mismatch.push("saved session ID");
 if(mismatch.length)return fail("Stripe test response mismatch: "+mismatch.join(", ")+". No payment recorded.");
 let status:CheckoutTest["status"]|null=sessionState(data);
 if(!status)return fail("Stripe returned an unrecognised session status. No payment recorded.");
 if(row.status==="paid-test"&&status!=="paid-test")return fail("Previously verified payment retained; review Stripe dashboard.");
 if(row.status==="failed-test"&&status==="pending")status="failed-test";
 const url=status==="open"?testUrl(data.url):"";
 const expiry=Number.isSafeInteger(data.expires_at)?new Date(data.expires_at*1000):null;
 const diagnostic=status==="open"&&!url?"Stripe hosted checkout URL missing or not on the allowed Stripe origin.":status==="open"&&(!expiry||expiry.getTime()<=Date.now())?"Checkout expiry invalid or already passed.":"";
 const saved=await col.updateOne({_id:id,updatedAt:row.updatedAt,status:row.status},{$set:{sessionId,status:diagnostic?"uncertain":status,updatedAt:new Date(),...(expiry?{expiresAt:expiry}:{}),...(url&&!diagnostic?{url}:{}),...(diagnostic?{diagnostic}:{})},$unset:{...(!url||diagnostic?{url:""}:{}),...(!diagnostic?{diagnostic:""}:{})}});
 if(!saved.modifiedCount)return fail("Record changed. Refresh the page before continuing.");
 if(diagnostic)return fail(diagnostic+" No new session created.");
 return ok(status==="paid-test"?"Stripe confirmed a simulated payment. No real money received and no finance entry created.":status==="open"?"Existing test checkout recovered. Open the Stripe test checkout below.":"Stripe test status: "+status+".");
}

const refundTypes=new Set(["charge.refunded","refund.created","refund.updated","refund.failed"]);
const webhookTypes=new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"]);
export async function receiveStripeTestWebhook(raw:Uint8Array,signature:string):Promise<{http:number;status:string}>{
 const c=configuration(),secret=webhookSecret();
 if(process.env.VERCEL_ENV!=="production"||!c.ready||!secret.startsWith("whsec_"))return {http:503,status:"not-configured"};
 if(!validStripeSignature(raw,signature,secret))return {http:400,status:"invalid-signature"};
 let event;
 try{event=JSON.parse(Buffer.from(raw).toString("utf8"));}catch{return {http:400,status:"invalid-json"};}
 if(!event||event.object!=="event"||event.livemode!==false||typeof event.id!=="string"||!/^evt_[A-Za-z0-9_]{1,200}$/.test(event.id))return {http:400,status:"invalid-test-event"};
 if(event.type==="payment_intent.payment_failed")return await receiveFailedAttempt(event,c.scope);
 if(refundTypes.has(event.type))return await receiveRefundEvent(event,c.scope);
 if(!webhookTypes.has(event.type))return {http:200,status:"ignored"};
 const session=event.data?.object;
 if(session?.object!=="checkout.session"||session.livemode!==false||!testSessionId(session.id)||typeof session.client_reference_id!=="string"||!(/^[a-f0-9]{64}$/).test(session.client_reference_id))return {http:200,status:"unrelated"};
 const col=await collection(),row=await col.findOne({_id:session.client_reference_id,providerScope:c.scope});
 if(!row)return {http:200,status:"unrelated"};
 if(row.webhookEvents?.includes(event.id))return await observeDuplicate(col,row._id,c.scope,event.id,event.type);
 // Do not attach an unknown session automatically; the existing recovery flow checks uniqueness.
 if(!row.sessionId||row.status==="creating")return {http:503,status:"awaiting-session-recovery"};
 if(row.sessionId!==session.id||sessionMismatch(session,row._id,row.amountPence).length)return {http:400,status:"session-mismatch"};
 // A signed event is a notification, not a ledger instruction. Retrieve current status from Stripe.
 const data=await stripe("checkout/sessions/"+encodeURIComponent(row.sessionId));
 if(data.id!==row.sessionId||sessionMismatch(data,row._id,row.amountPence).length)return {http:503,status:"verification-mismatch"};
 let status:CheckoutTest["status"]|null=sessionState(data);
 if(!status)return {http:503,status:"unknown-session-status"};
 if(row.status==="paid-test"&&status!=="paid-test")return {http:503,status:"paid-status-review"};
 if(status==="pending"&&(event.type==="checkout.session.async_payment_failed"||row.status==="failed-test"))status="failed-test";
 if(event.type==="checkout.session.async_payment_succeeded"&&status!=="paid-test")return {http:503,status:"awaiting-payment-verification"};
 if(event.type==="checkout.session.completed"&&status==="open")return {http:503,status:"awaiting-completion"};
 if(event.type==="checkout.session.expired"&&status==="open")return {http:503,status:"awaiting-expiry"};
 const now=new Date(),paidAt=status==="paid-test"?(row.webhookPaidAt||now):undefined;
 // One atomic write records both the event receipt and the state; concurrent updates retry.
 const result=await col.updateOne({_id:row._id,providerScope:c.scope,sessionId:row.sessionId,updatedAt:row.updatedAt,status:row.status,webhookEvents:{$ne:event.id}},{$set:{status,updatedAt:now,webhookAt:now,webhookType:event.type,...(paidAt?{webhookPaidAt:paidAt}:{})},$addToSet:{webhookEvents:event.id},$unset:{diagnostic:"",...(status!=="open"?{url:""}:{})}});
 if(!result.modifiedCount){const latest=await col.findOne({_id:row._id,providerScope:c.scope});return latest?.webhookEvents?.includes(event.id)?await observeDuplicate(col,row._id,c.scope,event.id,event.type):{http:503,status:"retry"};}
 if(status==="paid-test"&&row.pilotCustomerId)queuePilotEffects(row._id,c.scope,event.id,event.type);
 return {http:200,status:"verified-test"};
}

async function observeDuplicate(col:Awaited<ReturnType<typeof collection>>,id:string,scope:string,eventId:string,eventType=""):Promise<{http:number;status:string}>{
 const result=await col.updateOne({_id:id,providerScope:scope,webhookEvents:eventId},{$inc:{duplicateDeliveries:1},$set:{lastDuplicateAt:new Date()}});
 if(result.matchedCount&&pilotEffectKind(eventType))queuePilotEffects(id,scope,eventId,eventType);
 return result.matchedCount?{http:200,status:"duplicate"}:{http:503,status:"retry"};
}
export async function reconcileCheckoutTest(id:string){
 const staff=await owner(),c=configuration();if(!staff||!c.ready||!/^[a-f0-9]{64}$/.test(id))return fail("Invalid sandbox reconciliation request.");
 if(!await throttle("stripe-reconcile:"+staff._id))return fail("Reconciliation request limit reached.");
 return reconcileCheckoutRecord(id,c.scope,false);
}
async function reconcileCheckoutRecord(id:string,scope:string,automatic:boolean){
 const c=configuration();if(!c.ready||scope!==c.scope)return fail("Sandbox configuration changed.");
 const col=await collection(),row=await col.findOne({_id:id,providerScope:c.scope});
 if(!row||!testSessionId(row.sessionId)||row.status==="creating")return fail("Recover the saved test session first.");
 if(automatic){const e=await pilotLedgerEvidence(row.jobId);if(!e||row.pilotCustomerId!==e.customerId||!e.rows.some(r=>r._id===id&&r.financeRevision===e.revision&&r.providerScope===scope&&webhookPaid(r,r.amountPence)))return fail("Internal pilot scope invalid.");}
 let state:ChargeReview["state"]|"unpaid"="review",refundedPence:number|null=null,detail="Provider verification incomplete.";
 try{
  const session=await stripe("checkout/sessions/"+encodeURIComponent(row.sessionId));
  if(session.id!==row.sessionId||sessionMismatch(session,id,row.amountPence).length)detail="Checkout identity, amount or currency mismatch.";
  else if(sessionState(session)!=="paid-test"){
   state=row.status==="paid-test"||!sessionState(session)?"review":"unpaid";detail=state==="review"?"Saved status differs from Stripe or is unknown. Review required.":"No completed paid checkout verified.";
  }else if(row.status!=="paid-test")detail="Stripe reports payment but the local test record is not paid. Verify or recover the test first.";
  else if(typeof session.payment_intent!=="string"||!/^pi_[A-Za-z0-9_]{1,200}$/.test(session.payment_intent))detail="PaymentIntent unavailable.";
  else{
   const intent=await stripe("payment_intents/"+encodeURIComponent(session.payment_intent)+"?expand%5B%5D=latest_charge");
   if(intent.id!==session.payment_intent||!intent.latest_charge||typeof intent.latest_charge!=="object")detail="PaymentIntent or charge evidence unavailable.";
   else{
    const charge=intent.latest_charge;
    const checked=checkTestCharge({...intent,latest_charge:charge.id},charge,row.amountPence);
    state=checked.state;refundedPence=checked.refundedPence;
    detail=state==="matched"?"Checkout, successful PaymentIntent and captured charge agree in GBP. No refund or dispute reported.":state==="review"?"PaymentIntent or charge fields do not agree. Review required.":state==="disputed"?"Stripe reports a dispute. Review required.":"Stripe reports a refund. Original test payment retained; no ledger adjustment made.";
   }
  }
 }catch{detail="Stripe evidence unavailable. Try reconciliation again.";}
 const checkedAt=new Date();
 const result=await col.updateOne({_id:id,providerScope:c.scope,sessionId:row.sessionId,updatedAt:row.updatedAt,status:row.status},{$set:{reconciliation:{state,refundedPence,checkedAt,detail,source:"manual"},updatedAt:checkedAt}});
 if(!result.matchedCount)return fail("Test record changed. Refresh and reconcile again.");
 if(row.pilotCustomerId&&row.jobId===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID){await syncPilotJournal(row.jobId);}
 return state==="matched"?ok("Sandbox payment matched. Receipt preview available."):state==="refunded"||state==="part-refunded"?ok("Refund status verified. Original simulated payment retained."):fail(detail);
}

async function receiveRefundEvent(event:{id:string;type:string;data?:{object?:Record<string,unknown>}},scope:string):Promise<{http:number;status:string}>{
 const item=event.data?.object,chargeEvent=event.type==="charge.refunded";
 if(!item||item.livemode!==false||item.object!==(chargeEvent?"charge":"refund"))return {http:400,status:"invalid-refund-event"};
 const pi=item.payment_intent,chargeId=chargeEvent?item.id:item.charge;
 if(typeof pi!=="string"||!/^pi_[A-Za-z0-9_]{1,200}$/.test(pi)||typeof chargeId!=="string"||!/^ch_[A-Za-z0-9_]{1,200}$/.test(chargeId))return {http:200,status:"unrelated"};
 // Legacy records have no PaymentIntent ID. Resolve through the provider's exact filter.
 const list=await stripe("checkout/sessions?"+new URLSearchParams({payment_intent:pi,limit:"2"}).toString());
 if(list.object!=="list"||!Array.isArray(list.data)||typeof list.has_more!=="boolean")return {http:503,status:"lookup-unavailable"};
 if(list.has_more||list.data.length>1)return {http:503,status:"ambiguous-checkout"};
 if(!list.data.length)return {http:200,status:"unrelated"};
 const session=list.data[0];
 if(session?.payment_intent!==pi||!testSessionId(session.id)||typeof session.client_reference_id!=="string"||!(/^[a-f0-9]{64}$/).test(session.client_reference_id))return {http:200,status:"unrelated"};
 const col=await collection(),row=await col.findOne({_id:session.client_reference_id,providerScope:scope});
 if(!row)return {http:200,status:"unrelated"};
 if(row.webhookEvents?.includes(event.id))return await observeDuplicate(col,row._id,scope,event.id,event.type);
 if(!row.sessionId||row.status!=="paid-test")return {http:503,status:"awaiting-payment-verification"};
 if(row.sessionId!==session.id||sessionMismatch(session,row._id,row.amountPence).length||sessionState(session)!=="paid-test")return {http:503,status:"verification-mismatch"};
 const intent=await stripe("payment_intents/"+encodeURIComponent(pi)+"?expand%5B%5D=latest_charge");
 if(intent.id!==pi||!intent.latest_charge||typeof intent.latest_charge!=="object"||intent.latest_charge.id!==chargeId)return {http:503,status:"charge-mismatch"};
 const charge=intent.latest_charge,checked=checkTestCharge({...intent,latest_charge:charge.id},charge,row.amountPence);
 if(checked.state==="review")return {http:503,status:"verification-mismatch"};
 // Stripe-reported gross refunds are not evidence of bank settlement. Failed or updated refunds trigger a fresh check.
 const now=new Date(),detail=checked.state==="matched"?"Current Stripe charge reports no refunded amount or dispute.":checked.state==="disputed"?"Stripe reports a dispute. Review required.":"Stripe reports a refund. Original test payment retained; no ledger adjustment made.";
 const result=await col.updateOne({_id:row._id,providerScope:scope,sessionId:row.sessionId,updatedAt:row.updatedAt,status:"paid-test",webhookEvents:{$ne:event.id}},{$set:{reconciliation:{...checked,checkedAt:now,detail,source:"webhook"},refundWebhookAt:now,updatedAt:now},$addToSet:{webhookEvents:event.id}});
 if(!result.modifiedCount){const latest=await col.findOne({_id:row._id,providerScope:scope});return latest?.webhookEvents?.includes(event.id)?await observeDuplicate(col,row._id,scope,event.id,event.type):{http:503,status:"retry"};}
 if(row.pilotCustomerId)queuePilotEffects(row._id,scope,event.id,event.type);
 return {http:200,status:"verified-refund-test"};
}

async function receiveFailedAttempt(event:{id:string;created?:unknown;data?:{object?:Record<string,unknown>}},scope:string):Promise<{http:number;status:string}>{
 const intent=event.data?.object;
 if(!intent||intent.object!=="payment_intent"||intent.livemode!==false||typeof intent.id!=="string"||!/^pi_[A-Za-z0-9_]{1,200}$/.test(intent.id))return {http:400,status:"invalid-failure-event"};
 const pi=intent.id;
 // Signed historical failure notification, not a new payment or a terminal checkout state.
 const list=await stripe("checkout/sessions?"+new URLSearchParams({payment_intent:pi,limit:"2"}).toString());
 if(list.object!=="list"||!Array.isArray(list.data)||typeof list.has_more!=="boolean")return {http:503,status:"lookup-unavailable"};
 if(list.has_more||list.data.length>1)return {http:503,status:"ambiguous-checkout"};
 if(!list.data.length)return {http:200,status:"unrelated"};
 const session=list.data[0];
 if(session?.payment_intent!==pi||!testSessionId(session.id)||typeof session.client_reference_id!=="string"||!(/^[a-f0-9]{64}$/).test(session.client_reference_id))return {http:200,status:"unrelated"};
 const col=await collection(),row=await col.findOne({_id:session.client_reference_id,providerScope:scope});
 if(!row)return {http:200,status:"unrelated"};
 if(row.webhookEvents?.includes(event.id))return await observeDuplicate(col,row._id,scope,event.id);
 if(!row.sessionId||row.status==="creating")return {http:503,status:"awaiting-session-recovery"};
 if(row.sessionId!==session.id||sessionMismatch(session,row._id,row.amountPence).length||intent.currency!=="gbp"||intent.amount!==row.amountPence)return {http:503,status:"verification-mismatch"};
 const state=sessionState(session);
 if(!state)return {http:503,status:"unknown-session-status"};
 // Verify identity and amount against current Stripe data; the last error may have been cleared by a later retry.
 const current=await stripe("payment_intents/"+encodeURIComponent(pi));
 if(current.object!=="payment_intent"||current.id!==pi||current.livemode!==false||current.currency!=="gbp"||current.amount!==row.amountPence)return {http:503,status:"intent-mismatch"};
 const now=new Date();
 const eventAt=typeof event.created==="number"&&Number.isSafeInteger(event.created)&&event.created>0&&event.created*1000<=now.getTime()+300000?new Date(event.created*1000):now;
 // Preserve the authoritative checkout status and URL. A late failed event must never downgrade a paid/refunded record.
 // One atomic update counts each distinct notification once. The normal completed webhook confirms successful retry.
 const result=await col.updateOne({_id:row._id,providerScope:scope,sessionId:row.sessionId,updatedAt:row.updatedAt,status:row.status,webhookEvents:{$ne:event.id}},{$inc:{failureEvents:1},$max:{lastFailureAt:eventAt},$set:{updatedAt:now},$addToSet:{webhookEvents:event.id}});
 if(!result.modifiedCount){const latest=await col.findOne({_id:row._id,providerScope:scope});return latest?.webhookEvents?.includes(event.id)?await observeDuplicate(col,row._id,scope,event.id):{http:503,status:"retry"};}
 return {http:200,status:"verified-failure-test"};
}


// Explicitly allow one verified internal account and one accepted test quotation.
// The pilot never updates customer billing, sends emails, or permits a live key.
async function customerPilotContext(quoteId:string){
 const c=configuration(),u=await currentCustomer();
 if(!u||!validProjectId(quoteId)||!pilotAccountAllowed({enabled:process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_ENABLED==="true",production:process.env.VERCEL_ENV==="production",sandbox:c.ready,webhook:webhookSecret().startsWith("whsec_"),customerId:process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_CUSTOMER_ID||"",quoteId:process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||""},u,quoteId))return null;
 const [q,j,f,rows]=await Promise.all([
  (await quotations()).findOne({_id:quoteId,customerId:u._id,status:"accepted"}),
  (await jobs()).findOne({_id:quoteId,customerId:u._id,status:{$ne:"cancelled"}}),
  (await jobFinances()).findOne({_id:quoteId}),
  (await collection()).find({jobId:quoteId,pilotCustomerId:{$exists:true}}).limit(4).toArray()
 ]);
 if(!q||!j||!f||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||f.quoteReference!==q.reference||j.totalPence!==q.totalPence||f.totalPence!==q.totalPence||!Number.isSafeInteger(f.revision)||f.revision<1||!Array.isArray(f.entries))return null;
 // Refuse test execution against a quotation with any actual payment record.
 const hasPayments=f.entries.some(e=>e.kind==="payment");
 const plan:PilotPlan=quotationPilotPlan(f.totalPence,f.depositPence,hasPayments,rows.map(r=>({
  mode:r.mode,status:r.status,amount:r.amountPence,confirmed:webhookPaid(r,r.amountPence),review:!!r.reconciliation&&r.reconciliation.state!=="matched",sameRevision:r.financeRevision===f.revision&&r.providerScope===c.scope&&r.pilotCustomerId===u._id,
  usable:r.status==="open"&&!!r.expiresAt&&r.expiresAt.getTime()>Date.now()&&!!testUrl(r.url)
 })));
 return {u,f,rows,plan,scope:c.scope};
}
export async function customerQuotePilotData(quoteId:string){
 try{
  const ctx=await customerPilotContext(quoteId);if(!ctx)return null;
  const receipts=pilotReceiptProjection(ctx.f.totalPence,ctx.f.depositPence,ctx.rows.map(r=>({
   id:r._id,mode:r.mode,amount:r.amountPence,confirmed:webhookPaid(r,r.amountPence),
   sameRevision:r.financeRevision===ctx.f.revision&&r.providerScope===ctx.scope&&r.pilotCustomerId===ctx.u._id,
   paidAt:r.webhookPaidAt?.toISOString()||"",check:r.reconciliation?{state:r.reconciliation.state,refunded:r.reconciliation.refundedPence,checkedAt:r.reconciliation.checkedAt.toISOString()}:undefined
  })),ctx.f.entries.some(e=>e.kind==="payment"));
  return {plan:ctx.plan,revision:ctx.f.revision,reference:ctx.f.quoteReference,receipts};
 }catch{return null;}
}
export async function startCustomerQuotePilot(quoteId:string,mode:string,revision:number,expectedAmount:number,confirmed:boolean){
 if(!confirmed||!["deposit","balance"].includes(mode)||!Number.isSafeInteger(revision)||revision<1||!Number.isSafeInteger(expectedAmount)||expectedAmount<30||expectedAmount>99999999)return "";
 try{
  const ctx=await customerPilotContext(quoteId);
  if(!ctx||ctx.f.revision!==revision||!await customerThrottle("quotation-pilot",ctx.u.email,8))return "";
  const plan=ctx.plan;
  if((plan.state!=="ready"&&plan.state!=="open")||plan.mode!==mode||plan.amount!==expectedAmount)return "";
  if(plan.state==="ready"){
   const created=await createCheckoutTestInternal("customer:"+ctx.u._id,quoteId,plan.mode,revision,"",{customerId:ctx.u._id,amount:plan.amount});
   if(!created.ok)return "";
  }
  const after=await customerPilotContext(quoteId);
  if(!after||after.f.revision!==revision||after.plan.state!=="open"||after.plan.mode!==mode||after.plan.amount!==expectedAmount)return "";
  const row=after.rows.find(r=>r.mode===mode);
  return testUrl(row?.url);
 }catch{return "";}
}


// Strictly internal mail. The existing pilot allowlist is also the recipient allowlist.
// Never mail arbitrary checkout addresses, standard catalogue tests or commercial records.
async function pilotMailContext(id:string,scope:string,kind:PilotMailKind,manual:boolean){
 const c=configuration(),quoteId=process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||"",customerId=process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_CUSTOMER_ID||"";
 if(process.env.VERCEL_ENV!=="production"||process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_ENABLED!=="true"||!c.ready||c.scope!==scope||!webhookSecret().startsWith("whsec_")||!validProjectId(quoteId)||!validEmail(customerId)||!/^[a-f0-9]{64}$/.test(id)||!mailReady())return null;
 const [u,q,j,f,rows]=await Promise.all([
  (await customers()).findOne({_id:customerId,verified:true},{projection:{_id:1,email:1,verified:1}}),
  (await quotations()).findOne({_id:quoteId,customerId,status:"accepted"}),
  (await jobs()).findOne({_id:quoteId,customerId,status:{$ne:"cancelled"}}),
  (await jobFinances()).findOne({_id:quoteId}),
  (await collection()).find({jobId:quoteId,pilotCustomerId:{$exists:true}}).limit(4).toArray()
 ]);
 if(!u||u.email!==customerId||!q||!j||!f||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||f.quoteReference!==q.reference||j.totalPence!==q.totalPence||f.totalPence!==q.totalPence||!Number.isSafeInteger(f.revision)||f.revision<1||!Array.isArray(f.entries))return null;
 const projection=pilotReceiptProjection(f.totalPence,f.depositPence,rows.map(r=>({
  id:r._id,mode:r.mode,amount:r.amountPence,confirmed:webhookPaid(r,r.amountPence),
  sameRevision:r.financeRevision===f.revision&&r.providerScope===scope&&r.pilotCustomerId===customerId,
  paidAt:r.webhookPaidAt?.toISOString()||"",check:r.reconciliation?{state:r.reconciliation.state,refunded:r.reconciliation.refundedPence,checkedAt:r.reconciliation.checkedAt.toISOString()}:undefined
 })),f.entries.some(e=>e.kind==="payment"));
 const row=rows.find(r=>r._id===id),receipt=projection.rows.find(r=>r.reference==="TEST-"+id.slice(0,16).toUpperCase());
 if(projection.state!=="ready"||!row||!receipt||!webhookPaid(row,row.amountPence))return null;
 if(kind==="payment"&&(receipt.state!=="matched"&&(manual||receipt.state!=="unchecked")))return null;
 if(kind==="refund"&&(!["part-refunded","refunded"].includes(receipt.state)||!receipt.refunded||!row.refundWebhookAt||row.reconciliation?.source!=="webhook"))return null;
 const refundPence=kind==="refund"?receipt.refunded!:0;
 // If any other confirmed receipt is disputed or refunded, do not describe the quote as fully settled.
 const fullyConfirmed=kind==="payment"&&receipt.mode==="balance"&&projection.rows.length===2&&projection.remaining===0&&projection.rows.every(r=>r.state==="matched"||r.state==="unchecked");
 const content=pilotMailMessage({kind,mode:receipt.mode,amount:receipt.amount,refundPence,reference:receipt.reference,quoteReference:f.quoteReference,quoteId,at:kind==="refund"?receipt.checkedAt:receipt.paidAt,fullyConfirmed});
 return content?{to:u.email,content,refundPence}:null;
}
async function deliverPilotMail(id:string,scope:string,kind:PilotMailKind,manual:boolean){
 try{
  const ctx=await pilotMailContext(id,scope,kind,manual);
  if(!ctx)return fail("No eligible internal payment email. Verify pilot scope and reconciliation.");
  const key=pilotMailKey(id,kind,ctx.refundPence);if(!key)return fail("Invalid test mail identity.");
  const col=await pilotMailCollection();
  try{await col.insertOne({_id:key,paymentId:id,kind,refundPence:ctx.refundPence,status:"sending",createdAt:new Date()});}
  catch(e){
   if((e as {code?:number}).code!==11000)throw e;
   const old=await col.findOne({_id:key});
   return old?.status==="accepted"?ok("Resend already accepted this test email. No duplicate sent."):fail("Existing test email attempt: "+(old?.status||"review")+". Check Resend before any further action. No duplicate sent.");
  }
  const finish=async(status:PilotMailRecord["status"],reason?:string,providerId?:string)=>{await col.updateOne({_id:key,status:"sending"},{$set:{status,completedAt:new Date(),...(reason?{reason}:{}),...(providerId?{providerId}:{})}});};
  // The durable claim is never automatically reset, even on ambiguous outcomes.
  // A final state check prevents a changed or refunded record from being mailed as paid.
  const latest=await pilotMailContext(id,scope,kind,manual);
  if(!latest||latest.to!==ctx.to||latest.refundPence!==ctx.refundPence||JSON.stringify(latest.content)!==JSON.stringify(ctx.content)){await finish("failed","record-changed");return fail("Payment changed before sending. No email sent.");}
  const from=process.env.CUSTOMER_EMAIL_FROM?.trim(),apiKey=process.env.CUSTOMER_RESEND_API_KEY?.trim();
  if(!from||!apiKey){await finish("failed","configuration");return fail("Customer email configuration unavailable.");}
  let response:Response;
  try{response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+apiKey,"Idempotency-Key":key},body:JSON.stringify({from,to:[ctx.to],...ctx.content}),signal:AbortSignal.timeout(8000),redirect:"error",cache:"no-store"});}
  catch{await finish("uncertain","network");return fail("Email outcome uncertain. Check Resend; no automatic resend.");}
  if(!response.ok){await finish(response.status>=500||response.status===409?"uncertain":"failed","provider-http-"+response.status);return fail("Resend HTTP "+response.status+". Check delivery logs; no automatic resend.");}
  const data=await response.json().catch(()=>null);
  if(typeof data?.id!=="string"||!data.id){await finish("uncertain","missing-provider-id");return fail("Resend outcome uncertain. No automatic resend.");}
  await finish("accepted",undefined,data.id);
  return ok("Resend accepted the internal test email. Check the mailbox for delivery.");
 }catch{console.error("Internal Stripe test email outcome unavailable");return fail("Test email outcome unavailable. Check Resend and Finance before retrying.");}
}
export async function sendExistingPilotMail(id:string,kind:string,confirmed:boolean){
 const staff=await owner(),c=configuration();
 if(!staff||!confirmed||!c.ready||!["payment","refund"].includes(kind)||!/^[a-f0-9]{64}$/.test(id)||!await throttle("stripe-pilot-mail:"+staff._id))return fail("Owner confirmation and valid internal payment required.");
 return deliverPilotMail(id,c.scope,kind as PilotMailKind,true);
}

 // Internal scoped sandbox evidence. Callers enforce owner authorization or verified provider event.
 async function pilotLedgerEvidence(quoteId:string){
  const c=configuration(),customerId=process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_CUSTOMER_ID||"";
  if(process.env.VERCEL_ENV!=="production"||!c.ready||!webhookSecret().startsWith("whsec_")||process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_ENABLED!=="true"||quoteId!==process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||!validProjectId(quoteId)||!validEmail(customerId))return null;
  const [u,q,j,f,rows]=await Promise.all([
   (await customers()).findOne({_id:customerId,verified:true},{projection:{_id:1,email:1}}),
   (await quotations()).findOne({_id:quoteId,customerId,status:"accepted"}),
   (await jobs()).findOne({_id:quoteId,customerId,status:{$ne:"cancelled"}}),
   (await jobFinances()).findOne({_id:quoteId}),
   (await collection()).find({jobId:quoteId,pilotCustomerId:{$exists:true}}).limit(4).toArray()
  ]);
  if(!u||u.email!==customerId||!q||!j||!f||j.sourceKey!==q.sourceKey||j.quoteReference!==q.reference||f.quoteReference!==q.reference||j.totalPence!==q.totalPence||f.totalPence!==q.totalPence||!Number.isSafeInteger(f.revision)||f.revision<1||!Array.isArray(f.entries))return null;
  const projected=pilotReceiptProjection(f.totalPence,f.depositPence,rows.map(r=>({id:r._id,mode:r.mode,amount:r.amountPence,confirmed:webhookPaid(r,r.amountPence),sameRevision:r.financeRevision===f.revision&&r.providerScope===c.scope&&r.pilotCustomerId===customerId,paidAt:r.webhookPaidAt?.toISOString()||"",check:r.reconciliation?{state:r.reconciliation.state,refunded:r.reconciliation.refundedPence,checkedAt:r.reconciliation.checkedAt.toISOString()}:undefined})),f.entries.some(e=>e.kind==="payment"));
  const plan=ledgerPreview(f.totalPence,f.depositPence,rows.map(r=>{const receipt=projected.rows.find(v=>v.reference==="TEST-"+r._id.slice(0,16).toUpperCase());return {id:r._id,mode:r.mode,amount:r.amountPence,refunded:receipt?.refunded??-1,state:receipt?.state||"review",eligible:projected.state==="ready"&&r.financeRevision===f.revision&&r.providerScope===c.scope&&r.pilotCustomerId===customerId,confirmed:webhookPaid(r,r.amountPence)};}),f.entries.some(e=>e.kind==="payment"));
  const confirmed=rows.filter(r=>webhookPaid(r,r.amountPence));
  const candidates:JournalPayment[]=confirmed.map(r=>{const receipt=projected.rows.find(v=>v.reference==="TEST-"+r._id.slice(0,16).toUpperCase());return {id:r._id,mode:r.mode,amount:r.amountPence,refunded:receipt?.refunded??-1,checkedAt:receipt?.checkedAt||""};});
  const eligible=projected.state==="ready"&&confirmed.length>0&&confirmed.every(r=>{const v=projected.rows.find(x=>x.reference==="TEST-"+r._id.slice(0,16).toUpperCase());return !!v&&["matched","part-refunded","refunded"].includes(v.state)&&v.refunded!==null;});
  return {plan,total:f.totalPence,deposit:f.depositPence,actualPaid:financeTotals(f).paid,revision:f.revision,customerId,scope:c.scope,candidates,eligible,rows};
 }
 type JournalDoc=SandboxJournal&{_id:string;financeRevision:number;providerScope:string;pilotCustomerId:string;updatedAt:Date};
 const journalCollection=async()=>(await getDatabase()).collection<JournalDoc>("creative_stripe_pilot_journals");
 const journalMatches=(doc:JournalDoc,e:NonNullable<Awaited<ReturnType<typeof pilotLedgerEvidence>>>)=>doc.financeRevision===e.revision&&doc.providerScope===e.scope&&doc.pilotCustomerId===e.customerId;
 // Every attempt reloads evidence and uses a compare-and-swap revision. No actual finance writes.
 async function syncPilotJournal(quoteId:string){
  try{
   const col=await journalCollection();
   for(let attempt=0;attempt<3;attempt++){
    const prior=await col.findOne({_id:quoteId}),e=await pilotLedgerEvidence(quoteId);
    if(!e||!e.eligible||prior&&!journalMatches(prior,e))return fail("Sandbox journal requires reconciliation or scope review. No entries posted.");
    const next=planJournal(e.total,e.deposit,prior,e.candidates,new Date().toISOString());
    if(next.state==="review")return fail(next.reason+". No entries posted.");
    if(!next.changed)return ok("Sandbox journal already up to date. No duplicate entries posted.");
    const row:JournalDoc={_id:quoteId,financeRevision:e.revision,providerScope:e.scope,pilotCustomerId:e.customerId,updatedAt:new Date(),...next.journal};
    if(!prior){try{await col.insertOne(row);return ok("Sandbox journal saved: "+next.added+" new entries. Actual Finance unchanged.");}catch(error){if((error as {code?:number}).code!==11000)throw error;continue;}}
    const saved=await col.replaceOne({_id:quoteId,revision:prior.revision,financeRevision:e.revision,providerScope:e.scope,pilotCustomerId:e.customerId},row);
    if(saved.modifiedCount)return ok("Sandbox journal updated: "+next.added+" new entries. Actual Finance unchanged.");
   }
   return fail("Concurrent journal change. Reload and synchronise again.");
  }catch{console.error("Sandbox journal synchronisation failed");return fail("Sandbox journal unavailable. No actual Finance entries created.");}
 }
 export async function syncExistingPilotJournal(quoteId:string,confirmed:boolean){
  const staff=await owner();
  if(!staff||!confirmed||quoteId!==process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID||!validProjectId(quoteId)||!await throttle("stripe-pilot-journal:"+staff._id))return fail("Owner confirmation and designated test quotation required.");
  return syncPilotJournal(quoteId);
 }
 export async function customerPilotLedgerPreview(quoteId:string){
  if(!await owner())return null;
  const e=await pilotLedgerEvidence(quoteId);if(!e)return null;
  const saved=await (await journalCollection()).findOne({_id:quoteId});
  const scopeValid=!saved||journalMatches(saved,e);
  const check=e.eligible&&scopeValid?planJournal(e.total,e.deposit,saved,e.candidates,new Date().toISOString()):null;
  const journal=saved&&scopeValid?{revision:saved.revision,updatedAt:saved.updatedAt,entries:saved.entries.map(v=>({key:v.key,reference:"TEST-"+v.paymentId.slice(0,16).toUpperCase(),kind:v.kind,amount:v.amount,postedAt:v.postedAt})),gross:saved.payments.reduce((n,r)=>n+r.amount,0),refunds:saved.payments.reduce((n,r)=>n+r.refunded,0),net:saved.entries.reduce((n,v)=>n+v.amount,0)}:null;
  const automation=await (await pilotEffectCollection()).find({quoteId,paymentId:{$in:e.rows.map(r=>r._id)}},{projection:{_id:1,paymentId:1,kind:1,attempts:1,status:1,journal:1,mail:1,updatedAt:1}}).sort({updatedAt:-1}).limit(10).toArray();
  return {plan:e.plan,total:e.total,actualPaid:e.actualPaid,journal,journalStatus:!check||check.state==="review"?"review":check.changed?"needs-sync":"current",automation:automation.map(v=>({key:v._id,reference:"TEST-"+v.paymentId.slice(0,16).toUpperCase(),kind:v.kind,attempts:v.attempts,status:v.status,journal:v.journal,mail:v.mail,updatedAt:v.updatedAt}))};
 }


type PilotEffectAudit={_id:string;quoteId:string;paymentId:string;eventId:string;kind:"payment"|"refund";attempts:number;status:"processing"|"complete"|"review";journal:string;mail:string;updatedAt:Date;leaseUntil:Date};
const pilotEffectCollection=async()=>(await getDatabase()).collection<PilotEffectAudit>("creative_stripe_pilot_effects");
function queuePilotEffects(id:string,scope:string,eventId:string,eventType:string){
 const kind=pilotEffectKind(eventType);if(!kind)return;
 try{after(async()=>{await runPilotEffects(id,scope,eventId,kind);});}catch{console.error("Pilot automation scheduling unavailable");}
}
async function runPilotEffects(id:string,scope:string,eventId:string,kind:"payment"|"refund"){
 let auditId="",attempt=0;
 try{
  const c=configuration(),row=await (await collection()).findOne({_id:id,providerScope:scope,webhookEvents:eventId});
  if(!c.ready||c.scope!==scope||!row?.pilotCustomerId||!webhookPaid(row,row.amountPence)||row.jobId!==process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return;
  const e=await pilotLedgerEvidence(row.jobId);
  if(!e||row.pilotCustomerId!==e.customerId||row.financeRevision!==e.revision||!e.rows.some(r=>r._id===id&&r.providerScope===scope))return;
  auditId=createHash("sha256").update(JSON.stringify([scope,id,eventId,kind])).digest("hex");
  const col=await pilotEffectCollection(),now=new Date(),leaseUntil=new Date(now.getTime()+90000);
  let claim:PilotEffectAudit|null;
  try{
   claim=await col.findOneAndUpdate({_id:auditId,$or:[{leaseUntil:{$lte:now}},{status:{$ne:"processing"}}]},{$set:{quoteId:row.jobId,paymentId:id,eventId,kind,status:"processing",journal:"Checking",mail:"Checking",updatedAt:now,leaseUntil},$inc:{attempts:1}},{upsert:true,returnDocument:"after"});
  }catch(error){if((error as {code?:number}).code===11000)return;throw error;}
  if(!claim)return;attempt=claim.attempts;
  let current=row;
  // A replay of an already reconciled event is a recovery, not a fresh payment or refund.
  if(!current.reconciliation&&kind==="payment"){
   await reconcileCheckoutRecord(id,scope,true);
   const refreshed=await (await collection()).findOne({_id:id,providerScope:scope,webhookEvents:eventId});
   if(!refreshed)throw Error("Evidence unavailable");current=refreshed;
  }
  const journal=await syncPilotJournal(row.jobId);
  let mail=ok("Not eligible for this event; no email sent.");
  if(kind==="payment"&&current.reconciliation?.state==="matched")mail=await deliverPilotMail(id,scope,"payment",true);
  if(kind==="refund"&&(current.reconciliation?.state==="part-refunded"||current.reconciliation?.state==="refunded"))mail=await deliverPilotMail(id,scope,"refund",true);
  // A payment that has since been refunded must never generate a new paid confirmation.
  const ready=!!current.reconciliation&&["matched","part-refunded","refunded"].includes(current.reconciliation.state);
  await col.updateOne({_id:auditId,attempts:attempt,status:"processing"},{$set:{status:ready&&journal.ok&&mail.ok?"complete":"review",journal:journal.message,mail:mail.message,updatedAt:new Date(),leaseUntil:new Date(0)}});
 }catch{
  console.error("Pilot webhook automation requires review");
  if(auditId&&attempt)try{await (await pilotEffectCollection()).updateOne({_id:auditId,attempts:attempt,status:"processing"},{$set:{status:"review",journal:"Check the sandbox journal and reconciliation",mail:"Check Resend status; do not resend blindly",updatedAt:new Date(),leaseUntil:new Date(0)}});}catch{}
 }
}
