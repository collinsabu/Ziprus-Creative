import test from "node:test";
import assert from "node:assert/strict";
import {planLivePosting as plan} from "../lib/stripe-live-ledger-plan.ts";
const d={accountId:"acct_example",intentId:"pi_deposit",chargeId:"ch_deposit",amountPence:400,date:"2026-12-13",refunds:[]};
const b={...d,intentId:"pi_balance",chargeId:"ch_balance",amountPence:600};
const refund={id:"re_partial",amountPence:200,date:"2026-12-14"};
test("deposit then balance; replay is a no-op",()=>{const p=plan(1000,[],d);assert.equal(p.balance,600);const q=plan(1000,p.added,b);assert.equal(q.net,1000);assert.equal(plan(1000,[...p.added,...q.added],b).added.length,0);});
test("refund IDs append once; original payment retained",()=>{const p=plan(1000,[],d);const q=plan(1000,p.added,{...d,refunds:[refund]});assert.equal(q.net,200);assert.equal(q.balance,800);assert.equal(q.added[0].kind,"refund");assert.equal(plan(1000,[...p.added,...q.added],{...d,refunds:[refund]}).added.length,0);assert.equal(plan(1000,[...p.added,...q.added],d).state,"review");});
test("manual payments, wrong charge, duplicate refunds, overpayment rejected",()=>{const p=plan(1000,[],d);assert.equal(plan(1000,[{id:"manual",kind:"payment",amountPence:100,date:d.date}],d).state,"review");assert.equal(plan(1000,p.added,{...d,chargeId:"ch_other"}).state,"review");assert.equal(plan(1000,p.added,{...d,refunds:[refund,refund]}).state,"review");assert.equal(plan(1000,p.added,{...b,amountPence:601}).state,"review");});
