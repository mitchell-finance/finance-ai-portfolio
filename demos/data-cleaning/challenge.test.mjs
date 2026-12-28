import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "./challenge.mjs";

const data = JSON.parse(readFileSync(new URL("browser.json", import.meta.url)));
test("Which invoices would a merge move?", () => {
  const original = assess(data, []);
  const copy = structuredClone(data);
  const merged = assess(data, [0,0,1,2]);
  assert.equal(merged.balances.M1, 1200);
  assert.equal(merged.balances.L2, 700);
  assert.equal(merged.balances.L3, 450);
  assert.equal(merged.links[2].bank, "BANK-C");
  assert.deepEqual(assess(data, [0,1,2,3]).links, original.links);
  assert.deepEqual(assess(data, [0,3]).balances, original.balances);
  assert.deepEqual(data, copy);
});
