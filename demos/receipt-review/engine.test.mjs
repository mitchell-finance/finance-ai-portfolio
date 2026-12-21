import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matches, train, review, post } from "./engine.mjs";
const data = JSON.parse(readFileSync(new URL("case.json", import.meta.url)));
const classify = train(data.training);
const p = data.notes.map(classify);
const [a, b] = matches(data);

test("two exact totals, only the second agrees with the advice", () => {
  assert.equal(matches(data).length, 2);
  assert.match(review(data, p, a).join(" "), /disputed/);
  assert.deepEqual(review(data, p, b), []);
});
test("human approval required", () => {
  assert.throws(() => post(data, p, b, [], [], false), /approval/);
});
test("same input replayed and conflicting replay", () => {
  const rows = [];
  post(data, p, b, [], rows, true);
  assert.equal(post(data, p, b, [], rows, true), "Duplicate blocked");
  assert.throws(() => post(data, p, a, [], rows, true), /Conflicting/);
  assert.equal(rows.length, 1);
});
test("stale credit leaves a tempting match but neither is safe", () => {
  const rows = [];
  for (const option of [a, b]) assert.throws(() => post(data, p, option, ["CN-218"], rows, true));
  assert.equal(rows.length, 0);
});
test("known false positive is vetoed before posting", () => {
  const altered = structuredClone(data);
  altered.notes[0] = "We never settled INV-1042 and INV-1057.";
  const guesses = altered.notes.map(classify);
  assert.deepEqual(guesses, p);
  assert.throws(() => post(altered, guesses, b, [], [], true), /denies/);
});
test("independent validation keeps the missed negation visible", () => {
  const failures = data.validation.filter(([text, label]) => classify(text).label !== label);
  assert.deepEqual(failures, [["We never settled INV-9010", "hold"]]);
});
test("unknown text and missing references are sent for review", () => {
  for (const value of ["XYZ INV-7000", "We have paid", ""])
    assert.equal(classify(value).label, "query");
  assert.throws(() => post(data, [...p, classify("")], b, [], [], true), /manual check/);
});
test("foreign account, currency or closed document", () => {
  for (const patch of [{ account: "C-205" }, { currency: "EUR" }, { closed: true }]) {
    const copy = structuredClone(data);
    Object.assign(copy.items[0], patch);
    assert.deepEqual(matches(copy), []);
    assert.throws(() => post(copy, p, b, [], [], true), /account/);
  }
});
test("do not silently absorb a penny or a changed advice reference", () => {
  for (const patch of [{ pence: 1845001 }, { receipt: "BR-8042" }]) {
    const copy = structuredClone(data);
    Object.assign(copy.advice, patch);
    assert.throws(() => post(copy, p, b, [], [], true), /remittance/);
  }
});
test("duplicate document IDs must not create another way to match", () => {
  assert.throws(() => matches({ ...data, items: data.items.concat(data.items[0]) }), /Duplicate/);
  assert.throws(() => post(data, p, [...b, b[0]], [], [], true));
});
