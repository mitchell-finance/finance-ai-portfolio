// A fresh ledger per rehearsal. All amounts in integer pence.
export const source = [
  { id: "S101", customer: "North", version: 1, pence: 120000 },
  { id: "S102", customer: "South", version: 2, pence: 82500 },
  { id: "S103", customer: "West", version: 1, pence: 160000 },
];
export function ledger() {
  const records = new Map();
  const list = () =>
    Array.from(records.values(), (r) => ({ ...r })).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
  function put(row) {
    if (
      !row ||
      !/^S[0-9]{3}$/.test(row.id) ||
      typeof row.id !== "string" ||
      !["North", "South", "West", "East"].includes(row.customer) ||
      !Number.isSafeInteger(row.version) ||
      row.version < 1 ||
      !Number.isSafeInteger(row.pence) ||
      row.pence < 1
    )
      return [422, "Invalid invoice"];
    const prior = records.get(row.id);
    if (prior && prior.version > row.version)
      return [409, "Older version rejected"];
    if (prior && prior.version === row.version)
      return prior.pence === row.pence && prior.customer === row.customer
        ? [200, "Already applied"]
        : [409, "Conflicting payload"];
    const { id, version, customer, pence } = row;
    records.set(id, { id, customer, version, pence });
    return prior ? [200, "Updated"] : [201, "Created"];
  }
  return { list, put };
}
export function gaps(records) {
  return source
    .filter(
      (s) =>
        !records.some(
          (r) =>
            r.id === s.id &&
            r.pence === s.pence &&
            r.customer === s.customer &&
            r.version >= s.version,
        ),
    )
    .map((s) => s.id)
    .concat(
      records
        .filter((r) => !source.some((s) => s.id === r.id))
        .map((r) => r.id),
    );
}
export const faults = [
  "Duplicate request",
  "Missing invoice",
  "Wrong customer",
  "Lost response",
  "Service unavailable",
  "Out-of-order update",
];
export function simulation(index) {
  const db = ledger(),
    events = [],
    [a, b, c] = source;
  function send(r, lost = false) {
    const [code, msg] = db.put(r);
    events.push(
      "PUT /invoices/" +
        r.id +
        " · v" +
        r.version +
        " · " +
        r.customer +
        " → " +
        (lost ? "timeout, outcome unknown" : code + " " + msg),
    );
  }
  send(a);
  if (index === 1) events.push("S102 missing from outbound batch");
  else if (index === 2) send({ ...b, customer: "East" });
  else if (index === 4) events.push("PUT /invoices/S102 → 503 unavailable");
  else send(b, index === 3);
  send(c);
  if (index === 0) send(b);
  if (index === 5) send({ ...b, version: 1, pence: 80000 });
  return {
    events,
    list: db.list,
    recover() {
      const copy = index === 2 ? { ...b, version: 3 } : b;
      send(copy);
      events.push(
        "GET /invoices → " +
          db.list().length +
          " records · " +
          gaps(db.list()).length +
          " unmatched",
      );
    },
  };
}
