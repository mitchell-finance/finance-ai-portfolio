import test from "node:test";
import assert from "node:assert/strict";
import {review,action} from "./follow.mjs";
test("Misfiled evidence blocks D23. Posted and draft paths support one linked cancellation",()=>{
  const blocked=review(false,false);
  action(blocked,"post");
  assert.deepEqual(blocked.entries,[]);
  for(const posted of [false,true]){
    const s=review(true,posted);
    for(let i=0;i<2;i++) action(s,"post");
    assert.equal(s.entries.length,1);
    assert.equal(s.entries[0][1],750);
    for(const step of ["reverse","reverse","post"]) action(s,step);
    assert.deepEqual(s.entries.map(x=>x[1]),[750,-750]);
  }
});
