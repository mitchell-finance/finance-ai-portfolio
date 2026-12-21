import test from "node:test";
import assert from "node:assert/strict";
import { approved, gate, paymentCheck } from "./gates.mjs";
const ready = {
  phase: "rehearsal",
  signed: true,
  owner: true,
  backup: true,
  file: approved,
};
test("balanced but duplicated instruction prevents switch", () => {
  assert.equal(paymentCheck([approved[0], approved[0], approved[2]]), false);
  assert.equal(paymentCheck([...approved].reverse()), true);
});
test("each missing control blocks the switch", () => {
  for (const k of ["signed", "owner", "backup"])
    assert.equal(gate({ ...ready, [k]: false }, "switch"), "rehearsal");
  assert.equal(gate({ ...ready, file: [] }, "switch"), "rehearsal");
  assert.equal(gate(ready, "switch"), "monitoring");
});
test("rollback and verification only after cutover", () => {
  for (const [action, want] of [
    ["rollback", "restored"],
    ["verify", "complete"],
  ]) {
    assert.equal(gate(ready, action), "rehearsal");
    assert.equal(gate({ ...ready, phase: "monitoring" }, action), want);
  }
});
