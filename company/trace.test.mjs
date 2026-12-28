import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {books} from "../assets/company.mjs";
import {sequence, investigate} from "./trace.mjs";

const pdf=readFileSync(new URL("../demos/invoice-desk/INV-71.pdf",import.meta.url),"latin1");
test("one accepted delivery survives a lost reply and rejects a new claim",()=>{
  const retry=investigate(pdf,false),alias=investigate(pdf,true);
  assert.equal(retry.response,"Existing entry confirmed");
  assert.equal(alias.response,"Hold");
  assert.match(alias.issues[0],/0 units remaining/);
  for(const result of [retry,alias]){
    assert.equal(result.entries,1);
    assert.equal(result.postedPence,45000);
    assert.equal(result.unitsLeft,0);
  }
  assert.throws(()=>investigate("unreadable",false));
});
test("no payment during a hold and only the historical error needs a reversal",()=>{
  assert.throws(()=>books(["import","duplicate","pay"]));
  for (const correct of [true,false]){
    const events=correct?["import","duplicate","reverse","pay","close"]:["import","pay","close"];
    const lines=sequence(events);
    if(correct)assert.deepEqual(lines.slice(0,3).map(x=>[x.payable,x.margin,x.bank]),
      [[45000,31,1200000],[90000,22,1200000],[45000,31,1200000]]);
    const end=lines.at(-1);
    assert.deepEqual([end.bank,end.payable,end.margin],[1155000,0,31]);
    assert.equal(lines.filter(x=>x.ref.startsWith("REV")).length,Number(correct));
    assert.equal(lines.filter(x=>x.ref==="PAY-71").length,1);
    assert.throws(()=>books([...events,"pay"]));
  }
});
