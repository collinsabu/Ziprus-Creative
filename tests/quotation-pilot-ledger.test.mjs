import test from "node:test";
import assert from "node:assert/strict";
import {ledgerPreview} from "../lib/quotation-pilot-ledger.ts";
const d={id:"a".repeat(64),mode:"deposit",amount:400,refunded:0,state:"matched",eligible:true,confirmed:true},b={...d,id:"b".repeat(64),mode:"balance",amount:600};
test("fully matched payments",()=>{const p=ledgerPreview(1000,400,[d,b],false);assert.equal(p.net,1000);assert.equal(p.balance,0);assert.equal(p.entries.length,2);assert.equal(new Set(p.entries.map(e=>e.key)).size,2);});
test("cumulative refund reduces net without duplicating the payment",()=>{const p=ledgerPreview(1000,400,[d,{...b,state:"part-refunded",refunded:200}],false);assert.equal(p.net,800);assert.equal(p.balance,200);assert.equal(p.entries.length,3);assert.equal(p.entries[2].amount,-200);});
test("reject duplicates, unowned/stale, actual payments, unverified refunds and balance before deposit",()=>{for(const [rows,actual] of [[[d,d],false],[[d,b],true],[[{...d,eligible:false}],false],[[b],false],[[{...d,refunded:100}],false]])assert.equal(ledgerPreview(1000,400,rows,actual).state,"review");});
