import test from "node:test";
import assert from "node:assert/strict";
import {reportPeriod} from "../lib/hannah-report-types.ts";
test("daily uses previous completed date",()=>assert.deepEqual(reportPeriod("2026-12-12","daily"),{from:"2026-12-11",to:"2026-12-11"}));
test("weekly uses previous Monday-Sunday on Monday and Saturday",()=>{for(const day of ["2026-12-07","2026-12-12"])assert.deepEqual(reportPeriod(day,"weekly"),{from:"2026-11-30",to:"2026-12-06"});});
test("cross-year period",()=>assert.deepEqual(reportPeriod("2027-01-01","weekly"),{from:"2026-12-21",to:"2026-12-27"}));
