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

test("a new reference competes for the same accepted units", () => {
  const ledger = new Map(), doc = docs[3];
  const second = { ...doc, ref: "INV-171" };
  post(ledger, doc, true);
  assert.throws(() => post(ledger, second, true), /remaining/);
  assert.equal(ledger.size, 1);
  const receipt = { accepted: 12 };
  assert.throws(() => post(ledger, second, true, receipt), /remaining/);
  const rest = { ...second, units: 2, total: 9000 };
  assert.throws(() => post(ledger, { ...rest, bank: "B" }, true, receipt));
  assert.equal(post(ledger, rest, true, receipt), "Posted");
  assert.equal(post(ledger, rest, true, receipt), "Existing entry confirmed");
  assert.throws(() => post(ledger, { ...rest, ref: "INV-172" }, true, receipt));
  assert.equal([...ledger.values()].reduce((sum, row) => sum + row.total, 0), 54000);
});

test("two claims for the last units and invalid quantities fail safely", () => {
  const ledger = new Map(), doc = docs[3];
  for (const units of [-1, 0, 1.5])
    assert.throws(() => post(ledger, { ...doc, units, total: units * doc.unit }, true));
  assert.throws(() => post(ledger, doc, "yes"));
  post(ledger, { ...doc, units: 8, total: 36000 }, true);
  for (const ref of ["INV-171", "INV-172"]) {
    const candidate = { ...doc, ref, units: 2, total: 9000 };
    if (ref === "INV-171") post(ledger, candidate, true);
    else assert.throws(() => post(ledger, candidate, true), /remaining/);
  }
  assert.equal(ledger.size, 2);
});

test("two approvals scheduled together cannot spend the same ten units", async () => {
  const ledger = new Map();
  const attempts = await Promise.allSettled(["INV-71","INV-171"].map(ref =>
    Promise.resolve().then(()=>post(ledger,{...docs[3],ref},true))));
  assert.equal(attempts.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(ledger.size,1);
  assert.equal([...ledger.values()][0].total,45000);
});
