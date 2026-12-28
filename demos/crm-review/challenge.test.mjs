import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "./challenge.mjs";

const data = JSON.parse(readFileSync(new URL("meeting.json", import.meta.url)));
test("Can yesterday’s order override today’s withdrawal?", () => {
  assert.equal(assess(data,[]).booked,0);
  assert.equal(assess(data,[0,1,1,3]).booked,16000);
  assert.equal(assess(data,[0,1,3]).open,32000);
  const withdrawal = assess(data,[0,1,2,3,1]);
  assert.equal(withdrawal.booked,0);
  assert.equal(withdrawal.version,3);
  assert.equal(withdrawal.revenue,0);
});
