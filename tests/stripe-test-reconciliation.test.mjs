import test from "node:test";
import assert from "node:assert/strict";
import {checkTestCharge,validTestRefundObject} from "../lib/stripe-test-reconciliation.ts";
const pi={id:"pi_test",object:"payment_intent",livemode:false,currency:"gbp",status:"succeeded",amount:15000,amount_received:15000,latest_charge:"ch_test"};
const ch={id:"ch_test",object:"charge",livemode:false,currency:"gbp",status:"succeeded",paid:true,captured:true,amount:15000,amount_captured:15000,payment_intent:"pi_test",amount_refunded:0,disputed:false};
test("match",()=>assert.deepEqual(checkTestCharge(pi,ch,15000),{state:"matched",refundedPence:0}));
test("partial and full refund",()=>{assert.equal(checkTestCharge(pi,{...ch,amount_refunded:500},15000).state,"part-refunded");assert.equal(checkTestCharge(pi,{...ch,amount_refunded:15000},15000).state,"refunded")});
test("dispute takes priority",()=>assert.equal(checkTestCharge(pi,{...ch,disputed:true,amount_refunded:500},15000).state,"disputed"));
test("reject mismatched or live payment",()=>{for(const c of [{...ch,livemode:true},{...ch,payment_intent:"pi_other"},{...ch,amount_captured:1},{...ch,captured:false},{...ch,amount_refunded:-1},{...ch,disputed:undefined}])assert.equal(checkTestCharge(pi,c,15000).state,"review");assert.equal(checkTestCharge({...pi,amount_received:1},ch,15000).state,"review")});

test("sandbox refund snapshots may omit livemode, but explicit live or malformed values fail",()=>{
 const refund={object:"refund",id:"re_test",payment_intent:"pi_test",charge:"ch_test",amount:100,currency:"gbp",status:"succeeded"};
 assert.equal(validTestRefundObject(refund,false),true);
 assert.equal(validTestRefundObject({...refund,livemode:false},false),true);
 for(const v of [true,null,0,"false"])assert.equal(validTestRefundObject({...refund,livemode:v},false),false);
 assert.equal(validTestRefundObject(refund,true),false);
 assert.equal(validTestRefundObject({object:"charge"},true),false);
 assert.equal(validTestRefundObject({object:"charge",livemode:false},true),true);
 assert.equal(validTestRefundObject({object:"charge",livemode:true},true),false);
 assert.equal(validTestRefundObject(null,false),false);
});
