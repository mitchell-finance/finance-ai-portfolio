import test from "node:test";
import assert from "node:assert/strict";
import { books } from "../assets/company.mjs";
import { estimate } from "../assets/benefit.mjs";
import { compareBank } from "../assets/workrooms.mjs";
import { readFileSync } from "node:fs";
test("cash changes only on payment and the duplicate cannot be paid", () => {
  const path = ["import", "duplicate", "reverse", "pay", "close"];
  const states = Array.from({ length: 6 }, (_, i) => books(path.slice(0, i)));
  assert.deepEqual(
    states.map((x) => x.profit),
    [200000, 155000, 110000, 155000, 155000, 155000],
  );
  assert.deepEqual(
    states.map((x) => x.balances.Bank),
    [1200000, 1200000, 1200000, 1200000, 1155000, 1155000],
  );
  for (const state of states)
    assert.equal(
      Object.values(state.balances).reduce((a, b) => a + b, 0),
      0,
    );
  assert.equal(states[2].exposure, 45000);
  assert.equal(states[2].forecast, 1110000);
  assert.throws(() => books(["import", "duplicate", "pay"]));
  assert.throws(() => books(["import", "import"]));
  assert.throws(() => books(["import", "pay", "pay"]));
  assert.deepEqual(
    books(["import", "pay", "close"]).balances,
    states[5].balances,
  );
});
test("capacity and actual cash differ", () => {
  const base = [2000, 8, 3, 0, 25, 6000, 4000, 0];
  assert.deepEqual(estimate(base), {
    hours: 2000,
    capacity: 50000,
    net: 44000,
    cash: -6000,
    year1: -10000,
    months: null,
  });
  base[7] = 100;
  assert.equal(estimate(base).year1, 40000);
  base[3] = 100;
  assert.equal(estimate(base).hours, 0);
  base[3] = 101;
  assert.throws(() => estimate(base));
});
test("actual bank export comparison", () => {
  const data = JSON.parse(readFileSync("demos/payment-run/browser.json"));
  assert.deepEqual(
    [0, 1, 2].map((i) => compareBank(data, i).issues),
    [2, 1, 0],
  );
  assert.equal(compareBank(data, 0).total, 4260000);
});
