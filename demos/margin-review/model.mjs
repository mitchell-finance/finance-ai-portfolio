// GBP in integer pence. Every step must reconcile before a paper can be produced.
export const money = (n) =>
  (n < 0 ? "−" : "") +
  "£" +
  (Math.abs(n) / 100).toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const pct = (n) => (100 * n).toFixed(2) + "%";
function month(row) {
  const units = row.standard + row.express;
  const sales = units * row.price;
  const cost =
    row.standard * row.standardCost +
    row.express * row.expressCost +
    row.hours * row.premium +
    row.accrual;
  if (
    !Number.isSafeInteger(sales) ||
    !Number.isSafeInteger(cost) ||
    !units ||
    sales - cost !== row.control
  )
    throw Error(row.id + " fails the gross profit control. Reconcile the ledger before reporting.");
  return { ...row, units, sales, cost, gp: sales - cost, margin: (sales - cost) / sales };
}
// Univariate three-nearest-neighbour distance compared with each historic
// observation's leave-one-out distance. A flag is a lead, never a cause.
export function screen(history, values) {
  if (history.length < 5) throw Error("Insufficient comparison periods");
  return values.map((value, j) => {
    const column = history.map((row) => row[j]);
    const distance = (x, points) =>
      points
        .map((y) => Math.abs(x - y))
        .sort((a, b) => a - b)
        .slice(0, 3)
        .reduce((a, b) => a + b, 0) / 3;
    const limit = Math.max(
      ...column.map((x, i) =>
        distance(
          x,
          column.filter((_, k) => k !== i),
        ),
      ),
    );
    const score = distance(value, column);
    return {
      value,
      low: Math.min(...column),
      high: Math.max(...column),
      score,
      limit,
      flag: score > limit,
    };
  });
}
// Sensitivity exercise. Leave the original records and reviewed months intact.
export function investigate(data, route, comparator = "original") {
  if (!["original", "peak"].includes(comparator)) throw Error("Unknown comparison");
  const history = data.history.map(row => [...row]);
  if (comparator === "peak") history[0][2] = 640;
  if (!["same", "other", "pending"].includes(route)) throw Error("Unknown evidence set");
  const [a, b] = data.months.map(month);
  const atOldMix = (b.units * a.gp) / a.units;
  if (!Number.isSafeInteger(atOldMix) || a.price !== b.price || a.hours || a.accrual)
    throw Error("This bridge requires unchanged prices and a clean base month.");
  const oldCost = b.standard * a.standardCost + b.express * a.expressCost;
  const changes = [
    atOldMix - a.gp,
    b.sales - oldCost - atOldMix,
    oldCost - b.standard * b.standardCost - b.express * b.expressCost,
    -b.hours * b.premium,
    -b.accrual,
  ];
  if (a.gp + changes.reduce((x, y) => x + y, 0) !== b.gp) throw Error("Unexplained difference");
  const flags = screen(history, [(100 * b.express) / b.units, b.standardCost, b.hours]);
  const accrual = { ...data.costs };
  const invoice = { ...data.invoice };
  if (route === "other") invoice.work = "WO-888";
  if (route === "pending") invoice.work = null;
  const keys = ["account", "job", "work", "period", "pence", "currency"];
  const same =
    keys.every((k) => accrual[k] && invoice[k] === accrual[k]) &&
    accrual.pence === b.accrual &&
    invoice.inUnitCost === true &&
    accrual.open === true;
  const status = same
    ? "Matched"
    : keys.some((k) => !invoice[k] || !accrual[k])
      ? "Incomplete"
      : "Different records";
  return { a, b, changes, flags, history, comparator, accrual, invoice, same, status, route };
}
export function summary(m, decision) {
  if (!["hold", "propose"].includes(decision)) throw Error("Record the finance decision first.");
  if (decision === "propose" && !m.same) throw Error("A release needs matching evidence.");
  const { a, b, changes } = m;
  const adjustment = decision === "propose" ? b.accrual : 0;
  const gp = b.gp + adjustment;
  const remaining = a.gp + changes.reduce((x, y) => x + y, 0) + adjustment - gp;
  if (remaining !== 0) throw Error("The bridge does not agree");
  return {
    decision,
    adjustment,
    gp,
    margin: gp / b.sales,
    remaining,
    gap: b.sales * a.margin - gp,
  };
}

// Static-volume sensitivity. Round UP to the first whole penny meeting the
// target on the new revenue denominator, not the old sales figure.
export function recovery(m, decision, unitPence, hours) {
  const t = summary(m, decision);
  const { a, b } = m;
  if (
    !Number.isInteger(unitPence) ||
    !Number.isInteger(hours) ||
    unitPence < 0 ||
    hours < 0 ||
    unitPence > b.standardCost - a.standardCost ||
    hours > b.hours
  )
    throw Error("Savings exceed the measured increase.");
  const savings = unitPence * b.standard + hours * b.premium;
  const profit = t.gp + savings;
  const missing = a.gp * b.sales - profit * a.sales;
  const divisor = (a.sales - a.gp) * b.units;
  if (!Number.isSafeInteger(missing) || divisor <= 0 || !Number.isSafeInteger(divisor))
    throw Error("Unsupported target");
  const perUnit = Math.max(0, Math.ceil(missing / divisor));
  const raised = perUnit * b.units;
  return {
    unitPence,
    hours,
    savings,
    profit,
    margin: profit / b.sales,
    gap: Math.max(0, missing / a.sales),
    perUnit,
    raised,
    rate: (profit + raised) / (b.sales + raised),
  };
}
