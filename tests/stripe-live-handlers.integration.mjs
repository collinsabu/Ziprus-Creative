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
  if(path==="account"&&method==="GET")return json({object:"account",id:account});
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
  cookie("zc_staff_session",staffToken);assert.equal((await approveLiveQuote(id,1,1000,true)).ok,true);
  cookie("zc_customer_session",otherToken);assert.equal(await commercialCustomerOption(id),null);
  assert.equal((await reserveLiveQuoteCheckout(id,2,1,"deposit",400,true)).ok,false);
  cookie("zc_customer_session",customerToken);
  assert.equal((await reserveLiveQuoteCheckout(id,2,1,"deposit",401,true)).ok,false);
  async function pay(expected,mode){
   const option=await commercialCustomerOption(id);assert.equal(option?.state,"ready");assert.equal(option.amountPence,expected);assert.equal(option.purpose,mode);
   const reserved=await reserveLiveQuoteCheckout(id,option.revision,option.quoteRevision,mode,expected,true);assert.equal(reserved.ok,true,reserved.message);
   cookie("zc_customer_session",otherToken);assert.equal((await createReservedLiveSession(id,reserved.reservation.id)).ok,false);
   cookie("zc_customer_session",customerToken);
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
  await pay(600,"balance");assert.equal((await commercialCustomerOption(id)).state,"complete");
  await Promise.all([mail(auth()),mail(auth())]);await mail(auth());
  assert.equal(mails.size,2);assert.equal((await fc.findOne({_id:id})).stripeLiveMail.filter(n=>n.state==="accepted").length,2);
  const f=await fc.findOne({_id:id});assert.equal(f.entries.length,2);assert.equal(f.entries.reduce((n,v)=>n+v.amountPence,0),1000);
  assert.equal(await closeCommercialJob(id,f.revision,"complete",true,"Fixture completion reviewed"),true);
  assert.equal((await db.collection("creative_jobs").findOne({_id:id})).status,"completed");
  const ch=charges.get(intents.get(deposit.payment_intent).latest_charge);ch.amount_refunded=100;
  refunds.set(ch.id,[{object:"refund",id:"re_fixture",charge:ch.id,payment_intent:ch.payment_intent,currency:"gbp",amount:100,status:"succeeded",created:timestamp}]);
  const re=event("charge.refunded",ch);assert.equal((await (await POST(signed(re))).json()).status,"queued");await worker(auth());
  const final=await fc.findOne({_id:id});assert.equal(final.entries.filter(v=>v.kind==="refund").length,1);assert.equal(final.stripeLiveLock.accountId,account);
  const rows=await customerCommercialReceipts(id);assert.equal(rows.find(r=>r.purpose==="deposit").netPence,300);assert.equal(rows.find(r=>r.purpose==="balance").netPence,600);
  await mail(auth());assert.equal(mails.size,3);assert.ok([...mails.values()].some(m=>m.body.text.includes("Individual refund: £1.00")));
  assert.deepEqual(unexpected,[]);
 }finally{
  // CI removes the disposable container. Do not drop any database by name here.
  const appClient=globalThis.ziprusCreativeMongo;if(appClient)await (await appClient).close();await client.close();globalThis.fetch=originalFetch;hook.deregister();
 }
});
