import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const path=new URL("../lib/creative-linkedin-test.ts",import.meta.url);
const src=stripTypeScriptTypes(readFileSync(path,"utf8")).replace(/^import .*;\s*$/gm,"").replace(/export (async function|function)/g,"$1");
const build=new Function("randomUUID","contentDrafts","validProjectId","linkedinOwner","linkedinTestEnabled","prepareLinkedInTextTest",src+"\nreturn {linkedinTextTestIssue,publishLinkedInTextTest};");
function fixture({owner=true,enabled=true,draft={},providerFails=false}={}){
 const row={_id:"draft-id",revision:1,channel:"linkedin",status:"draft",caption:"Company update",...draft};
 let sends=0,preflights=0;
 const match=f=>Object.entries(f).every(([k,v])=>typeof v==="object"&&v!==null?("$in" in v?v.$in.includes(row[k]):"$exists" in v?(row[k]!==undefined)===v.$exists:true):row[k]===v);
 const col={findOne:async f=>match(f)?{...row}:null,updateOne:async(f,u)=>{if(!match(f))return {modifiedCount:0};Object.assign(row,u.$set||{});for(const k of Object.keys(u.$unset||{}))delete row[k];for(const [k,v] of Object.entries(u.$inc||{}))row[k]=(row[k]||0)+v;return {modifiedCount:1};}};
 const api=build(()=>"attempt",async()=>col,()=>true,async()=>owner?{_id:"owner"}:null,()=>enabled,async()=>{preflights++;return async()=>{sends++;if(providerFails)throw Error("timeout");return "urn:li:share:123";};});
 return {...api,row,get sends(){return sends},get preflights(){return preflights}};
}
test("a saved text draft is recorded once, duplicate and stale requests are blocked",async()=>{const f=fixture();assert.equal(await f.publishLinkedInTextTest("draft-id",1),"published");assert.equal(f.row.status,"published-api");assert.equal(f.row.providerPostId,"urn:li:share:123");assert.equal(await f.publishLinkedInTextTest("draft-id",1),"blocked");assert.equal(await f.publishLinkedInTextTest("draft-id",f.row.revision),"blocked");assert.equal(f.sends,1);});
test("non-owner, disabled test, attachments, invalid revision and other channels cannot send",async()=>{for(const opts of [{owner:false},{enabled:false},{draft:{artworkUrl:"image"}},{draft:{videoUrl:"video"}},{draft:{channel:"facebook"}},{draft:{caption:""}}]){const f=fixture(opts);assert.equal(await f.publishLinkedInTextTest("draft-id",1),"blocked");assert.equal(f.sends,0);assert.equal(f.preflights,0);}const f=fixture();assert.equal(await f.publishLinkedInTextTest("draft-id",2),"blocked");assert.equal(f.sends,0);});
test("concurrent submissions only make one provider request",async()=>{const f=fixture();const results=await Promise.all([f.publishLinkedInTextTest("draft-id",1),f.publishLinkedInTextTest("draft-id",1)]);assert.deepEqual(results.sort(),["blocked","published"]);assert.equal(f.sends,1);});
test("uncertain provider result is not automatically retried",async()=>{const f=fixture({providerFails:true});assert.equal(await f.publishLinkedInTextTest("draft-id",1),"uncertain");assert.equal(f.row.status,"publication-uncertain");assert.equal(await f.publishLinkedInTextTest("draft-id",f.row.revision),"blocked");assert.equal(f.sends,1);});
