import test from "node:test";
import assert from "node:assert/strict";
import { exercises } from "../assets/exercises.mjs";
import { cases, brief } from "../assets/catalogue.mjs";
import { existsSync } from "node:fs";
test("catalogue and both summaries cover every example", () => {
  assert.equal(new Set(cases.map((c) => c.href)).size, 25);
  for (const c of cases) {
    if (c.group !== 5) assert.ok(existsSync(c.href + "index.html"));
    for (const mode of [true, false])
      assert.ok(brief(mode).includes(c.description));
  }
});
for (const [id, x] of Object.entries(exercises)) {
  test(id + " evaluates every combination", () => {
    const outcomes = new Set();
    const combinations = x.controls.reduce(
      (a, [, ...items]) => a.flatMap((pre) => items.map((_, n) => [...pre, n])),
      [[]],
    );
    for (const combo of combinations) {
      const r = x.review(...combo);
      assert.ok(r.note && r.decision && r.value);
      assert.doesNotMatch(r.value + r.note, /undefined|NaN/);
      outcomes.add(r.hold);
    }

    assert.deepEqual(outcomes, new Set([true, false]));
  });
}
test("queued and wrong-service trials remain on hold", () => {
  const check = exercises["first-bill"].review;
  for (const q of [0, 1, 2]) {
    assert.equal(check(q, 1).hold, true);
    assert.equal(check(q, 0).hold, q !== 2);
  }
});
test("deduct accrual once and preserve Friday low point", () => {
  assert.equal(exercises["month-end"].review(0, 0).value, "£39,600 proposed");
  assert.equal(exercises["cost-to-complete"].review(0).value, "£52,600 cost");
  assert.equal(exercises["cash-reporting"].review(0, 0).value, "−£500 Friday");
  assert.equal(
    exercises["cash-reporting"].review(1, 0).value,
    "−£2,000 Friday",
  );
});
test("prevent a repeated payment and duplicated import", () => {
  assert.equal(exercises["payment-run"].review(0).hold, true);
  assert.equal(exercises["payment-run"].review(2).hold, false);
  assert.equal(exercises["import-recovery"].review(2).value, "£3,625");
  assert.equal(exercises["import-recovery"].review(3).hold, true);
});
