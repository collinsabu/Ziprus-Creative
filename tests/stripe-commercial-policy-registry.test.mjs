import test from "node:test";
import assert from "node:assert/strict";
import {policyApproval as approve,approvedPolicyMatches as matches,policyApprovalEnabled as enabled} from "../lib/commercial-policy-registry-plan.ts";
const v="draft-2026-12-13-v1",t="Exact proposed policy wording for this test, preserving statutory rights.",at=new Date("2026-12-13T22:00:00Z");
test("approval records exact text with unique version and owner audit",()=>{const p=approve(v,t,"owner",at,true);assert.equal(p._id,"2026-12-13-v1");assert.equal(p.approvedBy,"owner");assert.equal(matches(p,v,t),true);assert.equal(matches(p,v,t+" changed"),false);assert.equal(matches({...p,digest:"x"},v,t),false);assert.equal(matches(p,"draft-2026-12-13-v2",t),false);});
test("require explicit approval, valid draft identifier and complete text",()=>{assert.equal(approve(v,t,"owner",at,false),null);assert.equal(approve(v,t,"",at,true),null);assert.equal(approve("draft-2026-02-30-v1",t,"owner",at,true),null);assert.equal(approve(v,"short","owner",at,true),null);assert.equal(enabled(undefined),false);assert.equal(enabled("true"),true);});
