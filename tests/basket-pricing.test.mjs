import test from "node:test";
import assert from "node:assert/strict";
import {fixedLineAmount,fixedBasketSummary} from "../lib/basket-pricing.ts";
test("fixed prices multiply by selected units",()=>assert.equal(fixedLineAmount("fixed",1250,3),3750));
test("quote and from prices excluded",()=>assert.deepEqual(fixedBasketSummary([{pricing:"fixed",pricePence:100,quantity:2},{pricing:"from",pricePence:100,quantity:1},{pricing:"quote",pricePence:null,quantity:1}]),{fixedSubtotal:200,unpriced:2}));
test("invalid prices and quantities excluded",()=>{for(const [p,q] of [[0,1],[-1,1],[1.5,2],[100,0],[100,1.5],[100,10001],[Number.MAX_SAFE_INTEGER,2]])assert.equal(fixedLineAmount("fixed",p,q),null)});
