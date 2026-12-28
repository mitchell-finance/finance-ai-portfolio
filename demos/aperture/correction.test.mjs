import test from 'node:test';
import assert from 'node:assert/strict';
import {correction,credit} from './correction.mjs';

test('revised acceptance invalidates the match and a changed order requires its own approval',()=>{
  assert.equal(correction({accepted:48}).rule.eligible,true);
  const draft=correction();
  assert.equal(draft.rule.staleReceipt,true);
  assert.equal(draft.rule.available,24);
  assert.equal(draft.rule.unsupported,12);
  assert.equal(draft.rule.eligible,false);
  assert.equal(draft.claim,0);
  assert.equal(credit(draft),false);
  assert.equal(correction({changed:true,accepted:48}).rule.staleOrder,true);
  assert.throws(()=>correction({changed:true,posted:true}));
});
test('after posting the same shortfall is a claim and one compensating credit',()=>{
  const posted=correction({posted:true});
  assert.deepEqual([posted.claim,posted.postedPence,posted.credit],[54000,162000,0]);
  assert.ok(credit(posted));
  const once=structuredClone(posted);
  assert.ok(!credit(posted));
  assert.deepEqual(posted,once);
  assert.deepEqual([posted.claim,posted.postedPence-posted.credit],[0,108000]);
});
