import test from "node:test";
import assert from "node:assert/strict";
import {quotationPilotPlan as plan} from "../lib/quotation-pilot-plan.ts";
const d={mode:"deposit",status:"paid-test",amount:400,confirmed:true,review:false,sameRevision:true,usable:false};
const b={...d,mode:"balance",amount:600};
test("deposit then balance then complete",()=>{assert.deepEqual(plan(1000,400,false,[]),{state:"ready",mode:"deposit",amount:400});assert.deepEqual(plan(1000,400,false,[d]),{state:"ready",mode:"balance",amount:600});assert.deepEqual(plan(1000,400,false,[d,b]),{state:"complete"});});
test("existing checkout is resumed, unconfirmed paid state waits",()=>{assert.deepEqual(plan(1000,400,false,[{...d,status:"open",confirmed:false,usable:true}]),{state:"open",mode:"deposit",amount:400});assert.deepEqual(plan(1000,400,false,[{...d,confirmed:false}]),{state:"waiting"});});
test("unsafe, stale, duplicated or refunded records fail closed",()=>{for(const rows of [[b],[d,d],[{...d,review:true}],[{...d,sameRevision:false}],[{...d,amount:401}],[{...d,status:"expired",confirmed:false}]])assert.deepEqual(plan(1000,400,false,rows),{state:"review"});assert.deepEqual(plan(1000,400,true,[]),{state:"review"});assert.deepEqual(plan(1000,1000,false,[]),{state:"review"});});
