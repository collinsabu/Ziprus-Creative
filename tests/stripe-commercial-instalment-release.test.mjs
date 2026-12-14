import test from "node:test";
import assert from "node:assert/strict";
import {instalmentCandidate,planInstalmentRelease,instalmentReleaseMatches} from "../lib/commercial-instalment-release-plan.ts";
const now="2026-12-14T17:00:00.000Z",tomorrow="2026-12-15T17:00:00.000Z";
const c={quoteId:"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",customerId:"fixture@example.test",agreementDigest:"a".repeat(64),quoteRevision:4,financeRevision:2,jobRevision:1,jobStatus:"planned",totalPence:21000,depositPence:8400,paidPence:0,verifiedContract:true,verifiedConfirmation:true,verifiedLedger:true,unresolved:false,reservationExists:false};
const input={purpose:"deposit",amountPence:8400,notBefore:now,ownerId:"owner-fixture",reason:"Agreed deposit before production",confirmed:true,termsReviewed:true};
test("release requires reviewed terms, exact stage and amount, and explicit owner confirmation",()=>{
 const r=planInstalmentRelease(c,input,now);assert.ok(r);assert.equal(instalmentReleaseMatches(c,r,now),true);
 assert.equal(instalmentReleaseMatches(c,null,now),false);
 for(const x of [{confirmed:false},{termsReviewed:false},{amountPence:8401},{purpose:"balance"},{ownerId:""},{reason:"short"},{notBefore:"2026-02-30T00:00:00.000Z"}])assert.equal(planInstalmentRelease(c,{...input,...x},now),null);
});
test("balance is not authorised by deposit settlement alone",()=>{
 const old=planInstalmentRelease(c,input,now),paid={...c,paidPence:8400,financeRevision:3,jobRevision:2,jobStatus:"ready"};
 assert.deepEqual(instalmentCandidate(paid),{purpose:"balance",amountPence:12600});
 assert.equal(instalmentReleaseMatches(paid,old,now),false);
 const balance=planInstalmentRelease(paid,{...input,purpose:"balance",amountPence:12600,notBefore:tomorrow,reason:"Agreed balance before dispatch"},now);
 assert.ok(balance);assert.equal(instalmentReleaseMatches(paid,balance,now),false);assert.equal(instalmentReleaseMatches(paid,balance,tomorrow),true);
});
test("changed identity, revisions, amount, job or evidence fail closed",()=>{
 const r=planInstalmentRelease(c,input,now);
 for(const x of [{quoteId:"bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb"},{customerId:"other"},{agreementDigest:"b".repeat(64)},{quoteRevision:5},{financeRevision:3},{jobRevision:2},{paidPence:1},{depositPence:8401},{jobStatus:"on-hold"},{jobStatus:"cancelled"},{jobStatus:"completed"},{verifiedContract:false},{verifiedConfirmation:false},{verifiedLedger:false},{unresolved:true},{reservationExists:true}])assert.equal(instalmentReleaseMatches({...c,...x},r,now),false);
 assert.equal(instalmentReleaseMatches(c,{...r,reason:"Altered release reason"},now),false);
 assert.equal(instalmentReleaseMatches(c,r,"invalid"),false);
});
test("zero deposit, full deposit, fully paid, invalid and tiny instalments",()=>{
 const noDeposit={...c,depositPence:0};assert.deepEqual(instalmentCandidate(noDeposit),{purpose:"balance",amountPence:21000});assert.equal(planInstalmentRelease(noDeposit,input,now),null);
 assert.ok(planInstalmentRelease(noDeposit,{...input,purpose:"balance",amountPence:21000},now));
 assert.deepEqual(instalmentCandidate({...c,depositPence:21000}),{purpose:"deposit",amountPence:21000});
 for(const x of [{paidPence:21000},{paidPence:-1},{depositPence:21001},{depositPence:29},{totalPence:29},{totalPence:1.5},{paidPence:21001}])assert.equal(instalmentCandidate({...c,...x}),null);
});
