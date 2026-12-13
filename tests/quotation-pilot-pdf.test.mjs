import test from "node:test";
import assert from "node:assert/strict";
import {receiptPdf} from "../lib/quotation-pilot-pdf.ts";
const sample={"reference":"TEST-2FCBA03EDAAFECFD","quoteReference":"ZC-Q-2085529C-923D-4E56-B97B-172F6BF00B86","mode":"deposit","amount":400,"paidAt":"2026-12-13T18:21:24.966Z","checkedAt":"2026-12-13T19:12:53.377Z"};
test("PDF structure, offsets and stream length are byte-accurate ASCII",()=>{const pdf=receiptPdf(sample);assert.ok(pdf.startsWith("%PDF-1.4"));assert.ok([...pdf].every(c=>c.charCodeAt(0)<128));const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),"xref");const offsets=[...pdf.matchAll(/^(\d{10}) 00000 n /gm)].map(m=>Number(m[1]));assert.equal(offsets.length,6);offsets.forEach((o,i)=>assert.ok(pdf.slice(o).startsWith((i+1)+" 0 obj")));const m=pdf.match(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/);assert.equal(Number(m[1]),m[2].length);assert.match(pdf,/TEST ONLY/);});
test("reject malformed identifiers, invalid amount and stale reconciliation",()=>{for(const override of [{reference:"bad"},{amount:0},{checkedAt:"2026-12-01T00:00:00Z"}])assert.throws(()=>receiptPdf({...sample,...override}));});
