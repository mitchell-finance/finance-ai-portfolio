import { exercises } from "../../assets/exercises.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareBank } from "../../assets/workrooms.mjs";

const [approved, raw] = JSON.parse(readFileSync(new URL("browser.json", import.meta.url)));
const extra = { supplier: "SUP-99", invoice: "INV-999", pence: "10000" };

test("an extra bank-only payment holds an otherwise correct batch", () => {
  const result = compareBank([approved, [...approved, extra]], 0);
  assert.equal(result.lines, 19);
  assert.equal(result.total, 4270000);
  assert.equal(result.issues, 1);
  assert.equal(result.diff.at(-1)[1], extra.invoice);
  assert.equal(compareBank([approved, [...raw, extra]], 0).issues, 3);
});

test("count both directions and reject duplicate authority even when amounts differ", () => {
  for (const [file, expected] of [
    [[...approved].reverse(), 0],
    [[...approved, extra, extra], 2],
    [[{ ...approved[0], pence: "240001" }, ...approved.slice(1)], 2],
    [approved.slice(1), 1],
  ]) assert.equal(compareBank([approved, file], 0).issues, expected);
  for (const row of [approved[0], { ...approved[0], pence: "999" }])
    assert.ok(compareBank([[...approved, row], approved], 0).issues > 0);
});

test("the displayed decision follows the loaded bank records", () => {
  const review = exercises["payment-run"].review;
  const authority = [approved, raw];
  for (const [i, held] of [true, true, false, true].entries()) {
    const actual = review(i, compareBank(authority, i));
    assert.equal(actual.hold, held);
    assert.equal(actual.value, review(i).value);
  }
  const altered = compareBank([approved, [...approved, extra]], 0);
  const verdict = review(2, altered);
  assert.ok(verdict.hold);
  assert.match(verdict.note, /INV-999/);
});
