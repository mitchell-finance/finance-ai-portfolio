import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "./challenge.mjs";

const data = JSON.parse(readFileSync(new URL("data/first-review.json", import.meta.url)));
test("What if £500 arrives after I write the reminder?", () => {
  assert.equal(assess(data, [0]).balance,70000);
  assert.equal(assess(data, [0,0,4]).balance,70000);
  assert.ok(assess(data, [0,4]).ready);
  assert.equal(assess(data, [4,0]).ready,false);
  for (const action of [1,2,3]) assert.equal(assess(data,[0,4,action,4]).ready,false);
});
