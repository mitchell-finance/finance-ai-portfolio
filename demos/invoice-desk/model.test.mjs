import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mail, classify, extract, checks, post } from "./model.mjs";
const docs = mail.map(([id]) =>
  extract(readFileSync(new URL(id + ".pdf", import.meta.url), "ascii")),
);
test("classifies four supplied emails and abstains on unknown vocabulary", () =>
  assert.deepEqual(
    [...mail.map(([, s]) => classify(s)), classify("xyz")],
    ["bank change", "invoice", "copy", "invoice", "unclassified"],
  ));
test("three holds cannot be approved", () => {
  for (const d of docs.slice(0, 3))
    assert.throws(() => post(new Map(), d, true));
  assert.deepEqual(
    docs.map((d) => checks(d).length),
    [1, 1, 1, 0],
  );
});
test("invalid documents and missing approval fail closed", () => {
  assert.throws(() => extract(""));
  const d = docs[3];
  for (const update of [
    { total: 30 },
    { item: "X" },
    { supplier: "X" },
    { order: "Y" },
    { unit: 20 },
  ])
    assert.throws(() => post(new Map(), { ...d, ...update }, true));
  assert.throws(() => post(new Map(), d, false));
});
test("a retry after a lost response cannot create a second payable", () => {
  const l = new Map(),
    d = docs[3];
  post(l, d, true);
  assert.equal(post(l, d, true), "Existing entry confirmed");
  assert.equal(l.size, 1);
  assert.equal(l.get("MY7/INV-71").total, 45000);
  assert.throws(() => post(l, { ...d, units: 1, total: 4500 }, true));
});
