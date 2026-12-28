import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rescore} from "./comparison.mjs";
const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
const rows=load("observed.json"),key=load("reference.json");
test("Price and referral errors cannot hide inside headline accuracy",()=>{
  ["unsupported","wrong","missed","unnecessary"].forEach((name,i)=>{
    const {result}=rescore(rows,key,i+1);
    assert.equal(result[name],1);
    assert.equal(result.cleared,7);
  });
  assert.equal(rescore(rows,key,0).result.cleared,8);
  assert.deepEqual(rows,load("observed.json"));
  assert.throws(()=>rescore(rows.slice(1),key,0));
});
