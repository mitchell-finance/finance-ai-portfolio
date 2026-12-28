import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {report} from "./follow.mjs";
test("Additional weeks replace the original once. Delayed acceptance affects cash only",()=>{
  const base=JSON.parse(readFileSync(new URL("forecast.json",import.meta.url)));
  assert.equal(report(base,6,true,false,750,false),null);
  assert.equal(report(base,6,false,true,750,false),null);
  const r=report(base,6,true,true,0,false);
  assert.deepEqual([r.cost,r.margin,r.delay,r.outstanding],[52600,7400,2,5500]);
  assert.deepEqual(report(base,6,true,true,0,false),r);
  const revised=report(base,6,true,true,750,true);
  assert.deepEqual([revised.extraLabour,revised.cost,revised.cash,revised.margin],[1500,54100,10100,5900]);
  assert.equal(report(base,6,true,true,750,false).margin,revised.margin);
  assert.equal(base.previous_forecast,50000);
});
