import test from "node:test";
import assert from "node:assert/strict";
import {plan} from "./follow.mjs";
test("Deferred supplier payment occurs once and the low point is preserved",()=>{
  for(const [late,delay,friday] of [[0,0,-500],[0,1,1500],[1,0,-2000],[1,1,0]]){
    const p=plan(late,delay);
    assert.equal(p.friday,friday);
    assert.equal(p.tuesday,4500);
    assert.equal(p.payments[0]+p.payments[1],14000);
  }
});
