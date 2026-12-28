import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadCase, reconcile, credit, rate } from "./bill.mjs";
const data = await loadCase(file => readFile(new URL(file, import.meta.url), "utf8"));

test("all 36 June combinations require a clear queue, correct services, mapping and rounding", () => {
  for (const q of [0,1,2]) for (const a of [0,1]) for (const m of [0,1]) for (const u of [0,1,2]) {
    const bill = reconcile(data,[q,a,m,u]);
    assert.deepEqual(bill.lines.map(l => l.expected), [30000,15000]);
    assert.equal(bill.pending.length, [1,2,0][q]);
    assert.equal(bill.queued, q === 0 ? 15000 : 0);
    assert.equal(bill.total, [45000,45003,45002][u]);
    assert.equal(bill.held, q !== 2 || !!a || !!m || u === 1);
    if (bill.held) assert.throws(() => credit(bill, new Map()), /blocked/);
  }
});
test("replayed usage and credit do not double count", () => {
  const events = data["usage-events"];
  assert.deepEqual(rate([...events,events[0]]), { monthly: 2, separate: 3 });
  assert.throws(() => rate([...events,{...events[0],units:"2"}]),/Conflicting/);
  const bill = reconcile(data,[2,0,0,0]), ledger = new Map();
  assert.match(credit(bill,ledger), /posted/);
  assert.match(credit(bill,ledger), /Replay blocked/);
  assert.throws(() => credit(bill,ledger,4100),/Conflicting/);
  assert.equal(bill.total - ledger.get("UK-CR-40"),41000);
  assert.equal(ledger.size,1);
});
test("changing the contract does not change the trial", () => {
  const altered=structuredClone(data);
  altered.contract[1].activated="2026-06-17";
  const bill=reconcile(altered,[2,0,0,0]);
  assert.equal(bill.lines[1].expected,14000);
  assert.equal(bill.lines[1].actual,15000);
  assert.equal(bill.held,true);
});
