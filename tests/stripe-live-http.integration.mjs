import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID,randomBytes,createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import {MongoClient} from "mongodb";

if(process.env.ZC_ISOLATED_PAYMENT_TEST!=="1"||process.env.MONGODB_URI||process.env.CREATIVE_STRIPE_LIVE_SECRET_KEY||process.env.CUSTOMER_RESEND_API_KEY)throw Error("Disposable CI environment required");
const uri="mongodb://127.0.0.1:27017/?replicaSet=rs0&serverSelectionTimeoutMS=10000";
test("actual Next HTTP receipt security and catalogue availability",{timeout:240000},async()=>{
 const client=new MongoClient(uri);await client.connect();
 const db=client.db("ziprus_creative"),id=randomUUID(),ref="ZC-Q-"+id.toUpperCase(),customerId="http-"+id+"@example.test",other="other-"+id+"@example.test",now=new Date(),sourceKey="idea:"+randomUUID(),accountId="acct_fixture",intentId="pi_http"+id.replaceAll("-",""),sessionId="cs_live_http"+id.replaceAll("-",""),reservationId=randomUUID(),chargeId="ch_http"+id.replaceAll("-","");
 const digest=s=>createHash("sha256").update(s).digest("hex");
 const tokens=Object.fromEntries(["owner","other","expired","stale","unverified"].map(k=>[k,randomBytes(32).toString("base64url")]));
 const unverified="unverified-"+id+"@example.test";
 let server,logs="";
 try{
  await db.collection("customer_accounts").insertMany([customerId,other,unverified].map(email=>({_id:email,email,verified:email!==unverified,version:1,name:"HTTP fixture",createdAt:now})));
  await db.collection("customer_sessions").insertMany(Object.entries(tokens).map(([kind,token])=>({_id:digest(token),customerId:kind==="other"?other:kind==="unverified"?unverified:customerId,version:kind==="stale"?0:1,expiresAt:new Date(Date.now()+(kind==="expired"?-3600000:3600000))})));
  await db.collection("customer_quotations").insertOne({_id:id,customerId,reference:ref,sourceKey,status:"accepted",revision:1,totalPence:1000});
  await db.collection("creative_jobs").insertOne({_id:id,customerId,quoteReference:ref,sourceKey,status:"ready",totalPence:1000,stripeLiveLocked:true});
  await db.collection("creative_job_finances").insertOne({_id:id,quoteReference:ref,totalPence:1000,depositPence:400,revision:2,stripeLiveLock:{accountId,customerId,quoteRevision:1,approvedTotalPence:1000,approvedBy:"fixture",approvedAt:now},stripeLiveSettled:[{reservationId,sessionId,intentId,accountId,amountPence:400,purpose:"deposit",settledAt:now}],entries:[{id:"stripe-payment:"+intentId,kind:"payment",amountPence:400,date:now.toISOString().slice(0,10),stripeLive:{accountId,intentId,chargeId}}]});
  await db.collection("creative_stripe_live_bindings").insertOne({_id:intentId,sessionId,accountId,jobId:id,customerId,quoteRevision:1,amountPence:400,clientReference:reservationId});
  const env={PATH:process.env.PATH,HOME:process.env.HOME,CI:"true",NEXT_TELEMETRY_DISABLED:"1",MONGODB_URI:uri,MONGODB_DB:"ziprus_creative",VERCEL_ENV:"production",CREATIVE_STRIPE_LIVE_WEBHOOK_INTAKE_ENABLED:"false",CREATIVE_STRIPE_LIVE_POSTING_ENABLED:"false",CREATIVE_STRIPE_LIVE_CHECKOUT_ENABLED:"false",CREATIVE_STRIPE_LIVE_MAIL_ENABLED:"false"};
  server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","localhost","--port","3199"],{env,stdio:["ignore","pipe","pipe"]});
  for(const stream of [server.stdout,server.stderr])stream.on("data",v=>{logs=(logs+String(v)).slice(-12000);});
  const origin="http://localhost:3199",url=origin+"/api/account/quotation-receipt/"+id+"?mode=deposit";
  let ready=false;
  for(let i=0;i<90;i++){
   if(server.exitCode!==null)break;
   try{const r=await fetch(origin+"/api/cron/stripe-live-worker",{signal:AbortSignal.timeout(3000)});if(r.status===404){ready=true;break;}}catch{}
   await delay(1000);
  }
  assert.ok(ready,"Next server did not become ready");
  const request=async(token,target=url)=>fetch(target,{headers:token?{cookie:"zc_customer_session="+token}:{},redirect:"manual",signal:AbortSignal.timeout(20000)});
  const good=await request(tokens.owner);assert.equal(good.status,200);assert.match(good.headers.get("content-type"),/application\/pdf/);assert.equal(good.headers.get("cache-control"),"private, no-store");assert.match(good.headers.get("content-disposition"),/attachment/);assert.match(await good.text(),/^%PDF-1\.4/);
  for(const token of [undefined,tokens.other,tokens.expired,tokens.stale,tokens.unverified,"invalid"]){const denied=await request(token);assert.equal(denied.status,404);assert.equal(await denied.text(),"Receipt not available");assert.equal(denied.headers.get("cache-control"),"private, no-store");}
  assert.equal((await request(tokens.owner,url.replace("mode=deposit","mode=balance"))).status,404);
  assert.equal((await request(tokens.owner,url.replace(id,randomUUID()))).status,404);
  assert.equal((await request(tokens.owner,origin+"/api/cron/stripe-live-mail")).status,404);
  const webhook=await fetch(origin+"/api/webhooks/stripe-live",{method:"POST",body:"{}",signal:AbortSignal.timeout(20000)});assert.equal(webhook.status,404);
  assert.equal(await db.collection("creative_stripe_live_event_queue").countDocuments({eventId:"evt_http_fixture"}),0);
  // Same isolated Next server and disposable MongoDB; no live catalogue, credentials or mail.
  const product="fixture-product-"+id,pack="fixture-package-"+id,service="fixture-service-"+id,offering="fixture-offering-"+id,cat="fixture-category-"+id;
  const categories=db.collection("shop_categories"),offers=db.collection("shop_offers"),services=db.collection("website_business_services"),business=db.collection("website_business_offerings");
  const category={_id:cat,name:"Fixture category",summary:"Fixture only",examples:[],imageUrl:"",imageAlt:"",seoTitle:"Fixture category",seoDescription:"Fixture only",sort:999,published:true};
  await categories.insertOne(category);
  const offer=(key,kind)=>({_id:key,category:cat,name:"Fixture "+kind,description:"Fixture only",kind,pricing:"fixed",pricePence:1200,imageUrl:"",imageAlt:"",published:true,availability:"available",minQuantity:1,quantityStep:1,updatedAt:now});
  await offers.insertMany([offer(product,"product"),offer(pack,"package")]);
  const serviceRow={_id:service,name:"Fixture service",description:"Fixture only",detail:"Fixture only",includes:"Fixture deliverable",keywords:"fixture",alt:"Fixture",seoTitle:"Fixture service",seoDescription:"Fixture only",published:true,availability:"available",order:999,updatedAt:now,updatedBy:"fixture"};
  await services.insertOne(serviceRow);
  await business.insertOne({_id:offering,kind:"complete",name:"Fixture offering",description:"Fixture only",includes:"Fixture deliverable",guidePrice:"",alt:"Fixture",slot:null,published:true,availability:"available",order:999,seoTitle:"Fixture offering",seoDescription:"Fixture only"});
  const basket=async()=>{const r=await request(undefined,origin+"/api/shop/basket?id="+product+"&id="+pack);assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");return (await r.json()).items.map(o=>o.id).sort();};
  const post=async(path,body,requestOrigin=origin)=>fetch(origin+path,{method:"POST",headers:{"content-type":"application/json",origin:requestOrigin,"x-vercel-forwarded-for":"127.0.0.1"},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
  const customer={name:"Fixture Customer",email:"catalogue-"+id+"@example.test",phone:"07700900000"};
  const order=(key,requestId=randomUUID())=>({...customer,requestId,items:[{id:key,quantity:1,design:"ready",printType:"",colour:""}]});
  const idea=(source)=>({...customer,requestId:randomUUID(),title:"Fixture enquiry",description:"Fixture requirement only",source});
  assert.deepEqual(await basket(),[product,pack].sort());
  // The Next dev URL and browser Origin must use the same hostname. A foreign origin still fails closed.
  assert.equal((await post("/api/shop/orders",order(product),"https://foreign.example.test")).status,403);
  assert.equal((await post("/api/shop/ideas",idea("business:"+service),"https://foreign.example.test")).status,403);
  const old=order(product);const accepted=await post("/api/shop/orders",old);assert.equal(accepted.status,201,await accepted.clone().text());const oldReference=(await accepted.json()).reference;
  await offers.updateOne({_id:product},{$set:{published:false,availability:"unavailable"}});
  assert.deepEqual(await basket(),[pack]);
  const denied=await post("/api/shop/orders",order(product));assert.equal(denied.status,409);
  assert.match((await denied.json()).error,/no longer available/i);
  const replay=await post("/api/shop/orders",old);assert.equal(replay.status,200);assert.equal((await replay.json()).reference,oldReference);
  const saved=await db.collection("order_requests").findOne({_id:old.requestId});assert.equal(saved.items[0].pricePence,1200);assert.equal(saved.items[0].id,product);
  await offers.updateOne({_id:pack},{$set:{published:false,availability:"archived"}});
  assert.deepEqual(await basket(),[]);
  await offers.updateMany({_id:{$in:[product,pack]}},{$set:{published:true,availability:"available"}});
  assert.deepEqual(await basket(),[product,pack].sort());
  await categories.updateOne({_id:cat},{$set:{published:false}});assert.deepEqual(await basket(),[]);
  await categories.updateOne({_id:cat},{$set:{published:true}});assert.deepEqual(await basket(),[product,pack].sort());
  const validService=await post("/api/shop/ideas",idea("business:"+service));assert.equal(validService.status,201,await validService.clone().text());
  await services.updateOne({_id:service},{$set:{published:false,availability:"archived"}});
  const blockedService=await post("/api/shop/ideas",idea("business:"+service));assert.equal(blockedService.status,400);assert.match((await blockedService.json()).error,/no longer available/i);
  const validOffering=await post("/api/shop/ideas",idea("business-offering:"+offering));assert.equal(validOffering.status,201,await validOffering.clone().text());
  await business.updateOne({_id:offering},{$set:{published:false,availability:"unavailable"}});
  const blockedOffering=await post("/api/shop/ideas",idea("business-offering:"+offering));assert.equal(blockedOffering.status,400);assert.match((await blockedOffering.json()).error,/no longer available/i);
  await services.updateOne({_id:service},{$set:{published:true,availability:"available"}});
  await business.updateOne({_id:offering},{$set:{published:true,availability:"available"}});
  assert.equal((await post("/api/shop/ideas",idea("business:"+service))).status,201);
  assert.equal((await post("/api/shop/ideas",idea("business-offering:"+offering))).status,201);
  assert.equal(await db.collection("order_requests").countDocuments({"customer.email":customer.email}),1);
  assert.equal(await db.collection("idea_requests").countDocuments({"customer.email":customer.email}),4);

 }catch(error){console.error(logs);throw error;}
 finally{
  if(server&&server.exitCode===null){server.kill("SIGTERM");await Promise.race([once(server,"exit"),delay(3000)]);if(server.exitCode===null)server.kill("SIGKILL");}
  await client.close();
 }
});
