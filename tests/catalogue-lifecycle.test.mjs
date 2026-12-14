import test from "node:test";
import assert from "node:assert/strict";
import {catalogueState,availabilityFields,validCatalogueSlug,validServiceSlug,catalogueStates} from "../lib/catalogue-lifecycle.ts";
test("legacy catalogue publishing is preserved",()=>{assert.equal(catalogueState({published:true}),"available");assert.equal(catalogueState({published:false}),"draft");assert.equal(catalogueState(undefined),"draft");});
test("all states use the existing public visibility flag and reject invalid input",()=>{for(const s of catalogueStates){const f=availabilityFields(s);assert.equal(f.published,s==="available");assert.equal(catalogueState(f),s);}for(const s of ["live","delete","",null,{},undefined])assert.equal(availabilityFields(s),null);});
test("slugs cannot override existing reserved service routes",()=>{assert.equal(validServiceSlug("video-editing"),true);for(const s of ["enquire","packages","new-service","../admin","a/b","A","",null])assert.equal(validServiceSlug(s),false);assert.equal(validCatalogueSlug("20-mugs"),true);});
