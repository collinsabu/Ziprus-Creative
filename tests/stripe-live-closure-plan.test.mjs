import test from "node:test";
import assert from "node:assert/strict";
import {closurePlan as plan} from "../lib/stripe-live-closure-plan.ts";
const b={mode:"complete",approved:true,locked:true,closed:false,reservation:false,unresolved:false,tasksDone:true,historyValid:true,total:1000,paid:1000,financialEntries:2,settled:2,expired:0,notices:2,bindings:2};
test("completion requires full recorded settlement and completed tasks",()=>{assert.equal(plan(b),"complete");for(const x of [{paid:400},{tasksDone:false},{reservation:true},{unresolved:true},{historyValid:false},{bindings:1},{closed:true},{locked:false},{approved:false},{financialEntries:3}])assert.equal(plan({...b,...x}),"review");});
test("unused approval withdrawal only with no payment or checkout history",()=>{const w={...b,mode:"withdraw",paid:0,financialEntries:0,settled:0,notices:0,bindings:0};assert.equal(plan(w),"withdraw");for(const x of [{expired:1},{bindings:1},{notices:1},{paid:100},{reservation:true},{financialEntries:1},{settled:1}])assert.equal(plan({...w,...x}),"review");});
