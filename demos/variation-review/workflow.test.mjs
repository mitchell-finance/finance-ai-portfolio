import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {openCase,advance,collect,jobBilled} from "./workflow.mjs";
const values=JSON.parse(readFileSync(new URL("valuations.json",import.meta.url)));
test("C2 replaces C1. Both billing routes leave the same collectible amount",()=>{
  for(const path of ["post","defer"]){
    const c=openCase(values);
    advance(c,"review");
    assert.throws(()=>collect(c,true,true));
    advance(c,path);
    assert.equal(jobBilled(c),path==="post"?5300:0);
    assert.equal(advance(c,"post"),false);
    for(const step of ["accept","post","receive","read","apply"]) assert.equal(advance(c,step),true);
    assert.equal(advance(c,"apply"),false);
    assert.equal(jobBilled(c),6150);
    assert.deepEqual(collect(c,true,true),{outstanding:850,retention:300,dispute:200,chase:350});
    assert.equal(collect(c,false,true).chase,650);
    assert.equal(collect(c,false,false).chase,850);
  }
});
