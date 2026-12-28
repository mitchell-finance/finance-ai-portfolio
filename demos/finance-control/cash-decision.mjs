import {project} from "./projection.mjs";
const el = id => document.getElementById(id);
const gbp = n => new Intl.NumberFormat('en-GB', {
  style: 'currency', currency: 'GBP', maximumFractionDigits: 0
}).format(n);
function render(c) {
  const plan = c.forecast;
  const timing = Number(el('collection').value);
  const buy = el('buy').checked;
  const {weeks,profit,draft,fee,contractor,deferred,supplierRun,low,breach} = project(c,timing,buy);
  const alternate = project(c,timing,!buy);
  const proposal = el('issued');
  proposal.hidden=true;
  proposal.textContent='';
  const close = c.month + ' · Draft ' + gbp(draft) + ' less ' + gbp(deferred) + ' deferred revenue, ' +
    gbp(contractor) + ' contractor cost and ' + gbp(fee) + ' bank fee gives ' + gbp(profit) + ' operating result.';
  const link = gbp(c.ledger.bank) + ' ledger less the bank fee gives ' + gbp(c.bank_statement.closing) +
    ' opening cash. The ' + gbp(supplierRun) + ' first supplier run includes the contractor and transfer fee.';
  const other = (buy ? 'Defer instead' : 'Buy instead') + ' · Lowest cash ' + gbp(alternate.low.cash) +
    ' in week ' + alternate.low.week + (alternate.breach ? '. Below the floor.' : '. Floor protected.');
  el('compare').textContent=other;
  el('close').textContent=close+' '+link;
  el('issue').disabled=false;
  el('issue').onclick=()=>{
    proposal.textContent=[
      'Director’s decision · Fictional case',
      close,link,
      (timing ? 'Opening invoices collected in week '+timing : 'Opening invoices unpaid') +
        ' · '+(buy ? 'Buy in week one' : 'Defer the purchase'),
      el('decision').textContent,el('risk').textContent,el('lowest').textContent,other,
      'Controller · confirm cleared funds and daily payroll timing. Founder · authorise spending only after the check.',
      'Weekly balances do not guarantee funds at the time of payment.',
    ].join('\n\n');
    proposal.hidden=false;
    proposal.focus();
  };
  const base = 215;
  const maxCash = Math.max(80000,...weeks.map(w=>w.cash));
  const y = value => base - value / maxCash * 190;
  const x = index => 51 + index * 54;
  const points = weeks.map((w,i)=>x(i)+','+y(w.cash)).join(' ');
  const dots = weeks.map((w,i)=>
    '<circle cx="'+x(i)+'" cy="'+y(w.cash)+'" r="5" fill="'+(w.cash<plan.floor?'#bd4429':'#174cc2')+'"><title>Week '+w.week+' · '+gbp(w.cash)+'</title></circle>'+
    '<text x="'+x(i)+'" y="244" text-anchor="middle">'+w.week+'</text>').join('');
  el('trend').innerHTML='<figcaption>Closing cash by week · Red dots fall below the £30,000 minimum</figcaption>'+
    '<svg viewBox="0 0 735 255" aria-hidden="true" fill="#53647b" font-size="17">'+
    '<path d="M40 '+base+'H716" stroke="#aebed2"/><path d="M40 '+y(plan.floor)+'H716" stroke="#ad3a23" stroke-dasharray="6 4"/>'+
    '<text x="0" y="'+(y(plan.floor)-7)+'">30k</text><text x="0" y="'+base+'">£0</text>'+
    '<polyline points="'+points+'" stroke="#174cc2" stroke-width="3" fill="none"/>'+dots+'</svg>';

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
