const sum = values => Object.values(values).reduce((a, b) => a + b, 0);

export function project(c,timing,buy) {
  if (!Number.isInteger(timing) || timing < 0 || timing > 13) throw Error("Unknown collection week");
  const plan = c.forecast;
  const openingDebt = sum(c.schedules.unpaid_customer_invoices);
  const contractor = Math.round(c.contractor.usd * Number(c.contractor.gbp_per_usd) * 100) / 100;
  const supplierRun = sum(c.schedules.suppliers) + contractor + c.contractor.transfer_fee_gbp;
  const fee = c.bank_statement.unposted_fee;
  const invoice = c.annual_subscription;
  const deferred = invoice.value * (invoice.months - invoice.months_delivered) / invoice.months;
  const draft = -c.ledger.revenue - c.ledger.payroll - c.ledger.operating_cost;
  const profit = draft - deferred - fee - contractor;
  let cash = c.bank_statement.closing;
  if (c.ledger.bank - fee !== cash || c.ledger.receivables !== openingDebt)
    throw Error("Bank or customer schedule does not reconcile");
  const weeks = [];
  for (let week = 1; week <= 13; week++) {
    const receipts = plan.weekly_new_collections + (week === timing ? openingDebt : 0);
    let payments = plan.weekly_overheads;
    if (week === 1) payments += supplierRun + (buy ? plan.annual_tool_offer : 0);
    if (plan.payroll_weeks.includes(week)) payments += c.ledger.payroll;
    cash += receipts - payments;
    weeks.push({week, receipts, payments, cash});
  }
  return {weeks, profit, draft, fee, contractor, deferred, supplierRun,
    low: weeks.reduce((a,b) => a.cash <= b.cash ? a : b),
    breach: weeks.find(w => w.cash < plan.floor)};
}
