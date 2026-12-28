import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { investigate, summary, screen } from "./model.mjs";
const data = JSON.parse(readFileSync(new URL("records.json", import.meta.url)));
const normal = investigate(data, "same");
test("gross profit bridge in pence", () => {
  assert.deepEqual(normal.changes, [1500000, -500000, -1950000, -1850000, -1200000]);
  assert.equal(normal.a.margin, 0.3);
  assert.equal(normal.b.margin, 0.2);
});
test("proposed and reported figures remain separate", () => {
  const result = summary(normal, "propose");
  assert.equal(result.gp, 12200000);
  assert.equal(result.gap, 4300000);
  assert.equal(summary(normal, "hold").gp, 11000000);
  assert.equal(normal.b.gp, 11000000);
  assert.throws(() => summary(normal, null));
});
for (const route of ["other", "pending"])
  test(route + " work reference blocks release", () => {
    const review = investigate(data, route);
    assert.throws(() => summary(review, "propose"));
    assert.equal(summary(review, "hold").gap, 5500000);
  });
test("every match field matters", () => {
  for (const field of ["currency", "pence", "account", "period", "job", "work", "inUnitCost"]) {
    const altered = structuredClone(data);
    altered.invoice[field] = null;
    assert.equal(investigate(altered, "same").same, false);
  }
});
test("cannot release a closed provision", () => {
  assert.equal(investigate({ ...data, costs: { ...data.costs, open: false } }, "same").same, false);
});
test("a penny of unexplained difference stops the report", () => {
  const altered = structuredClone(data);
  altered.months[1].control++;
  assert.throws(() => investigate(altered, "same"), /control/);
});
test("unseen period flags vs historic control", () => {
  assert.deepEqual(
    normal.flags.map((x) => x.flag),
    [true, true, true],
  );
  assert.deepEqual(
    screen(data.history, [20, 3400, 0]).map((x) => x.flag),
    [false, false, false],
  );
  assert.throws(() => screen([], []));
});
test("out of scope price change cannot be called mix", () => {
  const altered = structuredClone(data);
  altered.months[1].price++;
  altered.months[1].control += 11000;
  assert.throws(() => investigate(altered, "same"), /prices/);
});
import { recovery } from "./model.mjs";
test("higher selling prices change the margin denominator", () => {
  const x = recovery(normal, "propose", 125, 370);
  assert.equal(x.savings, 1900000);
  assert.equal(x.gap, 2400000);
  assert.equal(x.perUnit, 312);
  assert.ok(x.rate >= 0.3);
  assert.ok(
    (x.profit + x.raised - normal.b.units) / (normal.b.sales + x.raised - normal.b.units) < 0.3,
  );
});
test("even a complete cost recovery leaves a mix loss", () => {
  const x = recovery(normal, "propose", 250, 740);
  assert.equal(x.gap, 500000);
  assert.equal(x.perUnit, 65);
  assert.equal(recovery(normal, "hold", 250, 740).gap, 1700000);
});
test("no negative or excessive assumptions", () => {
  for (const args of [
    [251, 0],
    [0, 741],
    [-1, 0],
    [2, 3.5],
  ])
    assert.throws(() => recovery(normal, "hold", ...args));
});
test("One previous peak can hide overtime without changing either ledger", () => {
  const original = structuredClone(data);
  for (const route of ["same", "other", "pending"]) {
    const base = investigate(data, route);
    const peak = investigate(data, route, "peak");
    assert.deepEqual(peak.flags.map(f => f.flag), [true, true, false]);
    assert.equal(peak.flags[2].score, 420);
    assert.ok(peak.flags[2].limit > 493 && peak.flags[2].limit < 494);
    assert.equal(peak.changes[3], -1850000);
    assert.equal(peak.b.gp - peak.a.gp, -4000000);
    assert.deepEqual(peak.changes, base.changes);
    assert.deepEqual(summary(peak,"hold"), summary(base,"hold"));
    if (route === "same") assert.deepEqual(summary(peak,"propose"),summary(base,"propose"));
    else assert.throws(() => summary(peak,"propose"), /matching evidence/);
  }
  assert.deepEqual(data,original);
  assert.throws(() => investigate(data,"same","invalid"), /comparison/);
});
