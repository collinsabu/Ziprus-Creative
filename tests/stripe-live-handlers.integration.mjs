import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {createHash,createHmac,randomBytes,randomUUID} from "node:crypto";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {MongoClient} from "mongodb";

// Never run against an existing business database. CI starts a fresh local replica set.
if(process.env.ZC_ISOLATED_PAYMENT_TEST!=="1"||process.env.MONGODB_URI||process.env.CREATIVE_STRIPE_LIVE_SECRET_KEY||process.env.CUSTOMER_RESEND_API_KEY)throw Error("Disposable CI environment required");
const uri="mongodb://127.0.0.1:27017/?replicaSet=rs0&serverSelectionTimeoutMS=10000";
const env={MONGODB_URI:uri,MONGODB_DB:"ziprus_creative",VERCEL_ENV:"production",CREATIVE_STRIPE_LIVE_SECRET_KEY:"sk_live_simulated_only",CREATIVE_STRIPE_LIVE_ACCOUNT_ID:"acct_fixture",CREATIVE_STRIPE_LIVE_WEBHOOK_SECRET:"whsec_simulated_only",CREATIVE_STRIPE_LIVE_CRON_SECRET:"isolated-ci-scheduler-credential-never-live",CUSTOMER_RESEND_API_KEY:"mock-resend-only",CUSTOMER_EMAIL_FROM:"Fixture <fixture@example.test>",CUSTOMER_APP_URL:"https://example.test",CREATIVE_COMMERCIAL_VAT_STATUS:"not-registered",CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION:"2026-12-13-v1"};
for(const suffix of ["WEBHOOK_INTAKE","POSTING","WORKER","SCHEDULER","CHECKOUT","CUSTOMER_RELEASE","MAIL"])env["CREATIVE_STRIPE_LIVE_"+suffix+"_ENABLED"]="true";
Object.assign(process.env,env);
const root=new URL("../",import.meta.url);
const stub="data:text/javascript,"+encodeURIComponent('export async function cookies(){return {get(name){const value=globalThis.__zcTestCookies[name];return value?{value}:undefined;}};} export async function headers(){return new Headers({"x-vercel-forwarded-for":"127.0.0.1"});}');
globalThis.__zcTestCookies={};
const hook=registerHooks({resolve(spec,ctx,next){
 if(spec==="server-only")return {url:"data:text/javascript,export%20%7B%7D",shortCircuit:true};
 if(spec==="next/headers")return {url:stub,shortCircuit:true};
 if(spec==="next/navigation")return {url:"data:text/javascript,"+encodeURIComponent('export function redirect(path){throw Object.assign(new Error(path),{digest:"NEXT_REDIRECT",path});}'),shortCircuit:true};
 if(spec==="next/cache")return {url:"data:text/javascript,"+encodeURIComponent('export function revalidatePath(){}'),shortCircuit:true};
 if(spec.startsWith("@/")){const u=new URL(spec.slice(2)+".ts",root);return next(u.href,ctx);}
 if(spec.startsWith(".")&&ctx.parentURL?.startsWith(root.href)&&!spec.endsWith(".ts")&&!spec.endsWith(".mjs")&&!spec.endsWith(".js")){
  const u=new URL(spec+".ts",ctx.parentURL);if(existsSync(fileURLToPath(u)))return next(u.href,ctx);
 }
 return next(spec,ctx);
}});
const account=env.CREATIVE_STRIPE_LIVE_ACCOUNT_ID,owner="owner@example.test",other="other@example.test",id=randomUUID(),quoteRef="ZC-Q-"+id.toUpperCase(),digest=s=>createHash("sha256").update(s).digest("hex"),staffToken=randomBytes(32).toString("base64url"),managerToken=randomBytes(32).toString("base64url"),customerToken=randomBytes(32).toString("base64url"),otherToken=randomBytes(32).toString("base64url");
const auth=()=>new Request("http://localhost/api/cron/test",{headers:{authorization:"Bearer "+env.CREATIVE_STRIPE_LIVE_CRON_SECRET}});
const timestamp=Math.floor(Date.now()/1000),events=new Map(),sessions=new Map(),intents=new Map(),charges=new Map(),refunds=new Map(),keys=new Map(),mails=new Map();
let unexpected=[];
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,init={})=>{
 const u=new URL(typeof input==="string"?input:input.url??input.href),h=new Headers(init.headers),method=init.method??"GET";
 if(u.origin==="https://api.stripe.com"&&h.get("authorization")==="Bearer "+env.CREATIVE_STRIPE_LIVE_SECRET_KEY){
  const path=u.pathname.slice(4),json=v=>Response.json(v);
  if(path==="account"&&method==="GET")return json({object:"account",id:account,charges_enabled:true,payouts_enabled:true,details_submitted:true,country:"GB",default_currency:"gbp",email:"private-fixture@example.test"});
  if(path==="checkout/sessions"&&method==="POST"){
   const p=new URLSearchParams(init.body),key=h.get("idempotency-key");
   assert.ok(key);const old=keys.get(key);if(old)return json(sessions.get(old));
   const n=sessions.size+1,sid="cs_live_fixture"+n,pid="pi_fixture"+n,charge="ch_fixture"+n,amount=Number(p.get("line_items[0][price_data][unit_amount]"));
   const s={object:"checkout.session",id:sid,livemode:true,mode:"payment",status:"open",payment_status:"unpaid",currency:"gbp",amount_total:amount,client_reference_id:p.get("client_reference_id"),metadata:{reservation_id:p.get("metadata[reservation_id]")},expires_at:Number(p.get("expires_at")),payment_intent:pid,url:"https://checkout.stripe.com/c/pay/"+sid};
   sessions.set(sid,s);keys.set(key,sid);intents.set(pid,{object:"payment_intent",id:pid,livemode:true,currency:"gbp",status:"succeeded",amount,amount_received:amount,latest_charge:charge});charges.set(charge,{object:"charge",id:charge,livemode:true,payment_intent:pid,currency:"gbp",status:"succeeded",captured:true,paid:true,disputed:false,amount,amount_captured:amount,amount_refunded:0,created:timestamp});refunds.set(charge,[]);return json(s);
  }
  if(method==="GET"){
   if(path.startsWith("checkout/sessions/")&&sessions.has(path.slice(18)))return json(sessions.get(path.slice(18)));
   if(path.startsWith("events/")&&events.has(path.slice(7)))return json(events.get(path.slice(7)));
   if(path.startsWith("payment_intents/")&&intents.has(path.slice(16)))return json(intents.get(path.slice(16)));
   if(path.startsWith("charges/")&&charges.has(path.slice(8)))return json(charges.get(path.slice(8)));
   if(path==="refunds"&&refunds.has(u.searchParams.get("charge")))return json({object:"list",has_more:false,data:refunds.get(u.searchParams.get("charge"))});
  }
 }
 if(u.href==="https://api.resend.com/emails"&&method==="POST"&&h.get("authorization")==="Bearer "+env.CUSTOMER_RESEND_API_KEY){
  const k=h.get("idempotency-key"),body=JSON.parse(init.body);assert.ok(k);assert.deepEqual(body.to,[owner]);
  if(!mails.has(k))mails.set(k,{id:"mock-mail-"+(mails.size+1),body});return Response.json({id:mails.get(k).id});
 }
 unexpected.push(method+" "+u.origin+u.pathname);throw Error("External fetch forbidden");
};
function cookie(name,value){globalThis.__zcTestCookies[name]=value;}
function signed(event,secret=env.CREATIVE_STRIPE_LIVE_WEBHOOK_SECRET){const raw=JSON.stringify(event),t=Math.floor(Date.now()/1000),sig=createHmac("sha256",secret).update(t+"."+raw).digest("hex");return new Request("http://localhost/api/webhooks/stripe-live",{method:"POST",body:raw,headers:{"stripe-signature":"t="+t+",v1="+sig}});}
function event(kind,obj){const e={object:"event",id:"evt_fixture"+(events.size+1),type:kind,livemode:true,created:timestamp,data:{object:structuredClone(obj)}};events.set(e.id,e);return e;}
test("commercial handlers: real DB, simulated request sessions, mocked provider transport",async()=>{
 const client=new MongoClient(uri);await client.connect();const db=client.db("ziprus_creative");
 try{
  assert.equal((await db.listCollections().toArray()).length,0,"database must be empty");
  const now=new Date(),expiresAt=new Date(Date.now()+3600000),sourceKey="idea:"+randomUUID();
  await db.collection("customer_accounts").insertMany([owner,other].map(email=>({_id:email,email,name:"Fixture",verified:true,version:1,createdAt:now})));
  await db.collection("customer_sessions").insertMany([[customerToken,owner],[otherToken,other]].map(([t,customerId])=>({_id:digest(t),customerId,version:1,expiresAt})));
  await db.collection("staff_users").insertMany([{_id:"owner",role:"owner",email:owner},{_id:"manager",role:"manager",email:"manager@example.test"}].map(v=>({...v,active:true,mustChange:false,version:1,createdAt:now})));
  await db.collection("staff_sessions").insertMany([[staffToken,"owner"],[managerToken,"manager"]].map(([t,userId])=>({_id:digest(t),userId,version:1,expiresAt})));
  await db.collection("customer_quotations").insertOne({_id:id,reference:quoteRef,customerId:owner,sourceKey,status:"accepted",revision:1,totalPence:1000,title:"Fixture",createdAt:now,updatedAt:now});
  await db.collection("creative_jobs").insertOne({_id:id,reference:"ZC-J-"+id.toUpperCase(),quoteReference:quoteRef,customerId:owner,sourceKey,status:"ready",revision:1,totalPence:1000,tasks:[{id:"fixture",done:true}],updatedAt:now});
  const fc=db.collection("creative_job_finances");await fc.insertOne({_id:id,reference:"ZC-F-"+id.toUpperCase(),quoteReference:quoteRef,totalPence:1000,depositPence:400,entries:[],revision:1,createdAt:now,updatedAt:now});
  const {approveLiveQuote,reserveLiveQuoteCheckout}=await import("../lib/creative-stripe-live-reservation.ts");
  const {createReservedLiveSession}=await import("../lib/creative-stripe-live-session.ts");
  const {commercialCustomerOption}=await import("../lib/creative-stripe-live-customer.ts");
  const {closeCommercialJob}=await import("../lib/creative-stripe-live-closure.ts");
  const {GET:connection}=await import("../app/api/admin/stripe-live-connection/route.ts");
  assert.equal((await connection()).status,404);
  cookie("zc_staff_session",managerToken);assert.equal((await connection()).status,404);
  cookie("zc_staff_session",staffToken);const connected=await connection();assert.equal(connected.status,200);assert.match(connected.headers.get("cache-control"),/private, no-store/);assert.deepEqual(await connected.json(),{status:"connected",accountMatches:true,chargesEnabled:true,payoutsEnabled:true,detailsSubmitted:true,ukAccount:true,gbpDefault:true});
  process.env.CREATIVE_STRIPE_LIVE_ACCOUNT_ID="acct_wrong";assert.equal((await connection()).status,409);process.env.CREATIVE_STRIPE_LIVE_ACCOUNT_ID=account;
  process.env.CREATIVE_STRIPE_LIVE_WEBHOOK_INTAKE_ENABLED="false";assert.equal((await connection()).status,503);process.env.CREATIVE_STRIPE_LIVE_WEBHOOK_INTAKE_ENABLED="true";
  cookie("zc_staff_session","");
  const {POST}=await import("../app/api/webhooks/stripe-live/route.ts");
  const {GET:worker}=await import("../app/api/cron/stripe-live-worker/route.ts");
  const {GET:mail}=await import("../app/api/cron/stripe-live-mail/route.ts");
  const {GET:receipt}=await import("../app/api/account/quotation-receipt/[quoteId]/route.ts");
  const {customerCommercialReceipts}=await import("../lib/creative-stripe-live-receipts.ts");
  const receiptReq=mode=>receipt(new Request("http://localhost/api/receipt?mode="+mode),{params:Promise.resolve({quoteId:id})});
  assert.equal((await worker(new Request("http://localhost/api/cron/test"))).status,401);
  assert.equal((await mail(new Request("http://localhost/api/cron/test"))).status,401);
  assert.equal((await receiptReq("deposit")).status,404);
  cookie("zc_staff_session",managerToken);assert.equal((await approveLiveQuote(id,1,1000,true)).ok,false);
  cookie("zc_staff_session",staffToken);assert.equal((await approveLiveQuote(id,1,1000,true)).ok,false,"legacy quotation cannot activate genuine checkout");
  const {commercialQuoteDraft:paymentDraft}=await import("../lib/commercial-quotation-plan.ts");
  const {prepareAgreementDraft:paymentAgreement}=await import("../lib/commercial-agreement-plan.ts");
  const {policyApproval:paymentPolicy}=await import("../lib/commercial-policy-registry-plan.ts");
  const {planAgreementPublication:paymentPublication,planAgreementDecision:paymentDecision}=await import("../lib/commercial-contract-plan.ts");
  const {contractBillingBinding:paymentBinding}=await import("../lib/commercial-finance-binding-plan.ts");
  const payTerms="Fixture-only terms: customer statutory rights remain unaffected. Exact wording £10.00.",payAt=new Date();
  const payDraft={_id:id,reference:quoteRef,customerId:owner,sourceKey,status:"draft",revision:1,totalPence:1000,title:"Fixture",scope:"One personalised mug",expiresAt,createdAt:now,updatedAt:now,commercialDraft:paymentDraft({customerType:"consumer",supplyType:"personalised-goods",subtotal:"9",delivery:"1",deposit:"4",deliveryTerms:"Agreed courier delivery",paymentTerms:"Deposit before production, balance before dispatch",cancellationTerms:"Statutory rights preserved"},1000)};
  const payAgreement=paymentAgreement(payDraft,"draft-2026-12-13-v1",payTerms,"owner",payAt.toISOString());assert.ok(payAgreement);
  const payPolicy=paymentPolicy("draft-2026-12-13-v1",payTerms,"owner",payAt,true);assert.ok(payPolicy);await db.collection("creative_commercial_policy_versions").insertOne(payPolicy);
  const frozenPay={...payDraft,revision:2,commercialAgreement:payAgreement},pubPay=paymentPublication(frozenPay,payPolicy,"owner",payAt,true,payPolicy._id);assert.ok(pubPay);
  const offerPay={...frozenPay,status:"awaiting",revision:3,commercialPublication:pubPay},decisionPay=paymentDecision(offerPay,payPolicy,{customerId:owner,revision:3,digest:payAgreement.digest,decision:"accepted",customerTypeConfirmed:true,paymentObligationConfirmed:true},payAt);assert.ok(decisionPay);
  const acceptedPay={...offerPay,status:"accepted",revision:4,commercialDecision:decisionPay,respondedAt:payAt};
  await db.collection("customer_quotations").replaceOne({_id:id},acceptedPay);
  const billing=paymentBinding(acceptedPay,await db.collection("creative_jobs").findOne({_id:id}),payPolicy);assert.ok(billing);
  await fc.updateOne({_id:id},{$set:{contractBilling:billing}});
  assert.equal((await approveLiveQuote(id,1,1000,true)).ok,false,"confirmation required");
  await db.collection("customer_quotations").updateOne({_id:id},{$set:{commercialConfirmation:{state:"accepted",agreementDigest:payAgreement.digest,createdAt:payAt,completedAt:payAt,providerId:"mock-prior-confirmation"}}});
  await fc.updateOne({_id:id},{$set:{depositPence:401}});assert.equal((await approveLiveQuote(id,1,1000,true)).ok,false,"contract deposit must match");
  await fc.updateOne({_id:id},{$set:{depositPence:400}});
  await db.collection("creative_jobs").updateOne({_id:id},{$set:{status:"on-hold"}});
  assert.equal((await approveLiveQuote(id,1,1000,true)).ok,false,"held job cannot be approved");
  await db.collection("creative_jobs").updateOne({_id:id},{$set:{status:"ready"}});
  assert.equal((await approveLiveQuote(id,1,1000,true)).ok,true);
  const approved=(await fc.findOne({_id:id})).stripeLiveLock;assert.equal(approved.agreementDigest,payAgreement.digest);assert.equal(approved.approvedDepositPence,400);
  cookie("zc_customer_session",otherToken);assert.equal(await commercialCustomerOption(id),null);
  assert.equal((await reserveLiveQuoteCheckout(id,2,4,"deposit",400,true)).ok,false);
  cookie("zc_customer_session",customerToken);
  assert.equal((await reserveLiveQuoteCheckout(id,2,4,"deposit",401,true)).ok,false);
  await db.collection("creative_jobs").updateOne({_id:id},{$set:{status:"on-hold"}});
  assert.equal((await commercialCustomerOption(id))?.state,"review");
  assert.equal((await reserveLiveQuoteCheckout(id,2,4,"deposit",400,true)).ok,false,"held job cannot reserve checkout");
  await db.collection("creative_jobs").updateOne({_id:id},{$set:{status:"ready"}});
  async function pay(expected,mode){
   const option=await commercialCustomerOption(id);assert.equal(option?.state,"ready");assert.equal(option.amountPence,expected);assert.equal(option.purpose,mode);
   const reserved=await reserveLiveQuoteCheckout(id,option.revision,option.quoteRevision,mode,expected,true);assert.equal(reserved.ok,true,reserved.message);
   cookie("zc_customer_session",otherToken);assert.equal((await createReservedLiveSession(id,reserved.reservation.id)).ok,false);
   cookie("zc_customer_session",customerToken);
   if(mode==="deposit"){
    await db.collection("creative_jobs").updateOne({_id:id},{$set:{status:"on-hold"}});
    assert.equal((await createReservedLiveSession(id,reserved.reservation.id)).ok,false,"held job cannot create checkout");
    await db.collection("creative_jobs").updateOne({_id:id},{$set:{status:"ready"}});
   }
   const checkout=await createReservedLiveSession(id,reserved.reservation.id);assert.equal(checkout.ok,true,checkout.message);
   const repeated=await createReservedLiveSession(id,reserved.reservation.id);assert.equal(repeated.ok,true,repeated.message);assert.equal(repeated.url,checkout.url);
   const f=await fc.findOne({_id:id}),s=sessions.get(f.stripeLiveReservation.sessionId);s.status="complete";s.payment_status="paid";
   const e=event("checkout.session.completed",s);
   assert.equal((await POST(signed(e,"whsec_wrong"))).status,400);
   assert.equal((await POST(signed({...e,livemode:false}))).status,400);
   assert.equal((await (await POST(signed(e))).json()).status,"queued");
   assert.equal((await (await POST(signed(e))).json()).status,"duplicate");
   await Promise.all([worker(auth()),worker(auth())]);
   const row=await db.collection("creative_stripe_live_event_queue").findOne({_id:account+":"+e.id});assert.equal(row.state,"complete",row.outcome);
   const posted=await fc.findOne({_id:id});assert.equal(posted.stripeLiveReservation,undefined);
   assert.equal(posted.entries.filter(v=>v.kind==="payment"&&v.stripeLive.intentId===s.payment_intent).length,1);
   assert.equal((await (await POST(signed(e))).json()).status,"duplicate");
   await worker(auth());assert.equal((await fc.findOne({_id:id})).revision,posted.revision);
   return s;
  }
  const deposit=await pay(400,"deposit");
  assert.equal((await receiptReq("deposit")).status,200);const pdf=await receiptReq("deposit");assert.match(pdf.headers.get("cache-control"),/private, no-store/);assert.match(await pdf.text(),/^%PDF-1\.4/);
  cookie("zc_customer_session",otherToken);assert.equal((await receiptReq("deposit")).status,404);cookie("zc_customer_session",customerToken);
  const afterDeposit=await fc.findOne({_id:id}),next={purpose:"balance",amountPence:600,reason:"Fixture balance now due under accepted terms"};
  assert.equal((await commercialCustomerOption(id)).state,"review","deposit settlement must not automatically release balance");
  assert.equal((await reserveLiveQuoteCheckout(id,afterDeposit.revision,4,"balance",600,true)).ok,false);
  cookie("zc_staff_session",managerToken);assert.equal((await approveLiveQuote(id,afterDeposit.revision,1000,true,next)).ok,false);
  cookie("zc_staff_session",staffToken);assert.equal((await approveLiveQuote(id,afterDeposit.revision,1000,true,{...next,amountPence:601})).ok,false);
  assert.equal((await approveLiveQuote(id,afterDeposit.revision,1000,true,next)).ok,true);
  assert.equal((await approveLiveQuote(id,afterDeposit.revision,1000,true,next)).ok,false,"stale revision rejected");
  await pay(600,"balance");assert.equal((await commercialCustomerOption(id)).state,"complete");
  await Promise.all([mail(auth()),mail(auth())]);await mail(auth());
  assert.equal(mails.size,2);assert.equal((await fc.findOne({_id:id})).stripeLiveMail.filter(n=>n.state==="accepted").length,2);
  const f=await fc.findOne({_id:id});assert.equal(f.entries.length,2);assert.equal(f.entries.reduce((n,v)=>n+v.amountPence,0),1000);
  assert.equal(await closeCommercialJob(id,f.revision,"complete",true,"Fixture completion reviewed"),true);
  assert.equal((await db.collection("creative_jobs").findOne({_id:id})).status,"completed");
  // Issue the original invoice from the existing completed and reconciled card job.
  const cardInvoice=await import("../lib/commercial-invoice.ts");
  const {GET:cardInvoiceDownload}=await import("../app/api/account/commercial-invoice/[quoteId]/route.ts");
  const supplyDay=new Date().toISOString().slice(0,10);
  cookie("zc_staff_session",staffToken);
  assert.equal(await cardInvoice.createCommercialInvoiceDraft(id,4,"Fixture card customer","1 Fixture Road, Cardiff",supplyDay,true),true);
  const cardDraft=(await db.collection("customer_quotations").findOne({_id:id})).commercialInvoiceDraft;
  process.env.CREATIVE_COMMERCIAL_INVOICE_ISSUANCE_ENABLED="true";
  assert.equal(await cardInvoice.issueCommercialInvoice(id,4,cardDraft.digest,true),false,"separate workflow verification required");
  process.env.CREATIVE_COMMERCIAL_INVOICE_WORKFLOW_VERIFIED="true";
  cookie("zc_staff_session",managerToken);assert.equal(await cardInvoice.issueCommercialInvoice(id,4,cardDraft.digest,true),false);
  cookie("zc_staff_session",staffToken);
  const reviewQueue=db.collection("creative_stripe_live_event_queue");
  await reviewQueue.insertOne({_id:"invoice-block-"+id,accountId:account,state:"review"});
  assert.equal(await cardInvoice.issueCommercialInvoice(id,4,cardDraft.digest,true),false,"unresolved card event blocks issuance");
  await reviewQueue.deleteOne({_id:"invoice-block-"+id});
  assert.equal(await cardInvoice.issueCommercialInvoice(id,4,cardDraft.digest,true),true);
  assert.equal(await cardInvoice.issueCommercialInvoice(id,4,cardDraft.digest,true),false,"duplicate issue rejected");
  const cardIssued=(await db.collection("customer_quotations").findOne({_id:id})).commercialIssuedInvoice;
  const cardRequest=()=>cardInvoiceDownload(new Request("http://localhost/fixture"),{params:Promise.resolve({quoteId:id})});
  const cardDocument=await cardRequest();assert.equal(cardDocument.status,200);assert.match(await cardDocument.text(),/Invoice total: £10.00/);
  cookie("zc_customer_session",otherToken);assert.equal((await cardRequest()).status,404);cookie("zc_customer_session",customerToken);
  delete process.env.CREATIVE_COMMERCIAL_INVOICE_WORKFLOW_VERIFIED;
  const ch=charges.get(intents.get(deposit.payment_intent).latest_charge);ch.amount_refunded=100;
  refunds.set(ch.id,[{object:"refund",id:"re_fixture",charge:ch.id,payment_intent:ch.payment_intent,currency:"gbp",amount:100,status:"succeeded",created:timestamp}]);
  const re=event("charge.refunded",ch);assert.equal((await (await POST(signed(re))).json()).status,"queued");await worker(auth());
  const final=await fc.findOne({_id:id});assert.equal(final.entries.filter(v=>v.kind==="refund").length,1);assert.equal(final.stripeLiveLock.accountId,account);
  const rows=await customerCommercialReceipts(id);assert.equal(rows.find(r=>r.purpose==="deposit").netPence,300);assert.equal(rows.find(r=>r.purpose==="balance").netPence,600);
  await mail(auth());assert.equal(mails.size,3);assert.ok([...mails.values()].some(m=>m.body.text.includes("Individual refund: £1.00")));
  assert.deepEqual((await db.collection("customer_quotations").findOne({_id:id})).commercialIssuedInvoice,cardIssued,"original invoice unchanged by later refund");
  // New structured agreement: use actual owner/customer sessions, immutable planners
  // and real Mongo persistence; exercise publication/decision with the existing worker enabled in this isolated fixture only.
  const {commercialQuoteDraft}=await import("../lib/commercial-quotation-plan.ts");
  const {prepareAgreementDraft}=await import("../lib/commercial-agreement-plan.ts");
  const {planAgreementPublication,planAgreementDecision,acceptedAgreementText}=await import("../lib/commercial-contract-plan.ts");
  const {approveFrozenPolicy,policyForAgreement}=await import("../lib/commercial-policy-registry.ts");
  const {publishCommercialAgreement,decideCommercialAgreement}=await import("../lib/commercial-contract.ts");
  const {createCommercialInvoiceDraft,issueCommercialInvoice}=await import("../lib/commercial-invoice.ts");
  const {planInvoiceIssue}=await import("../lib/commercial-invoice-issue-plan.ts");
  const {invoiceLedgerReview}=await import("../lib/commercial-invoice-finance-plan.ts");
  const {GET:agreementDownload}=await import("../app/api/account/commercial-agreement/[quoteId]/route.ts");
  const {GET:invoicePreview}=await import("../app/api/admin/commercial-invoice-draft/[quoteId]/route.ts");
  const {GET:invoiceDownload}=await import("../app/api/account/commercial-invoice/[quoteId]/route.ts");
  const {GET:confirmation}=await import("../app/api/cron/commercial-confirmation/route.ts");
  const cid=randomUUID(),cr="ZC-Q-"+cid.toUpperCase(),qc=db.collection("customer_quotations"),jc=db.collection("creative_jobs"),ct=new Date(),terms="Fixture-only terms: customer statutory rights remain unaffected. Exact wording £10.00.";
  const structured=commercialQuoteDraft({customerType:"consumer",supplyType:"personalised-goods",subtotal:"9",delivery:"1",deposit:"4",deliveryTerms:"Agreed courier delivery",paymentTerms:"Deposit before production, balance before dispatch",cancellationTerms:"Statutory rights preserved"},1000);
  const draft={_id:cid,reference:cr,customerId:owner,sourceKey:"idea:"+randomUUID(),status:"draft",revision:1,totalPence:1000,title:"Fixture branded mug",scope:"One personalised mug",expiresAt:new Date(Date.now()+3600000),createdAt:ct,updatedAt:ct,commercialDraft:structured};
  const agreement=prepareAgreementDraft(draft,"draft-2026-12-13-v1",terms,"owner",ct.toISOString());assert.ok(agreement);
  const frozen={...draft,revision:2,commercialAgreement:agreement};await qc.insertOne(frozen);
  process.env.CREATIVE_COMMERCIAL_POLICY_APPROVAL_ENABLED="true";
  cookie("zc_staff_session",managerToken);assert.equal(await approveFrozenPolicy(cid,2,agreement.digest,true),false);
  cookie("zc_staff_session",staffToken);assert.equal(await approveFrozenPolicy(cid,2,agreement.digest,false),false);
  assert.equal(await approveFrozenPolicy(cid,2,agreement.digest,true),true);
  assert.equal(await approveFrozenPolicy(cid,2,agreement.digest,true),true);
  assert.equal(await db.collection("creative_commercial_policy_versions").countDocuments({}),1);
  const policy=await policyForAgreement(agreement);assert.ok(policy);
  // Link the real source record to the verified fixture customer.
  const sourceId=draft.sourceKey.split(":")[1];
  await db.collection("idea_requests").insertOne({_id:sourceId,reference:"ZC-I-FIXTURE",customerId:owner,createdAt:ct,status:"new",customer:{name:"Fixture",email:owner,phone:"07700900000"},title:"Fixture branded mug",description:"Fixture only",source:"business:consultation"});
  process.env.CREATIVE_COMMERCIAL_CONTRACT_PUBLICATION_ENABLED="true";
  assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,true),false,"confirmation configuration required");
  assert.equal((await confirmation(new Request("http://localhost/cron"))).status,404);
  Object.assign(process.env,{CREATIVE_COMMERCIAL_CONFIRMATION_ENABLED:"true",CREATIVE_COMMERCIAL_CONFIRMATION_SCHEDULER_ENABLED:"true",CREATIVE_COMMERCIAL_CONFIRMATION_CRON_SECRET:"isolated-confirmation-scheduler-only-credential"});
  process.env.CREATIVE_COMMERCIAL_CONTRACT_PUBLICATION_ENABLED="false";
  assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,true),false,"explicit publication flag required");
  process.env.CREATIVE_COMMERCIAL_CONTRACT_PUBLICATION_ENABLED="true";
  const savedVersion=process.env.CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION;
  process.env.CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION="2026-12-14-v1";
  assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,true),false,"approved version must match");
  process.env.CREATIVE_COMMERCIAL_APPROVED_POLICY_VERSION=savedVersion;
  cookie("zc_staff_session",managerToken);assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,true),false);
  cookie("zc_staff_session",staffToken);
  assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,false),false);
  assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,true),true);
  assert.equal(await publishCommercialAgreement(cid,2,agreement.digest,true),false,"stale publication rejected");
  const offer=await qc.findOne({_id:cid});assert.equal(offer.status,"awaiting");assert.equal(offer.revision,3);
  cookie("zc_customer_session",otherToken);assert.equal(await decideCommercialAgreement(cid,3,agreement.digest,"accepted",true,true,""),false);
  cookie("zc_customer_session",customerToken);
  assert.equal(await decideCommercialAgreement(cid,3,agreement.digest,"accepted",true,false,""),false);
  process.env.CREATIVE_COMMERCIAL_CONFIRMATION_SCHEDULER_ENABLED="false";
  assert.equal(await decideCommercialAgreement(cid,3,agreement.digest,"accepted",true,true,""),false,"sender must remain configured");
  process.env.CREATIVE_COMMERCIAL_CONFIRMATION_SCHEDULER_ENABLED="true";
  assert.equal(await decideCommercialAgreement(cid,3,agreement.digest,"accepted",true,true,""),true);
  assert.equal(await decideCommercialAgreement(cid,3,agreement.digest,"accepted",true,true,""),false,"stale decision rejected");
  const accepted=await qc.findOne({_id:cid});assert.equal(accepted.status,"accepted");assert.equal(accepted.revision,4);assert.equal(accepted.commercialConfirmation.state,"queued");assert.equal(accepted.commercialConfirmation.agreementDigest,agreement.digest);
  const request=handler=>handler(new Request("http://localhost/fixture"),{params:Promise.resolve({quoteId:cid})});
  cookie("zc_customer_session",otherToken);assert.equal((await request(agreementDownload)).status,404);
  cookie("zc_customer_session",customerToken);const contract=await request(agreementDownload);assert.equal(contract.status,200);assert.match(contract.headers.get("cache-control"),/private, no-store/);const doc=await contract.text();assert.equal(doc,acceptedAgreementText(accepted,policy));assert.ok(doc.includes(terms));
  const confirmationAuth=()=>new Request("http://localhost/cron",{headers:{authorization:"Bearer "+process.env.CREATIVE_COMMERCIAL_CONFIRMATION_CRON_SECRET}});
  assert.equal((await confirmation(new Request("http://localhost/cron"))).status,401);
  await Promise.all([confirmation(confirmationAuth()),confirmation(confirmationAuth())]);await confirmation(confirmationAuth());
  assert.equal(mails.size,4);const mailed=[...mails.values()].find(m=>m.body.subject.includes(cr));assert.ok(mailed?.body.text.endsWith(doc));
  const confirmed=await qc.findOne({_id:cid});assert.equal(confirmed.commercialConfirmation.state,"accepted");
  // Exercise actual manual-ledger invoice issuance, not a seeded issued record.
  const today=new Date().toISOString().slice(0,10);
  await jc.insertOne({_id:cid,customerId:owner,sourceKey:accepted.sourceKey,quoteReference:cr,totalPence:1000,status:"completed",revision:1});
  const manualBinding=paymentBinding(accepted,await jc.findOne({_id:cid}),policy);assert.ok(manualBinding);
  await fc.insertOne({_id:cid,quoteReference:cr,totalPence:1000,depositPence:400,entries:[],revision:1,contractBilling:manualBinding});
  cookie("zc_staff_session",managerToken);assert.equal(await createCommercialInvoiceDraft(cid,4,"Fixture customer","1 Fixture Road, Cardiff",today,true),false);
  cookie("zc_staff_session",staffToken);assert.equal(await createCommercialInvoiceDraft(cid,4,"Fixture customer","1 Fixture Road, Cardiff",today,true),true);
  assert.equal(await createCommercialInvoiceDraft(cid,4,"Fixture customer","1 Fixture Road, Cardiff",today,true),false);
  const invoiced=await qc.findOne({_id:cid}),i=invoiced.commercialInvoiceDraft;
  const preview=await request(invoicePreview);assert.equal(preview.status,200);assert.match(await preview.text(),/NOT ISSUED/);
  cookie("zc_staff_session",managerToken);assert.equal((await request(invoicePreview)).status,404);
  cookie("zc_staff_session",staffToken);assert.equal((await request(invoiceDownload)).status,404);
  process.env.CREATIVE_COMMERCIAL_INVOICE_ISSUANCE_ENABLED="true";assert.equal(await issueCommercialInvoice(cid,4,i.digest,true),false,"workflow verification hold remains");
  process.env.CREATIVE_COMMERCIAL_INVOICE_WORKFLOW_VERIFIED="true";
  await jc.updateOne({_id:cid},{$set:{status:"ready"}});
  assert.equal(await issueCommercialInvoice(cid,4,i.digest,true),false,"completed supply required");
  await jc.updateOne({_id:cid},{$set:{status:"completed"}});
  const issuedAttempts=await Promise.all([issueCommercialInvoice(cid,4,i.digest,true),issueCommercialInvoice(cid,4,i.digest,true)]);
  assert.equal(issuedAttempts.filter(Boolean).length,1,"only one immutable invoice issued");
  assert.ok((await qc.findOne({_id:cid})).commercialIssuedInvoice);
  delete process.env.CREATIVE_COMMERCIAL_INVOICE_WORKFLOW_VERIFIED;
  delete process.env.CREATIVE_COMMERCIAL_INVOICE_ISSUANCE_ENABLED;
  const issuedResponse=await request(invoiceDownload);assert.equal(issuedResponse.status,200);assert.match(await issuedResponse.text(),/Invoice total: £10.00/);
  cookie("zc_customer_session",otherToken);assert.equal((await request(invoiceDownload)).status,404);
  cookie("zc_customer_session","");assert.equal((await request(agreementDownload)).status,404);assert.equal((await request(invoiceDownload)).status,404);
  // Actual existing catalogue server actions with authenticated staff and an isolated database.
  const {saveOffer,setOfferAvailability}=await import("../app/admin/catalogue-actions.ts");
  const slug="catalogue-fixture-"+id,offerCol=db.collection("shop_offers");
  const form=(v)=>{const f=new FormData();for(const [k,value] of Object.entries(v))f.set(k,String(value));return f;};
  const redirectTo=async(fn,f,pattern)=>assert.rejects(()=>fn(f),e=>e.digest==="NEXT_REDIRECT"&&pattern.test(e.path));
  const values={mode:"new",slug,category:"ceramic-mugs",name:"Fixture mug",description:"Fixture only",kind:"product",pricing:"fixed",price:"12.00",availability:"draft"};
  cookie("zc_staff_session","");
  await redirectTo(saveOffer,form(values),/error=forbidden/);assert.equal(await offerCol.countDocuments({_id:slug}),0);
  cookie("zc_staff_session",staffToken);
  await redirectTo(saveOffer,form(values),/notice=saved/);assert.equal((await offerCol.findOne({_id:slug})).published,false);
  await redirectTo(saveOffer,form({...values,name:"Duplicate fixture"}),/error=catalogue/);assert.equal((await offerCol.findOne({_id:slug})).name,"Fixture mug");
  const status=availability=>form({id:slug,availability});
  cookie("zc_staff_session","");
  await redirectTo(setOfferAvailability,status("available"),/error=forbidden/);assert.equal((await offerCol.findOne({_id:slug})).published,false);
  cookie("zc_staff_session",staffToken);
  for(const state of ["available","unavailable","archived","available"]){await redirectTo(setOfferAvailability,status(state),/notice=saved/);const row=await offerCol.findOne({_id:slug});assert.equal(row.availability,state);assert.equal(row.published,state==="available");assert.equal(row.pricePence,1200);}
  await redirectTo(setOfferAvailability,status("delete"),/error=catalogue/);assert.equal((await offerCol.findOne({_id:slug})).published,true);
  // Verify the remaining existing business catalogue actions, not a second CRUD implementation.
  const {saveServiceSettings,setServiceAvailability,saveBusinessOffering,setOfferingAvailability}=await import("../app/admin/business-catalogue-actions.ts");
  const {readServices,getServices}=await import("../lib/business-services.ts");
  const {readOfferings,getOfferings}=await import("../lib/business-offerings.ts");
  const sc=db.collection("website_business_services"),bc=db.collection("website_business_offerings");
  const sid="service-fixture-"+id,bid="offering-fixture-"+id,group="design-group-"+id,child="design-child-"+id;
  const common={name:"Fixture business service",description:"Fixture only",includes:"Fixture deliverable",alt:"Fixture artwork",seoTitle:"Fixture service",seoDescription:"Fixture only",order:"100",availability:"draft"};
  const serviceInput={...common,mode:"service",create:"yes",id:sid,detail:"Fixture detail",keywords:"fixture"};
  const offeringInput={...common,create:"yes",id:bid,kind:"complete",guidePrice:"From £120"};
  const stateForm=(id,availability)=>form({id,availability});
  cookie("zc_staff_session","");
  await redirectTo(saveServiceSettings,form(serviceInput),/error=forbidden/);
  await redirectTo(saveBusinessOffering,form(offeringInput),/error=forbidden/);
  assert.equal(await sc.countDocuments({_id:sid}),0);assert.equal(await bc.countDocuments({_id:bid}),0);
  cookie("zc_staff_session",managerToken);
  await redirectTo(saveServiceSettings,form({...serviceInput,id:"enquire"}),/error=services/);
  await redirectTo(saveServiceSettings,form(serviceInput),/notice=services-saved/);
  await redirectTo(saveServiceSettings,form({...serviceInput,name:"Duplicate"}),/error=services/);
  assert.equal((await readServices()).find(s=>s.id===sid).name,common.name);
  assert.equal((await sc.findOne({_id:sid})).published,false);
  await redirectTo(saveBusinessOffering,form(offeringInput),/notice=services-saved/);
  await redirectTo(saveBusinessOffering,form({...offeringInput,name:"Duplicate"}),/error=services/);
  assert.equal((await readOfferings()).find(o=>o._id===bid).guidePrice,"From £120");
  assert.equal((await bc.findOne({_id:bid})).published,false);
  cookie("zc_staff_session","");
  await redirectTo(setServiceAvailability,stateForm(sid,"available"),/error=forbidden/);
  await redirectTo(setOfferingAvailability,stateForm(bid,"available"),/error=forbidden/);
  assert.equal((await sc.findOne({_id:sid})).published,false);assert.equal((await bc.findOne({_id:bid})).published,false);
  cookie("zc_staff_session",staffToken);
  for(const state of ["available","unavailable","archived","available"]){
   await redirectTo(setServiceAvailability,stateForm(sid,state),/notice=services-saved/);
   await redirectTo(setOfferingAvailability,stateForm(bid,state),/notice=services-saved/);
   const sr=await sc.findOne({_id:sid}),br=await bc.findOne({_id:bid});
   assert.equal(sr.availability,state);assert.equal(br.availability,state);
   assert.equal(sr.published,state==="available");assert.equal(br.published,state==="available");
   assert.equal((await getServices()).some(s=>s.id===sid&&s.published),state==="available");
   assert.equal((await getOfferings()).some(o=>o._id===bid),state==="available");
   assert.equal(br.guidePrice,"From £120");
  }
  await redirectTo(saveServiceSettings,form({...serviceInput,create:"",name:"Updated fixture service",availability:"available"}),/notice=services-saved/);
  await redirectTo(saveBusinessOffering,form({...offeringInput,create:"",name:"Updated fixture offering",availability:"available"}),/notice=services-saved/);
  assert.equal((await sc.findOne({_id:sid})).name,"Updated fixture service");assert.equal((await bc.findOne({_id:bid})).name,"Updated fixture offering");
  await redirectTo(setServiceAvailability,stateForm(sid,"delete"),/error=services/);
  await redirectTo(setOfferingAvailability,stateForm(bid,"delete"),/error=services/);
  await redirectTo(saveBusinessOffering,form({...offeringInput,id:child,kind:"design-item",availability:"available"}),/error=services/);
  await redirectTo(saveBusinessOffering,form({...offeringInput,id:group,kind:"design",availability:"available"}),/notice=services-saved/);
  await redirectTo(saveBusinessOffering,form({...offeringInput,id:child,kind:"design-item",designGroupId:group,availability:"available"}),/notice=services-saved/);
  assert.equal((await getOfferings()).some(o=>o._id===child),true);
  await redirectTo(setOfferingAvailability,stateForm(group,"archived"),/notice=services-saved/);
  assert.equal((await getOfferings()).some(o=>o._id===child),false);
  await redirectTo(setOfferingAvailability,stateForm(group,"available"),/notice=services-saved/);
  assert.equal((await getOfferings()).some(o=>o._id===child),true);
  // A seeded service must retain its original content when first archived and restored.
  const oldService=(await readServices()).find(s=>s.id==="website-development");
  await redirectTo(setServiceAvailability,stateForm(oldService.id,"archived"),/notice=services-saved/);
  assert.equal((await readServices()).find(s=>s.id===oldService.id).name,oldService.name);
  await redirectTo(setServiceAvailability,stateForm(oldService.id,"available"),/notice=services-saved/);
  assert.equal((await readServices()).find(s=>s.id===oldService.id).published,true);
  assert.deepEqual(unexpected,[]);
 }finally{
  // CI removes the disposable container. Do not drop any database by name here.
  const appClient=globalThis.ziprusCreativeMongo;if(appClient)await (await appClient).close();await client.close();globalThis.fetch=originalFetch;hook.deregister();
 }
});
