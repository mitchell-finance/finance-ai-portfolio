import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { ledger, simulation, source, gaps, faults } from "./service.mjs";
import { server } from "./server.mjs";
for (const [i, fault] of faults.entries())
  test(fault, () => {
    const r = simulation(i);
    assert.deepEqual(gaps(r.list()), [1, 2, 4].includes(i) ? ["S102"] : []);
    r.recover();
    r.recover();
    assert.deepEqual(gaps(r.list(),r.expected), []);
    assert.deepEqual(r.list(),source.map(row=>i===2 && row.id==='S102'?{...row,version:3}:row));
    assert.equal(r.trace.at(-1).response,'200 Already applied');
    assert.equal(r.trace.length,new Set(r.trace.map(t=>t.id)).size);
    assert.deepEqual(r.trace.at(-1).stored,r.list()[1]);
    assert.equal(r.list().length, 3);
    assert.equal(r.list()[1].version, i === 2 ? 3 : 2);
  });
test("reject malformed inputs and conflicts without overwriting", () => {
  const db = ledger(),
    r = source[1];
  db.put(r);
  for (const [patch, status] of [
    [{ version: 1 }, 409],
    [{ pence: 5 }, 409],
    [{ pence: 1.5 }, 422],
    [{ customer: "Bad" }, 422],
  ])
    assert.equal(db.put({ ...r, ...patch })[0], status);
  assert.deepEqual(db.list(), [r]);
});
test("loopback HTTP adapter", async () => {
  const s = server();
  await new Promise((resolve) => s.listen(0, "127.0.0.1", resolve));
  try {
    const url = "http://127.0.0.1:" + s.address().port + "/invoices";
    const put = (body) =>
      fetch(url + "/S102", { method: "PUT", body: JSON.stringify(body) }).then(
        (r) => r.status,
      );
    assert.equal(await put(source[0]), 422);
    assert.equal(await put(source[1]), 201);
    assert.equal(await put(source[1]), 200);
    assert.equal(await put({ ...source[1], customer: "East" }), 409);
    assert.deepEqual(await (await fetch(url)).json(), [source[1]]);
  } finally {
    s.close();
  }
});

test("ledger agrees with the independent batch fixture", () => {
  assert.deepEqual(
    source,
    JSON.parse(readFileSync(new URL("batch.json", import.meta.url), "utf8")),
  );
});

test('reconciliation detects duplicate rows and unauthorised newer versions',()=>{
  assert.deepEqual(gaps([...source,source[1]]),['S102']);
  assert.deepEqual(gaps(source.map(r=>({...r,version:r.version+1}))),['S101','S102','S103']);
  const r=simulation(2);
  r.recover();
  assert.equal(r.trace[1].stored.customer,'East');
  assert.equal(r.trace.at(-1).stored.customer,'South');
  assert.equal(source[1].version,2);
});
