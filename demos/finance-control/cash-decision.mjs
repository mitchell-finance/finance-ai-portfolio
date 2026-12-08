const el = id => document.getElementById(id);
const gbp = n => new Intl.NumberFormat('en-GB', {
  style: 'currency', currency: 'GBP', maximumFractionDigits: 0
}).format(n);
const sum = values => Object.values(values).reduce((a, b) => a + b, 0);

function render(c) {
  const plan = c.forecast;
  const timing = Number(el('collection').value);
  const buy = el('buy').checked;
  const openingDebt = sum(c.schedules.unpaid_customer_invoices);
  const contractor = Math.round(c.contractor.usd * Number(c.contractor.gbp_per_usd) * 100) / 100;
  const supplierRun = sum(c.schedules.suppliers) + contractor + c.contractor.transfer_fee_gbp;
  let cash = c.bank_statement.closing;
  const weeks = [];
  for (let week = 1; week <= 13; week++) {
    const receipts = plan.weekly_new_collections + (week === timing ? openingDebt : 0);
    let payments = plan.weekly_overheads;
    if (week === 1) payments += supplierRun + (buy ? plan.annual_tool_offer : 0);
    if (plan.payroll_weeks.includes(week)) payments += c.ledger.payroll;
    cash += receipts - payments;
    weeks.push({week, receipts, payments, cash});
  }

  const breach = weeks.find(w => w.cash < plan.floor);
  const low = weeks.reduce((a, b) => a.cash <= b.cash ? a : b);
  el('result').classList.toggle('breach', Boolean(breach));
  el('decision').textContent = breach
    ? (buy ? 'Defer the purchase.' : 'Protect payroll and review collections.')
    : 'The forecast stays above the cash minimum.';
  el('risk').textContent = breach
    ? 'First breach in week ' + breach.week + ': ' + gbp(breach.cash) + ' at close, ' + gbp(plan.floor - breach.cash) + ' below the minimum.'
    : 'All 13 weekly closing balances meet the ' + gbp(plan.floor) + ' minimum.';
  el('lowest').textContent = 'Lowest weekly balance: ' + gbp(low.cash) + ' in week ' + low.week + '.';
  el('rows').replaceChildren(...weeks.map(w => {
    const row = document.createElement('tr');
    row.classList.toggle('low', w.cash < plan.floor);
    for (const value of [w.week, gbp(w.receipts), gbp(w.payments), gbp(w.cash)]) {
      const cell = document.createElement(row.cells.length ? 'td' : 'th');
      if (cell.tagName === 'TH') cell.scope = 'row';
      cell.textContent = value;
      row.append(cell);
    }
    return row;
  }));
}

async function start() {
  const response = await fetch('./november.json');
  if (!response.ok) throw new Error('Forecast unavailable');
  const c = await response.json();
  const select = el('collection');
  for (let w = 1; w <= 13; w++) select.add(new Option('Week ' + w, w));
  select.add(new Option('Unpaid throughout', 0));
  select.value = String(c.forecast.late_week);
  for (const input of [select, el('buy')]) {
    input.disabled = false;
    input.addEventListener('change', () => render(c));
  }
  render(c);
}

start().catch(() => { el('decision').textContent = 'The figures could not load. Refresh the page to retry.'; });
