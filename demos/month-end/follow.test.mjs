import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {revise} from "./follow.mjs";
const load=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)));
test("Only a supported late invoice reopens the period and only once",()=>{
  const pack=load("issued.json"),invoice=load("invoice.json"),fd="Finance Director";
  for(const ref of ["W9",null]) assert.equal(revise(pack,{...invoice,work_ref:ref},fd,false),null);
  assert.equal(revise(pack,invoice,fd,true),null);
  assert.equal(revise(pack,invoice,"Preparer",false),null);
  const next=revise(pack,invoice,fd,false);
  assert.deepEqual([next.original,next.movement,next.profit],[42000,-2400,39600]);
  assert.equal(revise(pack,invoice,fd,false,next),next);
  assert.throws(()=>revise(pack,{...invoice,net_gbp:8401},fd,false,next));
});
