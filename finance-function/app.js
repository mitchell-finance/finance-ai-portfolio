'use strict';
const q = selector => document.querySelector(selector);
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const gbp = value => new Intl.NumberFormat('en-GB', {style:'currency', currency:'GBP', maximumFractionDigits:0}).format(value);
const short = n => n % 1000 ? gbp(n) : gbp(n/1000) + 'k';
const arrow = '<span aria-hidden="true">→</span>';
const link = (label, attr, cls = 'text') => `<button class="${cls}" ${attr}>${esc(label)} ${arrow}</button>`;
const tag = (label, style='') => `<span class="tag ${style}">${esc(label)}</span>`;
const ids = ['overview','agents','invoices','ai','activity','board'];
const labels = ['Overview','Agents','Invoices','AI lab','Activity','Board report'];
let state, page = 'overview', busy = false;
const icons = {
  overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  agents:'M5 14v-3h14v3M12 11V8M9 2h6v6H9zM2 15h6v6H2zM16 15h6v6h-6z',
  invoices:'M5 2h14v20l-3.5-2-3.5 2-3.5-2L5 22zM9 7h6m-6 4h6m-6 4h3',
  ai:'M10 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9zM19 2v6m-3-3h6m-3 11v5m-2.5-2.5h5',
  activity:'M2 13h5l3-9 4 16 3-10 2 3h3',
  board:'M5 2h10l4 4v16H5zM14 2v5h5M9 17v-3m3 3V9m3 8v-5',
  controller:'M12 2l9 4v5c0 6-5 9-9 11-4-2-9-5-9-11V6zM8 12l3 3 5-6',
  ar:'M2 5h20v14H2zM2 6l10 8L22 6',
  cash:'M2 8l10-6 10 6v1H2zM5 12v6m7-6v6m7-6v6M2 21h20',
  ap:'M2 8h17m-4-4 4 4-4 4m7 4H5l4-4m-4 4 4 4',
  treasury:'M3 20V4m0 16h18M6 15l5-6 4 3 6-8m-6 1 6-1v6',
  commercial:'M4 20V10h3v10zm7 0V3h3v17zm7 0V7h3v13z',
  close:'M4 5h16v16H4zM8 3v5m8-5v5M4 10h16M9 15l2 2 4-4',
  assurance:'M17 17l5 5M18 10A8 8 0 1 1 2 10a8 8 0 0 1 16 0M7 10l2 2 4-4'
};
const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
const agent = id => state.agents.find(a => a.id === id);
const action = id => state.actions.find(a => a.id === id);
const button = (a, cls='primary') => link(a.label, `data-action="${esc(a.id)}" title="${esc(a.hint)}"`, cls);

// The wires and symbols share a coordinate system. Each node opens its source evidence.
function network() {
  const satellites = [
    ['cash','Cash',76,100],['ar','Credit',211,40],['ap','Payables',429,40],['treasury','Treasury',564,100],
    ['assurance','Assurance',76,232],['commercial','Margin',211,290],['close','Close',429,290],['board','Board',564,232]
  ];
  const key = (id,label='Controller') => `data-agent="${id}" tabindex="0" role="button" aria-label="Inspect ${label} · ${esc(agent(id).name)}" class="node ${agent(id).status}"`;
  const wires = satellites.map(([id,,x,y]) => {
    const dx = x-320, dy = y-165;
    const path = Math.abs(dx)>200
      ? `M${x} ${y}h${-Math.sign(dx)*112} L320 165`
      : `M${x} ${y}v${-Math.sign(dy)*70} L320 165`;
    return `<path d="${path}" class="wire"/><path d="${path}" class="signal ${agent(id).status}"/>`;
  }).join('');
  const tile = (w,h,z) => `<g>
    <path d="M-${w} 0v${z}l${w} ${h} ${w} -${h}v-${z}Z" fill="url(#edges)" stroke="#3d88e5"/>
    <path d="M0 -${h}L${w} 0 0 ${h} -${w} 0Z" stroke="#81d7ff" fill="url(#tile)"/>
  </g>`;
  return `<svg class="network" viewBox="0 0 640 350" aria-label="Nine finance agents. Select one to inspect its work." role="group">
    <defs>
      <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#278aff"/><stop offset="1" stop-color="#051935"/></linearGradient>
      <linearGradient id="edges"><stop stop-color="#063971"/><stop offset=".5" stop-color="#135cde"/><stop offset=".505" stop-color="#051e57"/><stop offset="1" stop-color="#0a327b"/></linearGradient>
      <pattern id="grid" width="60" height="30" patternUnits="userSpaceOnUse"><path d="M0 15L30 0 60 15 30 30Z" fill="none" stroke="#5191e5" opacity=".22" stroke-width=".75"/></pattern>
      <radialGradient id="fade"><stop offset=".4" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
      <mask id="mesh"><ellipse cx="320" cy="173" rx="409" ry="214" fill="url(#fade)"/></mask>
    </defs>
    <rect width="640" height="350" fill="url(#grid)" mask="url(#mesh)"/>
    ${wires}
    <g ${key('controller')} transform="translate(320,156)">
      <g transform="translate(0,19)">${tile(86,43,8)}</g>
      <g transform="translate(0,5)">${tile(86,43,8)}</g>
      <g class="core">${tile(86,43,8)}
        <g transform="matrix(1.28 -.64 1.28 .64 -43.5 1.25)">
          <path fill="#9feaff" d="M1 29V3h7v26zM13 29V11h7v18z"/>
          <path fill="#fff" d="M25 29V3h10v7h-3v19z"/>
        </g>
      </g>
      <text y="94">Controller</text>
    </g>
    ${satellites.map(([id,name,x,y])=>`<g ${key(id,name)} transform="translate(${x},${y})">
      ${tile(42,21,7)}
      <g transform="translate(-13,-20) scale(1.08)" class="glyph"><path d="${icons[id]}"/></g>
      <circle class="pin" cx="32" cy="-15" r="5"/>
      <text y="51">${name}</text>
    </g>`).join('')}
  </svg>`;
}
const viewButton = (id,label) => link(label, `data-page="${id}"`);
function hero() {
  const s = state;
  const done = s.phase === 'reported';
  const choices = s.actions.filter(a => !['hold','reset'].includes(a.id));
  const next = choices[0];
  const stage = {morning:'Start here', review:'Check the list', approved:'Test the approval', revised:'Review the change',lost:'Trace the tasks',confirmed:'Reconcile the ledger',reported:'Report ready'}[s.phase];
  const time = s.audit.at(-1)?.time || '08:30';
  return `<div class="wrap split">
    <div class="prompt">
      <div class="eyebrow"><span class="light"></span> ${esc(stage)} <span class="separator">/</span> Mon 28 Jun · ${esc(time)}</div>
      <h1 tabindex="-1">${esc(s.headline)}</h1>
      <p>${esc(s.summary)}</p>
      ${action('approve') ? `<div class="batch">${s.records.map((r,i)=>r.status==='Review'?`<button data-record="${i}">${esc(r.company)} · ${short(r.balance)}</button>`:'').join('')}</div>` : ''}
      <div class="row">
        ${done ? link('Open board report','data-page="board"','primary') : ''}
        ${choices.map((a,i)=>button(a, i || done ? 'secondary' : 'primary')).join('')}
        ${s.phase==='morning'?viewButton('ai','Test the AI'):''}
        ${s.phase==='lost'?viewButton('activity','See the CRM records'):''}
      </div>
      ${next && !done ? `<p class="hint">${s.phase==='morning'?'4-minute simulation · Select any agent to inspect its work.':esc(next.hint)}</p>` : ''}
    </div>
    <div class="diagram">${network()}<button class="motion" aria-label="Pause data flow" aria-pressed="${document.body.classList.contains('paused')}" data-motion></button></div>
  </div>`;
}
function nav() {
  return ids.map((id,i) => `<button data-page="${id}" ${page===id?'aria-current="page"':''}>
    ${icon(id)}${labels[i]}${id==='agents'?'<span class="count">9</span>':''}</button>`).join('');
}
const treasuryLink = '<a href="/treasury.html">Stress-test Friday’s cash →</a>';
function cashChart() {
  const points = state.forecast;
  const floor = 100000;
  const max = Math.max(...points.map(p=>p.value), floor) * 1.16;
  const x = i => 38 + i * 106, y = v => (142 - 124 * v / max).toFixed(2);
  const line = points.map((p,i) => `${x(i)},${y(p.value)}`).join(' ');
  const low = points.reduce((a,b)=>a.value<=b.value?a:b);
  return `<section class="panel forecast">
    <div class="title"><h2>Bank forecast</h2>${tag(low.value<floor?'Below floor':'Above floor',low.value<floor?'amber':'green')}</div>
    <p class="muted">Closing cash · Monday to Friday</p>
    <svg viewBox="0 0 500 180" role="img" aria-label="${esc(points.map(p=>p.label+' '+gbp(p.value)).join(', '))}. Minimum reserve £100,000.">
      <defs><linearGradient id="cash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#39b6ff" stop-opacity=".42"/><stop offset="1" stop-color="#166fff" stop-opacity=".04"/></linearGradient></defs>
      ${points.map((p,i)=>`<path d="M${x(i)} 20 V142" stroke="#253e5c"/>`).join('')}
      <polygon fill="url(#cash)" points="38,142 ${line} 462,142"/>
      <polyline fill="none" stroke="#54cbff" stroke-width="3" stroke-linejoin="round" points="${line}"/>
      <path stroke="#fbd08f" stroke-dasharray="5 5" d="M14 ${y(floor)}H486"/>
      ${points.map((p,i)=>`<g transform="translate(${x(i)},0)">
        <circle cy="${y(p.value)}" r="5" stroke="#0b203b" stroke-width="2" fill="${p.value<floor?'#ffc176':'#84e7ff'}"/>
        <text y="${y(p.value)-14}" fill="#fff">${short(p.value)}</text>
        <text y="168" fill="#b5cce3">${esc(p.label.slice(0,3))}</text>
      </g>`).join('')}
    </svg>
    <p><span class="rule"></span> £100k floor · ${short(Math.abs(low.value-floor))} ${low.value<floor?'shortfall':'headroom'} on ${esc(low.label)}</p>
    <div class="row">${treasuryLink}${link('See figures','data-agent="treasury"')}</div>
  </section>`;
}
function overview(){
  const m = state.metrics;
  const total = m.cash + m.receivables;
  const parts = [['Cash received',m.cash,'cash'],['On hold',m.held,'ar'],['For review',m.review,'controller']];
  const hold = action('hold');
  return `<div class="double">
    <section class="panel position">
      <div class="title"><h2>Invoice position</h2>${viewButton('invoices','See invoices')}</div>
      <p class="muted">${state.records.length} invoices · ${gbp(total)} issued</p>
      <div class="headline-amount">${gbp(m.receivables)} <small>outstanding</small></div>
      <div class="stack" aria-hidden="true">${parts.map(([,amount])=>`<span style="width:${amount*100/total}%"></span>`).join('')}</div>
      <div class="legend">${parts.map(([label,value,id])=>`<button data-agent="${id}"><span>${label}</span><strong>${gbp(value)}</strong></button>`).join('')}</div>
      <p class="footnote">${state.phase==='lost'?'CRM confirmation pending':m.tasks+' confirmed CRM tasks'} · ${viewButton('activity','See activity')}</p>
    </section>
    ${cashChart()}
  </div>
  <div class="strip">
    <div>${icon('ap')}<strong>Supplier payment</strong></div><p>${state.source.payables.quarantined?'Bank change rejected. The £48,000 payment remains blocked pending a callback.':esc(agent('ap').summary)}</p>
    ${link(hold?'Review £48,000':'Inspect payment','data-agent="ap"','secondary')}
  </div>
  <div class="title heading"><h2>Inside the finance team</h2>${viewButton('agents','All nine agents')}</div>
  <div class="cards">${['ar','commercial','close'].map(id=>agentCard(agent(id))).join('')}</div>
  ${checklist()}
  <div class="row">${viewButton('activity','Follow the audit trail')}${viewButton('ai','Test an inbox message')}</div>`;
}
function agentCard(a) {
  return `<button class="panel agent" data-agent="${a.id}">
    <span class="title">${icon(a.id)}${tag(a.status,a.status)}</span>
    <span class="name">${esc(a.name)}</span>
    <strong>${esc(a.title)}</strong>
    <span class="muted">${esc(a.summary)}</span>
    <span class="more">View evidence ${arrow}</span>
  </button>`;
}
function head(title,copy){
  return `<div class="inner"><div class="row"><button class="text" data-page="overview">← Overview</button><span class="muted">AI finance operations</span></div>
    <h1 tabindex="-1">${esc(title)}</h1><p>${esc(copy)}</p></div>`;
}
function agents() {
  return head('Nine agents, one set of accounts','Select a role to see its sources, method and findings. The inbox uses a text model and Treasury can test a payment prediction. The other agents apply rules and calculations. You make the decisions.')+
    `<div class="cards">${state.agents.map(agentCard).join('')}</div>`;
}
function checklist() {
  return `<section class="panel checks"><h2>Control checks</h2>
    ${state.checks.map(c=>`<div><strong>${esc(c.label)}</strong><span class="muted">${esc(c.detail)}</span>${c.passed?tag('Passed','green'):tag('Review','amber')}</div>`).join('')}
  </section>`;
}
function agentInfo(a) {
  return `<div class="eyebrow">${icon(a.id)} ${esc(a.name)}</div>
    <h2 id="dialog-title">${esc(a.title)}</h2>
    <p>${esc(a.summary)}</p>
    <dl>${a.evidence.map(e=>`<div><dt>${esc(e.label)}</dt><dd>${esc(e.value)}</dd></div>`).join('')}</dl>
    <h3>How it works</h3><p>${esc(a.method)}</p>
    <div class="finding">${esc(a.finding)}</div>
    ${a.id==='ap' && action('hold') ? `<p>${esc(action('hold').hint)}</p>${button(action('hold'))}` : ''}
    ${a.id==='ar'?viewButton('ai','Test the model'):a.id==='treasury'?treasuryLink:a.id==='board'?viewButton('board','View board report'):viewButton('invoices','Inspect the invoices')}`;
}
function invoices() {
  return head('Invoice register','Check each balance against its company and source record. Matching invoice numbers can belong to different companies.')+
    `<section class="panel register">
      <div class="title"><h2>${state.records.length} invoices</h2><strong>${gbp(state.metrics.receivables)} open</strong></div>
      <div class="fields columns"><span>Company / Account</span><span>Invoice value</span><span>Outstanding</span><span>Decision</span></div>
      ${state.records.map((r,i)=>`<button class="fields" data-record="${i}">
        <span><strong>${esc(r.company)} · ${esc(r.name)}</strong><small>${esc(r.id)}</small></span>
        <span>${gbp(r.amount)}</span><span>${gbp(r.balance)}</span>
        <span class="more">${esc(r.status)} ${arrow}</span></button>`).join('')}
    </section>${checklist()}`;
}
function recordInfo(record) {
  const msg = state.ai.messages.find(m=>m.id===record.id);
  return `<div class="eyebrow">${esc(record.company)} / ${esc(record.id)}</div>
    <h2 id="dialog-title">${esc(record.name)}</h2>
    <dl>${[['Issued',record.amount],['Allocated',record.amount-record.balance],['Outstanding',record.balance]].map(([label,n])=>`<div><dt>${label}</dt><dd>${gbp(n)}</dd></div>`).join('')}</dl>
    <p>${esc(record.bank || 'No allocated receipt')} · ${record.days?record.days+' days overdue':'Not overdue'}</p>
    <h3>${esc(record.status)}</h3><p>${esc(record.reason)}</p>
    ${msg ? `<h3>Inbox evidence</h3><blockquote>${esc(msg.text)}</blockquote>${prediction(msg)}${viewButton('ai','Test a different message')}`:''}`;
}
function prediction(m){
  return `<div class="result">
    <div><small>Model prediction</small><strong>${esc(m.label)}</strong></div>${arrow}
    <div><small>After checks</small><strong>${esc(m.decision)}</strong></div>
  </div><p>${esc(m.reason)}</p>
  <p class="muted">Words recognised · ${esc(m.terms.join(', ') || 'None')}</p>`;
}
const examples = ['Please send a statement', 'Please send a statement but we dispute the delivery charge', 'Do not send another statement'];
function ai(){
  const a = state.ai, e = a.evaluation;
  return head('Can you catch the mistake?',a.summary)+
    `<div class="double lab">
      <section class="panel"><div class="title"><h2>Test the inbox</h2>${tag(a.mode,'ready')}</div>
        <p>Try changing a single phrase. This test reads the text alone and leaves the invoice list untouched.</p>
        <div class="row">${['Statement','Add a dispute','Refusal'].map((label,i)=>`<button data-example="${i}" class="secondary">${label}</button>`).join('')}</div>
        <form id="classify">
          <label for="challenge">Fictional customer message</label>
          <textarea id="challenge" name="text" rows="3" maxlength="500" required aria-describedby="privacy">${esc(examples[1])}</textarea>
          <small id="privacy">Use invented details only. The local server runs the model.</small>
          <button type="submit" class="primary">Run model ${arrow}</button>
        </form>
        <div id="answer" role="status"></div>
      </section>
      <section class="panel"><h2>Where the model fails</h2>
        <p>${e.correct} of ${e.total} fictional replies matched the expected label. How often would a risky message enter the document queue?</p>
        <div class="result"><div><small>Model alone</small><strong>${e.baseline}</strong></div>${arrow}<div><small>With rules</small><strong>${e.missed}</strong></div></div>
        <p>${e.held} messages were held for review, including ${e.unnecessaryHolds} genuine document requests.</p>
        <details><summary>Model and test design</summary><p>${esc(a.method)}</p>
          <dl>${e.classes.map(c=>`<div><dt>${esc(c.label)}</dt><dd>${c.correct} / ${c.total} correct</dd></div>`).join('')}</dl>
        </details>
        <p class="muted">The rules target these known risks. A new sample from a real inbox could give different results.</p>
        <a href="/api/evaluation" download="model-checks.json">Download model tests · JSON ↓</a>
      </section>
    </div><div class="title heading"><h2>Messages behind the invoices</h2>${viewButton('invoices','See invoices')}</div>
    <div class="panel">${a.messages.map(m=>`<details><summary>${esc(m.id)} · “${esc(m.text)}”</summary>${prediction(m)}</details>`).join('')}</div>`;
}
function integration(){
  const {attempts,tasks,confirmed} = state.integration;
  return `<section class="panel integration"><div class="title"><h2>CRM readback</h2>${confirmed?tag('Confirmed','green'):tag(attempts.length?'Unconfirmed':'No writes','amber')}</div>
    <p>The finance service calls a second local application over HTTP. Its separate database can save a task even if the connection drops before Finance gets a reply.</p>
    ${attempts.length?`<h3>Transfer attempts</h3><dl>${attempts.map(a=>`<div><dt>${esc(a.id)} · ${esc(a.action)}<small>${a.count} tasks · ${gbp(a.amount)}</small></dt><dd>${esc(a.outcome)}</dd></div>`).join('')}</dl>`:''}
    <h3>${tasks.length} saved · ${gbp(tasks.reduce((n,t)=>n+t.amount,0))}</h3>
    <dl>${tasks.map(t=>`<div><dt>${esc(t.key)} · v${t.revision}</dt><dd>${gbp(t.amount)}</dd></div>`).join('')}</dl>
    <a href="/api/export" download="finance-evidence.json">Download evidence · JSON ↓</a>
  </section>`;
}
function activity(){
  return head('Activity and recovery','Follow each decision from the finance team to the customer relationship management system (CRM). The clock shows the fictional working day.')+
    `<div class="double lab"><section class="panel log"><h2>Decision history</h2>
      <ol>${state.audit.map(a=>`<li><span>${esc(a.time)}</span><div><strong>${esc(a.actor)}</strong><p>${esc(a.event)}</p></div></li>`).join('')}</ol>
    </section>${integration()}</div>${checklist()}`;
}
function board(){
  const prepare=action('report');
  if(state.phase==='confirmed' && prepare) return head('Ready to prepare the board report', 'The CRM matches the approved list. Prepare the report to see the cash forecast, outstanding balances and decisions for the board.')+
    `<div class="row">${button(prepare)}${viewButton('activity','See the evidence')}</div>${checklist()}`;
  if(state.phase!=='reported') return head('Board report on hold','Check the list, approve the current balances and confirm every saved task before preparing the report.')+
    `<div class="row">${link('Continue the review','data-page="overview"','primary')}${viewButton('activity','See the evidence')}</div>${checklist()}`;
  return `<article class="paper">
    <div class="eyebrow">Mitchell Finance / Fictional group · 28 June 2027</div>
    <h1 tabindex="-1">Board update</h1>
    <div class="row"><button class="primary" data-print>Print or save PDF</button><a href="/api/export" download="finance-evidence.json">Download evidence · JSON ↓</a></div>
    <div class="numbers">${[['Receipts','cash'],['Outstanding','receivables'],['For staff review','review'],['On hold','held']].map(([label,id])=>`<div><small>${label}</small><strong>${gbp(state.metrics[id])}</strong></div>`).join('')}</div>
    ${state.report.map((r,i)=>{
      const id=['cash','treasury','ap','commercial','close'][i];
      return `<section><div class="title"><h2>${esc(r.title)}</h2>${id?link(agent(id).name+' evidence','data-agent="'+id+'"'):''}</div><p>${esc(r.text)}</p></section>`;
    }).join('')}
    <small>Internal simulation · No customer contacted. A review task is not a receipt or permission to collect.</small>
  </article><div class="row">${treasuryLink}${viewButton('activity','Inspect the saved tasks')}${viewButton('invoices','Trace invoice balances')}</div>`;
}
function guide(){
  return `<div class="eyebrow">Four-minute demonstration</div><h2 id="dialog-title">You lead Finance.</h2>
    <p>Decide which outstanding invoices need a member of staff to investigate. The group and all its records are fictional.</p>
    <ol><li>Run the review. Check why the same invoice reference appears in two companies.</li>
      <li>Approve the internal tasks. Add a late receipt and see why the old approval expires.</li>
      <li>Approve the revised list. Simulate a lost reply and inspect Activity before recovering the tasks.</li>
      <li>Retry the batch. Check that the count stays the same, then prepare your board report.</li>
    </ol>
    <p>Inspect any agent for its evidence. You can also test a customer reply in the AI lab or investigate the supplier’s changed bank details.</p>
    <details><summary>What runs here?</summary>
      <p>A local classifier reads customer messages. A second model tests the Friday cash assumption in Treasury. The balances and approvals use explicit rules. The finance application and a local CRM exchange records over HTTP and store them separately in SQLite.</p>
      <p>Refresh to resume this session. Restart opens a new exercise. These approvals simulate one user’s decisions. No client systems are connected.</p>
    </details>
    ${link('Go to overview','data-page="overview"','primary')}`;
}
function modal(html){
  q('#detail').innerHTML = html;
  q('dialog').showModal();
  q('dialog').scrollTop = 0;
}
function render(target,focus=true){
  page = target;
  q('#hero').hidden = page!=='overview';
  q('#hero').innerHTML = page==='overview'?hero():'';
  q('#nav').innerHTML = nav();
  q('#content').innerHTML = ({overview,agents,invoices,ai,activity,board})[page]();
  if(focus) {
    window.scrollTo(0,0);
    q('h1').focus({preventScroll:true});
  }
}
async function api(url,data) {
  const options = data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{};
  const response = await fetch('/api/'+url,options);
  const json=await response.json();
  if(!response.ok || json.error) throw new Error(json.error || 'The service did not respond.');
  return json;
}
async function load(id) {
  if (busy) return;
  busy = true;
  q('#error').innerHTML = '';
  q('main').setAttribute('aria-busy','true');
  try {
    state = id ? await api('action',{action:id,revision:state.revision}) : await api('state');
    render(id==='report' && page==='board' && state.phase==='reported' ? 'board' : 'overview', !!id);
    if(id==='hold') q('.prompt').insertAdjacentHTML('beforeend','<p class="ack">£48,000 remains blocked. Independent callback requested.</p>');
    q('#notice').textContent = state.audit.at(-1)?.event || state.headline;
  } catch (err) {
    q('#error').innerHTML = `<div class="finding">${esc(err.message)} <button class="text" data-reload>Reload the latest review</button></div>`;
    q('#error').scrollIntoView({block:'center'});
  } finally {
    busy = false;
    q('main').removeAttribute('aria-busy');
  }
}
document.addEventListener('click',event=>{
  const el = event.target.closest('button, [data-agent]');
  if (!el || busy) return;
  const d = el.dataset;
  if ('reload' in d) return load();
  if(!state) return;
  if(d.page || d.action) q('dialog').close();
  if(d.page) render(d.page);
  else if('motion' in d) el.setAttribute('aria-pressed',String(document.body.classList.toggle('paused')));
  else if(d.action) load(d.action);
  else if(d.agent) modal(agentInfo(agent(d.agent)));
  else if(d.record) modal(recordInfo(state.records[Number(d.record)]));
  else if('info' in d) modal(guide());
  else if('print' in d) window.print();
  else if('reset' in d) modal(`<h2 id="dialog-title">Restart the exercise?</h2><p>This clears the current decisions and starts a new fictional morning.</p><div class="row"><button class="primary" data-action="reset">Restart exercise</button><button class="secondary" data-cancel>Keep working</button></div>`);
  else if('cancel' in d) q('dialog').close();
  else if('example' in d){
    q('#challenge').value=examples[Number(d.example)];
    q('#challenge').dispatchEvent(new Event('input',{bubbles:true}));
    q('#challenge').focus();
  }
});
document.addEventListener('keydown',event=>{
  if(event.target.matches('g[data-agent]') && ['Enter',' '].includes(event.key)){
    event.preventDefault();
    modal(agentInfo(agent(event.target.dataset.agent)));
  }
});
document.addEventListener('input',e=>{if(e.target.id==='challenge') q('#answer').innerHTML=''});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='classify') return;
  event.preventDefault();
  const answer=q('#answer'), input=q('#challenge'), text=input.value.trim();
  if(!text){answer.textContent='Enter a fictional message first.';return;}
  answer.textContent='Reading the message…';
  try {
    const result = await api('classify',{text});
    if(input.value.trim()===text){
      answer.innerHTML=prediction(result);
      answer.scrollIntoView({block:'nearest'});
    }
  } catch(e){answer.textContent=e.message;}
});
load();
