'use strict';
(() => {
const sel=s=>document.querySelector(s);
const main=sel('#main'), err=sel('#errors');
const fmt=(v,d=0)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:d}).format(v);
const gbp=n=>n<0?'−£'+fmt(-n):'£'+fmt(n);
const pct=n=>fmt(n,1)+'%';
const hours=n=>fmt(n,1)+' h';
const colour=n=>n<0?'warn':'good';
const table=(heads,rows)=>'<div class="wide" tabindex="0"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr'+(row[0][0]==='*'?' class="total"':'')+'>'+row.map((v,i)=>'<td>'+(i?v:v.replace(/^\*/,''))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const detail=(title,text,open=false)=>'<details class="decision" '+(open?'open':'')+'><summary>'+title+'</summary>'+text+'</details>';
const tile=(label,n,note,cls='')=>'<div class="tile"><small>'+label+'</small><strong class="num '+cls+'">'+n+'</strong><small>'+note+'</small></div>';
const action=(name,txt,primary=false)=>'<button class="'+(primary?'primary':'secondary')+'" data-do="'+name+'">'+txt+'</button>';
const block=(label,title,copy,actions='')=>`<div class="intro"><div class="eyebrow">Fictional group &nbsp; / &nbsp; ${label}</div><h1>${title}</h1><p>${copy}</p>${actions?'<div class="row no-print">'+actions+'</div>':''}</div>`;
let state,busy=false;
const tab=()=>['crisis','return'].includes(location.hash.slice(1))?location.hash.slice(1):'board';
function scenarioSummary(){
 const a=state.inputs;
 return [a.late&&'North pays 30 days late',a.early&&'£120,000 paid early',a.lost&&'£80,000 deposit lost',a.tax&&gbp(a.tax)+' extra tax',a.wage&&a.wage+'% higher payroll',a.cut&&gbp(a.cut)+' facility withdrawn'].filter(Boolean).join(' · ')||'No changes to the seven-day plan';
}
function chart(){
 const c=state.cash,all=c.rows.flatMap(d=>[d.base,d.value]), min=Math.min(0,...all),max=Math.max(c.floor,...all);
 const x=i=>68+i*91, y=v=>211-(v-min)/(max-min)*169;
 const path=k=>c.rows.map((r,i)=>(i?'L':'M')+x(i)+' '+y(r[k])).join(' ');
 const ticks=[max,...(min<0?[0,min]:[0])].filter(v=>Math.abs(y(v)-y(c.floor))>18);
 return `<div class="legend"><span>Original plan</span><span>Scenario</span><span>Cash floor</span></div>
 <div class="chart"><svg viewBox="0 0 650 260" role="img" aria-label="Bank forecast. Lowest balance ${gbp(c.low)} on ${c.date}. Daily figures follow.">
 <defs><linearGradient id="fillCash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#149ddb" stop-opacity=".38"/><stop offset="1" stop-color="#149ddb" stop-opacity=".015"/></linearGradient></defs>
 ${ticks.map(v=>`<path d="M57 ${y(v)}H629" class="strike"/><text x="48" y="${y(v)+5}" text-anchor="end">${fmt(v/1000,1)}k</text>`).join('')}
 <path d="${path('value')} V220 H68Z" fill="url(#fillCash)"/>
 <path d="M57 ${y(c.floor)}H629" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="6 5"/><text x="48" y="${y(c.floor)+5}" text-anchor="end">100k</text>
 <path d="${path('base')}" fill="none" stroke="var(--cyan)" stroke-width="4"/>
 <path d="${path('value')}" fill="none" stroke="var(--good)" stroke-width="3" stroke-dasharray="7 4"/>
 ${c.rows.map((r,i)=>`<g><circle cx="${x(i)}" cy="${y(r.base)}" r="4.8" fill="var(--cyan)"/><rect x="${x(i)-4}" y="${y(r.value)-4}" width="8" height="8" fill="${r.gap?'var(--warn)':'var(--good)'}" transform="rotate(45 ${x(i)} ${y(r.value)})"/>
 <text x="${x(i)}" y="245" text-anchor="middle">${r.date}</text></g>`).join('')}
 <text class="focus" x="614" text-anchor="end" y="20">Low · ${gbp(c.low)} on ${c.date}</text></svg></div>`;
}
function cashTrace(){
 const c=state.cash;
 return table(['Day','Item','Plan','Change','Scenario'],c.rows.map(r=>[r.date,r.name,gbp(r.movement),gbp(r.delta),gbp(r.value)]))+
 `<p>Start at ${gbp(c.opening)}. Add the planned movement and change on each day to get the scenario closing balance. No borrowing is included.</p>`+
 c.rows.map(r=>`<p><strong>${r.date} · ${r.ref}</strong> &nbsp;${r.note}</p>`).join('');
}
function field(k,name){
 const [_,min,max]=state.fields[k];
 return `<label class="field">${name}<input id="f-${k}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" name="${k}" required value="${state.inputs[k]}"></label>`;
}
function toggle(k,label,note){
 return `<div class="line"><label class="toggle"><input name="${k}" type="checkbox" ${state.inputs[k]?'checked':''}><span><strong>${label}</strong><small>${note}</small></span></label></div>`;
}
function submit(){return `<div class="controls"><button type="submit" class="primary">Calculate changes →</button><button type="button" data-do="reset">Reset these inputs</button></div><small class="hint" id="dirty">Saved in this exercise. Use fictional figures only.</small>`}
function crisis(){
 const c=state.cash;
 return block('Treasury &nbsp; / &nbsp; 28 June – 6 July','When would we run short?','Move a payment, lose a contract or cut the credit line. See which day needs cover, then take the decision to the board.')+
 `<div class="grid"><div><section class="panel" id="result" tabindex="-1">
 <div class="split"><h2>Closing bank balance</h2><span class="tag ${c.cover?'warn':'good'}">${c.cover?'Reserve at risk':'Above reserve'}</span></div>
 <p>${scenarioSummary()}</p>
 ${chart()}
 <div class="three">${tile('Low point',gbp(c.low),c.date,c.low<c.floor?'warn':'good')+tile('Cover needed',gbp(c.cover),'To retain £100k')+tile('Still to find',gbp(c.short),'After facility',c.short?'warn':'good')}</div>
 <div class="insight ${!c.cover?'clear':''}"><div class="eyebrow">Decision for Treasury</div><h2>${c.decision}</h2><p>${c.explanation} The undrawn facility is ${gbp(c.line)}. Check the lender’s terms before relying on it.</p></div>
 <div class="row"><a href="#board">Take this to the board →</a><a href="/treasury.html">Test the customer’s promise →</a></div>
 ${detail('Check every cash movement',cashTrace())}
 </section></div>
 <form id="settings" class="panel settings">
 <h2>What changes?</h2>
 <div class="chipbar"><button type="button" data-do="squeeze">Customer delay + early payment</button><button type="button" data-do="severe">Combine all six</button></div>
 <fieldset>
 ${toggle('late','North pays 30 days late','The £135,000 promise moves beyond 6 July.')}
 ${toggle('early','A supplier demands £120,000 early','Move the 6 July instalment to 30 June.')}
 ${toggle('lost','A customer cancels the order','Remove the £80,000 deposit due on 5 July.')}
 ${field('tax','Extra tax due on 1 July (£)')+field('wage','Payroll increase (%)')+field('cut','Cut to £80k credit line (£)')}
 ${submit()}</fieldset>
 </form></div>
 <p>Monday to Friday comes from the invoice exercise. The £80,000 facility, deposit and July instalment are illustrative planning inputs. The £48,000 bill with disputed bank details stays blocked. This cash test never changes the June accounts.</p>`;
}
function investment(){
 const r=state.returnCase,a=state.inputs;
 const pay=r.months===null?'No payback':r.months===0?'Immediate':fmt(r.months)+' months';
 const max=Math.max(r.before,r.after,1);
 return block('Investment decision','Would automation pay for itself?','Estimate the workload before and after review. Only overtime you can remove and software you can retire count as cash savings.')+
 `<div class="grid">
 <section class="panel" id="result" tabindex="-1">
 <div class="eyebrow">Pilot economics &nbsp; / &nbsp; ${fmt(a.vol)} invoices a month</div>
 <h2>${r.warning?'Check the workload before deciding':r.net<=0?'The proposal needs a different cost base.':r.year<0?'Allow more than a year to recover the cost.':'The first year covers the initial outlay.'}</h2>
 ${r.warning?`<p class="warn">${r.warning}</p>`:''}
 <div class="two">${tile('First-year cash',gbp(r.year),'After setup',colour(r.year))+tile('Payback',pay,'Full months of net savings')+tile('Net monthly cash',gbp(r.net),'After operating costs',colour(r.net))+tile('Staff time available',hours(r.freed),'After removing overtime',colour(r.freed))}</div>
 <h3>Workload per month</h3>
 ${[['Today',r.before,'#589dff'],['After automation',r.after,'#69efce']].map(([label,v,col])=>`<div class="line"><div class="pair">${label}<strong>${hours(v)}</strong></div><div class="rail"><i style="--w:${v*100/max}%;--c:${col}"></i></div></div>`).join('')}
 <p>${hours(r.hours)} released in total. Removing ${hours(r.avoidable)} of overtime saves ${gbp(r.gross)} each month. The remaining time has a salary equivalent of ${gbp(r.capacity)}. This is excluded from cash savings.</p>
 <h3>What could change the decision?</h3>
 ${table(['Assumption','Monthly net','Year one'],r.scenarios.map(s=>[s.name,gbp(s.net),gbp(s.year)]))}
 ${detail('Check the calculation',`<p>Monthly hours = volume × (minutes per item + error rate × rework minutes) ÷ 60. One team member provides 140 productive hours a month, or ${fmt(r.available)} across this team. Salary is the annual employment cost per person.</p>
 <p>Overtime removed is capped at hours released. Monthly net cash = ${gbp(r.gross)} of overtime + ${gbp(a.current)} of retired software − ${gbp(a.future)} for the new service. Year one deducts ${gbp(a.setup)} upfront. ${r.roi===null?'There is no initial outlay to use as a return denominator.':'Year-one net cash divided by the initial outlay is '+pct(r.roi)+'.'}</p>
 <p>Calculations use full precision and display rounded values. This model assumes immediate full adoption and a constant workload. Confirm contract exits, minimum staffing and transition costs with the team.</p>`)}
 <div class="row"><a href="#board">Include in the board discussion →</a></div>
 </section>
 <form class="panel right" id="settings"><h2>Your assumptions</h2>
 <fieldset><legend>Monthly processing</legend>
 ${field('vol','Invoices')+field('staff','Team members')+field('salary','Annual cost per person (£)')+field('minutes','Minutes per item today')+field('review','Minutes after automation')+field('errors','Current error rate (%)')+field('remaining','Future error rate (%)')+field('fix','Minutes to fix each error')}
 <hr><h3>Cash costs</h3>
 ${field('overtime','Removable overtime (hours)')+field('rate','Overtime per hour (£)')+field('setup','One-off setup (£)')+field('current','Retired monthly costs (£)')+field('future','New monthly running cost (£)')}
 ${submit()}</fieldset></form></div>`;
}
function board(){
 const {board:b,metrics:m,cash:c,returnCase:r}=state;
 const status=b.ready?'Management update · Close pending':'Working draft · Review pending';
 const movement=(rows,head)=>table(['Account',head,'Current','Change'],rows.map(([name,x,y])=>[name,gbp(x),gbp(y),gbp(y-x)]));
 const signoff=b.ready?'The saved review tasks match Finance’s approvals. Month-end sign-off remains open.':'Collections are provisional. Complete the Monday review and check the saved tasks before issuing the board paper.';
 const balance=b.assets.concat(b.creditors,b.funding);
 return `<div class="sheet">
 ${block('28 June 2027 &nbsp; / &nbsp; '+status,'What needs the board’s attention?',signoff,action('brief','Ask Finance for a briefing',true)+action('print',b.ready?'Print or save PDF':'Print draft')+'<a href="/desk.html">Check Monday’s review →</a>')}
 <div class="quad">${tile('Lowest bank balance',gbp(c.low),c.date,c.cover?'warn':'good')+tile('Overdue invoices',gbp(b.overdue),gbp(m.receivables)+' total open')+tile('June gross margin',m.margin+'%','31% budget','warn')+tile('Operating profit',gbp(b.pnl.at(-1)[2]),'Provisional June result')}</div>
 <div class="insight ${!c.cover?'clear':''}"><div class="eyebrow">Cash decision</div><h2>${c.decision}</h2><p>${c.explanation} Current undrawn line ${gbp(c.line)}.</p></div>
 <div class="two">
 <section class="panel">
 <div class="split"><h2>Cash outlook</h2><a href="#crisis">Test a shock →</a></div>
 <p>${scenarioSummary()}</p>${chart()}
 <p>Original low ${gbp(c.baseLow)}. The scenario closes on 6 July at ${gbp(c.end)} before borrowing.</p>
 ${detail('Trace the bank balance',cashTrace())}
 </section>
 <section class="panel">
 <h2>Decisions and owners</h2>
 <div class="line"><h3>Accounts payable · Today</h3><p>Keep PB-914 for ${gbp(b.blocked)} blocked. Verify the change of bank details on the existing supplier number.</p></div>
 <div class="line"><h3>Commercial · Before month-end</h3><p>Explain the ${gbp(-m.variance)} gross profit shortfall. Verify material quantities and prices, then labour hours.</p></div>
 <div class="line"><h3>Controller · Before sign-off</h3><p>Resolve the ${gbp(b.ic)} mismatch on IC-32. Ask East for the service dates. Do not force a balancing entry.</p></div>
 </section></div>
 <section class="panel"><div class="split"><h2>Automation proposal</h2><a href="#return">Check the investment →</a></div>
 <p>${r.warning||`The pilot would release ${hours(r.hours)} a month. After running costs, monthly net cash is ${gbp(r.net)}. Year one including setup is ${gbp(r.year)}. Validate the overtime and licence changes before committing.`} This proposal is separate from the cash forecast.</p></section>
 <small class="print">Mitchell Finance · Independent simulation · ${status} · 1 / 2</small>
 </div>
 <div class="sheet">
 <div class="eyebrow">June 2027 &nbsp; / &nbsp; Provisional management figures</div>
 <div class="two">
 <section class="panel"><h2>Profit and loss</h2><p>June to 28 June. Sales are separate from the open invoice book. Costs are negative.</p>
 ${movement(b.pnl.map(([name,x,y])=>[name.includes('profit')?'*'+name:name,x,y]),'Budget')}
 ${detail('Inspect the margin bridge',b.pnl.slice(1,4).map(([name,x,y])=>`<p><strong>${name}</strong> · ${gbp(-y)} spent against ${gbp(-x)} planned. Profit movement ${gbp(y-x)}.</p>`).join('')+'<p>Overheads are illustrative. No interest or tax on profit is modelled.</p>')}
 </section>
 <section class="panel"><h2>Working capital</h2><div class="num">${gbp(b.wc)}</div>
 <p>Current assets less short-term liabilities. Receipts exchange a debtor for cash, so the total stays constant.</p>
 <h3>Open invoices by age</h3>
 <div class="rail">${b.aged.map((r,i)=>`<i style="--c:${['#69efce','#81d7ff','#498dff','#ffd18a'][i]};--w:${r.value*100/m.receivables}%"></i>`).join('')}</div>
 ${b.aged.map(g=>`<div class="pair"><span>${g.title}</span><strong>${gbp(g.value)}</strong></div>`).join('')}
 ${detail('Inspect invoices and receipts',b.aged.flatMap(g=>g.rows).map(r=>`<p><strong>${r.ref} · ${gbp(r.balance)}</strong><br>${r.reason}</p>`).join('')+table(['Bank ref','Invoice','Receipt'],b.receipts.map(([k,id,v])=>[k,id,gbp(v)])))}
 </section></div>
 <div class="two"><section class="panel">
 <h2>Balance sheet</h2>
 <p>Monday opening to the latest matched receipts.</p>
 ${movement([...b.assets,['*Assets',b.total,b.total]],'Opening')}
 ${detail('What is included?',balance.map(([name,,,why])=>`<p><strong>${name}</strong> · ${why}</p>`).join(''))}
 </section>
 <section class="panel"><h2>Liabilities and equity</h2>
 ${table(['Account','Current'],[...b.creditors,...b.funding,['*Total',b.total,b.total]].map(([name,,v])=>[name,gbp(v)]))}
 </section></div>
 <small>Illustrative group view. Supporting balances and planned flows are fictional. The intercompany exception sits outside this simplified schedule. This paper is for discussion only.</small>
 <small class="print">Mitchell Finance · Independent simulation · ${status} · 2 / 2</small></div>`;
}
function render(){
 const t=tab();
 document.querySelectorAll('.tabs a').forEach(a=>{
  if(a.hash==='#'+t)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 });
 main.innerHTML=t==='board'?board():t==='crisis'?crisis():investment();
}
async function fetchData(payload={},announce=false){
 if(busy)return;
 busy=true;err.innerHTML='';
 main.setAttribute('aria-busy','true');
 main.querySelectorAll('fieldset,button').forEach(e=>e.disabled=true);
 try{
  const response=await fetch('/api/strategy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const next=await response.json();
  if(!response.ok)throw Error(next.error||'The scenario could not be calculated.');
  state=next;
  render();
  if(announce){
   const result=sel('#result');
   if(result){
    result.focus({preventScroll:true});
    result.scrollIntoView({block:'start'});
    sel('#status').textContent='Saved. '+(tab()==='crisis'?state.cash.decision:'First-year cash '+gbp(state.returnCase.year));
   }
  }
 }catch(e){
  err.innerHTML='<div class="banner"><p></p><button data-do="refresh">Reload figures</button></div>';
  err.querySelector('p').textContent=e.message;
  err.scrollIntoView();
 }finally{
  main.querySelectorAll('fieldset,button').forEach(e=>e.disabled=false);
  main.removeAttribute('aria-busy');busy=false;
 }
}
const apply=changes=>fetchData({action:'apply',revision:state.revision,version:state.version,changes},true);
function collect(reset=false){
 return Object.fromEntries(Array.from(document.querySelectorAll('#settings input'),input=>[input.name,
  reset?state.fields[input.name][0]:input.type==='checkbox'?Number(input.checked):input.valueAsNumber]));
}
main.addEventListener('input',()=>{ const msg=sel('#dirty'); if(msg)msg.textContent='Changes pending. Select Calculate changes to update the figures.'; });
main.addEventListener('submit',event=>{
 if(event.target.id!=='settings')return;
 event.preventDefault();apply(collect());
});
document.addEventListener('click',event=>{
 const id=event.target.closest('[data-do]')?.dataset.do;
 if(id==='print')window.print();
 if(id==='brief')window.dispatchEvent(new CustomEvent('askfinance',{detail:'Prepare a board briefing using the current scenario.'}));
 if(id==='refresh')fetchData();
 if(id==='reset')apply(collect(true));
 if(id==='squeeze')apply({...collect(true),late:1,early:1});
 if(id==='severe')apply({late:1,early:1,tax:50000,wage:10,cut:40000,lost:1});
});
window.addEventListener('hashchange',()=>{if(state)render();window.scrollTo(0,0);});
window.addEventListener('pageshow',e=>{if(e.persisted)fetchData()});
fetchData();
})();
