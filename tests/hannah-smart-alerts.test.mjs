import test from "node:test";
import assert from "node:assert/strict";
import {trafficComparison} from "../lib/hannah-alert-types.ts";
const rows=Array.from({length:14},(_,i)=>({date:new Date(Date.UTC(2026,10,25+i)).toISOString().slice(0,10),views:i<7?10:5}));
test("equal disjoint seven-day windows",()=>{const r=trafficComparison("2026-12-12","Europe/London",rows,false);assert.equal(r.state,"available");assert.equal(r.previous,70);assert.equal(r.recent,35);assert.equal(r.change,-50);});
test("missing day is not zero",()=>assert.equal(trafficComparison("2026-12-12","Europe/London",rows.slice(1),false).state,"insufficient"));
test("low baseline",()=>assert.equal(trafficComparison("2026-12-12","Europe/London",rows.map(r=>({...r,views:1})),false).state,"insufficient"));
test("provider limitation",()=>assert.equal(trafficComparison("2026-12-12","Europe/London",rows,true).state,"unavailable"));
