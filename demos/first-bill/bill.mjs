// Fixture reader for the supplied unquoted CSV files. Money stays in pence.
export async function loadCase(read) {
  const names = ["contract", "trial", "trial-wrong-service", "group-lines", "service-map",
    "queue-before", "queue-offsetting", "queue-after", "usage-events", "usage-trials"];
  return Object.fromEntries(await Promise.all(names.map(async name => {
    const [head, ...rows] = (await read(name + ".csv")).trim().split(/\r?\n/);
    const keys = head.split(",");
    return [name, rows.map(row => {
      const values = row.split(",");
      if (values.length !== keys.length || values.some(x => !x)) throw Error(name);
      return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    })];
  })));
}
function pence(text) {
  if (!/^-?\d+\.\d{2}$/.test(text)) throw Error("Invalid amount");
  return Number(text.replace(".", ""));
}
const sum = rows => rows.reduce((n, row) => n + pence(row.gbp), 0);
const june = row => row.account === "FH01" && row.period === "2026-06";

export function rate(events) {
  // One unit costs half a penny. Round either the aggregate or each event, half up.
  const seen = new Map();
  let units = 0, separate = 0;
  for (const row of events) {
    if (!row.event.trim() || !/^\d+$/.test(row.units)) throw Error("Invalid usage");
    const key = JSON.stringify([row.account, row.service, row.date, row.units]);
    if (seen.has(row.event)) {
      if (seen.get(row.event) !== key) throw Error("Conflicting usage event");
      continue;
    }
    seen.set(row.event, key);
    if (row.account !== "FH01" || row.service !== "Second circuit" ||
        !row.date.startsWith("2026-06-")) continue;
    units += Number(row.units);
    separate += Math.ceil(Number(row.units) / 2);
  }
  return { monthly: Math.ceil(units / 2), separate };
}

export function reconcile(data, [queue, allocation, missing, usage]) {
  const issues = [];
  const pending = data[["queue-before", "queue-offsetting", "queue-after"][queue]].filter(june);
  const map = data["service-map"].filter(r => r.account === "FH01" && !(missing && r.uk_order === "ORD-29"));
  const group = data["group-lines"].filter(june);
  const trial = data[allocation ? "trial-wrong-service" : "trial"].filter(june);
  const mapped = group.map(line => {
    const candidates = map.filter(m => m.group_subscription === line.group_subscription);
    if (candidates.length !== 1) {
      issues.push("Group Billing must trace " + line.line + " to exactly one UK service.");
      return null;
    }
    return { ...line, service: candidates[0].service };
  }).filter(Boolean);
  const lines = data.contract.filter(c => c.account === "FH01").map(c => {
    const start = Math.max(Date.parse(c.activated), Date.UTC(2026, 5, 1));
    const days = Math.max(0, (Date.UTC(2026, 6, 1) - start) / 86400000);
    const expected = Math.round(pence(c.monthly_gbp) * days / 30);
    const actual = sum(trial.filter(r => r.service === c.service));
    const rows = mapped.filter(r => r.service === c.service);
    if (actual !== expected) issues.push("Correct the " + c.service.toLowerCase() + " allocation and rerun the trial.");
    if (rows.length && sum(rows) !== expected) issues.push("Group charge disagrees with the contract.");
    return { service: c.service, expected, actual, days };
  });
  if (lines.length !== 2 || map.length !== 2 || mapped.length !== 2 ||
      new Set(mapped.map(row => row.service)).size !== 2 ||
      [...mapped, ...trial].some(r => !lines.some(l => l.service === r.service))) {
    issues.push("Restore the UK service map and check both lines.");
  }
  if (pending.length) issues.push("UK Billing Operations must clear every pending instruction and provide a fresh extract.");
  const rates = rate(data["usage-events"]);
  const usageLine = data["usage-trials"][usage - 1];
  const billedUsage = usage ? pence(usageLine.gbp) : 0;
  if (usage && (!june(usageLine) || usageLine.service !== "Second circuit" || billedUsage !== rates.monthly))
    issues.push("Group Billing must round the monthly usage total once and rerun the trial.");
  return { lines, pending, queued: sum(pending), map, group, rates, billedUsage,
    total: sum(trial) + billedUsage, issues, held: issues.length > 0 };
}

export function credit(bill, ledger, amount = 4000) {
  if (bill.held) throw Error("Release blocked");
  const ref = "UK-CR-40";
  const line = bill.group.find(r => r.line === "JUN-02");
  if (!line || !Number.isSafeInteger(amount) || amount <= 0 || amount > pence(line.gbp))
    throw Error("Check the original invoice line");
  if (ledger.has(ref)) {
    if (amount !== ledger.get(ref)) throw Error("Conflicting approval details");
    return "Replay blocked. Group found the original credit.";
  }
  ledger.set(ref, amount);
  return "Credit posted. The reply was lost.";
}
