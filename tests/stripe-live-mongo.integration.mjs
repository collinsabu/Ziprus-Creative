import test from "node:test";
import assert from "node:assert/strict";
import {MongoClient} from "mongodb";
import {randomUUID} from "node:crypto";
import {planLivePosting} from "../lib/stripe-live-ledger-plan.ts";
import {settlementPlan} from "../lib/stripe-live-settlement-plan.ts";
const uri="mongodb://127.0.0.1:27017/?replicaSet=rs0&serverSelectionTimeoutMS=10000";
test("MongoDB revision race, replay and closure transaction rollback",async()=>{
 const client=new MongoClient(uri),name="zc_payment_test_"+randomUUID().replaceAll("-","");
 await client.connect();const db=client.db(name),finance=db.collection("finance"),jobs=db.collection("jobs"),bindings=db.collection("bindings"),queue=db.collection("queue");
 const id="test-quote",accountId="acct_example",customerId="customer",quoteRevision=2,now=new Date("2026-12-13T21:00:00Z");
 const r={id:"reservation",sessionId:"cs_live_deposit",accountId,customerId,quoteId:id,quoteRevision,amountPence:400,purpose:"deposit",state:"reserved"};
 const b={_id:"pi_deposit",sessionId:r.sessionId,accountId,jobId:id,customerId,quoteRevision,amountPence:400,clientReference:r.id};
 const e={intentId:b._id,accountId,chargeId:"ch_deposit",amountPence:400,date:"2026-12-13",refunds:[]};
 try{
  await finance.insertOne({_id:id,revision:1,totalPence:1000,depositPence:400,entries:[],stripeLiveReservation:r});
  await jobs.insertOne({_id:id,revision:1,status:"ready",stripeLiveLocked:true});
  await bindings.createIndex({sessionId:1},{unique:true});await bindings.createIndex({clientReference:1},{unique:true});await bindings.insertOne(b);
  await assert.rejects(bindings.insertOne({...b,_id:"pi_duplicate"}),x=>x.code===11000);
  const f=await finance.findOne({_id:id}),p=planLivePosting(f.totalPence,f.entries,e),s=settlementPlan(f,b,e,now);
  assert.equal(p.state,"ready");assert.equal(s.state,"close");
  const update=()=>finance.updateOne({_id:id,revision:f.revision,"stripeLiveReservation.id":r.id},{$push:{entries:{$each:p.added},stripeLiveSettled:s.record,stripeLiveMail:{$each:p.added.map(v=>({id:v.id,state:"queued"}))}},$unset:{stripeLiveReservation:""},$inc:{revision:1}});
  const results=await Promise.all([update(),update(),update()]);assert.equal(results.reduce((n,v)=>n+v.modifiedCount,0),1);
  const posted=await finance.findOne({_id:id});assert.equal(posted.entries.length,1);assert.equal(posted.stripeLiveSettled.length,1);assert.equal(posted.stripeLiveMail.length,1);assert.equal(posted.stripeLiveReservation,undefined);
  assert.equal(planLivePosting(posted.totalPence,posted.entries,e).added.length,0);assert.equal(settlementPlan(posted,b,e,now).state,"already");
  const ev={_id:"evt_test",state:"queued",attempts:0};await queue.insertOne(ev);
  const claim=()=>queue.findOneAndUpdate({_id:ev._id,state:"queued"},{$set:{state:"processing",claimToken:randomUUID()},$inc:{attempts:1}},{returnDocument:"after"});
  assert.equal((await Promise.all([claim(),claim()])).filter(Boolean).length,1);
  const session=client.startSession();try{
   await assert.rejects(session.withTransaction(async()=>{await finance.updateOne({_id:id,revision:2},{$inc:{revision:1}},{session});await jobs.updateOne({_id:id,revision:1},{$set:{status:"completed"},$inc:{revision:1}},{session});throw Error("forced rollback");}),/forced rollback/);
  }finally{await session.endSession();}
  assert.equal((await finance.findOne({_id:id})).revision,2);assert.equal((await jobs.findOne({_id:id})).status,"ready");
  // Review the database write shapes only; these are not calls to live server handlers.
 }finally{await db.dropDatabase();await client.close();}
});
