import { test } from "node:test";
import assert from "node:assert/strict";
import { gbp } from "../assets/desk.mjs";
import { view } from "../assets/workrooms.mjs";

test("Cleared supplier balance displays zero without a minus sign", () => {
  assert.equal(gbp(-0), "£0");
  assert.equal(gbp(-1), "-£0.01");
});

test("Friday cash bars extend left for a shortfall and right for a surplus", () => {
  for (const [late, defer, friday] of [[0,0,-500],[1,0,-2000],[0,1,1500],[1,1,0]]) {
    const html = view("cash-reporting", [late,defer],null);
    const [thursdayRow,fridayRow,mondayRow,tuesdayRow] = html.split('<div class="balance').slice(1);
    assert.ok(thursdayRow.includes(late ? "£12,000" : "£13,500"));
    assert.ok(fridayRow.includes(gbp(friday * 100)));
    const [,zero,start,width] = fridayRow.match(/--zero:([\d.]+)%[^]*?left:([\d.]+)%;width:([\d.]+)%/).map(Number);
    assert.equal(start, zero + Math.min(0,friday) / 160);
    assert.equal(width, Math.abs(friday) / 160);
    assert.ok(mondayRow.includes(gbp((friday + 5000) * 100)));
    assert.ok(tuesdayRow.includes("£4,500"));
  }
});
