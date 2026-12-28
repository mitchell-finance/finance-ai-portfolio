import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {project} from "./projection.mjs";
const records = JSON.parse(readFileSync(new URL("november.json",import.meta.url)));
test("Close, collection week and purchase tie for all 28 scenarios",()=>{
  for(let t=0;t<=13;t++){
    const buy=project(records,t,true), defer=project(records,t,false);
    assert.equal(buy.profit,-12100);
    assert.equal(buy.supplierRun,16020);
    assert.deepEqual(buy.weeks.filter(x=>x.receipts>4500).map(x=>x.week),t?[t]:[]);
    buy.weeks.forEach((w,i)=>assert.equal(defer.weeks[i].cash-w.cash,18000));
  }
  assert.equal(project(records,9,true).breach.cash,28280);
  assert.equal(project(records,9,true).breach.week,4);
  assert.equal(project(records,2,true).breach.week,13);
  const altered=structuredClone(records);
  altered.ledger.bank++;
  assert.throws(()=>project(altered,2,true),/reconcile/);
});
