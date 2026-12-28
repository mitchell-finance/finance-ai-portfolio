import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "./challenge.mjs";

const data = JSON.parse(readFileSync(new URL("quote.json", import.meta.url)));
test("What happens when week six becomes week eight?", () => {
  assert.ok(assess(data,[]).ready);
  assert.equal(assess(data,[0]).ready,false);
  assert.ok(assess(data,[0,3]).ready);
  const excluded = assess(data,[0,3,1,3]);
  assert.equal(excluded.ready,false);
  assert.equal(excluded.versions[0].weeks,6);
  assert.equal(excluded.cost,36700);
  assert.equal(excluded.profit,11300);
  assert.equal(assess(data,[0,3,1,2]).ready,false);
  assert.ok(assess(data,[0,3,1,2,3]).ready);
});
