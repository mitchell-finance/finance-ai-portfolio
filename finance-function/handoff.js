(()=>{
'use strict';
const q=id=>document.getElementById(id);
const clean=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(n<0?'−':'')+'£'+Math.abs(n).toLocaleString('en-GB');
const chip=(name,cls='')=>`<span class="chip ${cls}">${clean(name)}</span>`;
let state,connected=false,selected=0,busy=false;
function evidence(){
 const a=state.agents[selected];
 q('explain').innerHTML=`<div class="line"><h3 style="margin:0">${clean(a.name)} · ${selected+1} of ${state.agents.length}</h3>
 ${selected<state.agents.length-1?`<button class="text" data-node="${selected+1}">Follow to ${clean(state.agents[selected+1].name)} →</button>`:''}</div>
 <p>${clean(a.finding)}</p>
 ${state.stage==='inbox'?'<small>Investigate the payment to see the records exchanged.</small>':
 `<details><summary>Inspect input and output</summary><div class="cols"><div><h3>Received</h3><pre>${clean(JSON.stringify(a.input,null,2))}</pre></div><div><h3>Returned</h3><pre>${clean(JSON.stringify(a.output,null,2))}</pre></div></div></details>`}`;
 q('rail').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
}
function render(){
 const {metrics:m,bank,invoices,agents,stage,ai}=state;
 const done=stage==='approved';
 q('message').value=state.text||state.example;
 q('message').readOnly=done;
 q('run').hidden=done;
 document.querySelectorAll('[data-choice]').forEach(b=>b.disabled=done);
 q('ai-choice').innerHTML=done?'<p>The internal hold is recorded. Restart to test another message.</p>':
 `<label><input type="checkbox" id="live" ${connected?'':'disabled'}>Ask OpenAI for a document check</label>
 <small>${connected?'Optional paid API call. OpenAI receives the issue category and selected fictional records.':'OpenAI is unavailable. Local rules can still check the message.'} Only use fictional details. This exercise saves your message locally and expires after a day of inactivity.</small>`;
 q('source').innerHTML=`<div class="line"><h2>Bank receipt · ${clean(bank.id)}</h2>${chip('Bank evidence','good')}</div><div class="receipt"><strong>${money(bank.amount)}</strong><small>${clean(bank.customer)}</small></div>
 <table><thead><tr><th>Invoice</th><th>Issued</th><th>Paid</th><th>Open</th></tr></thead><tbody>
 ${invoices.map(r=>`<tr><td>${clean(r.id)}</td><td>${money(r.amount)}</td><td>${money(r.allocated)}</td><td>${money(r.balance)}</td></tr>`).join('')}
 <tr><td>Total</td><td>${money(m.issued)}</td><td>${money(m.received)}</td><td>${money(m.issued-m.received)}</td></tr></tbody></table>
 <p class="amber-note">INV-84 is part paid. A deduction needs evidence before anyone can agree a credit.</p>
 <small class="basis">The bank remittance sets the split. Editing an email leaves these records unchanged.</small>`;
 q('flow').innerHTML=`<div class="line"><h2>Follow the investigation</h2><small>Six steps · Select a team to inspect its evidence</small></div>
 <div id="rail">${agents.map((a,i)=>`<button data-node="${i}"><small>0${i+1}</small><b>${clean(a.name)}</b>${chip(a.status,a.status==='Held'?'amber':a.status==='Complete'?'good':'')}</button>`).join('')}</div>
 <div class="box" id="explain"></div>`;
 evidence();
 q('result').innerHTML=stage==='inbox'?'':`<section class="next decision">
 <div><div class="brow">${stage==='blocked'?'Approval blocked':done?'Internal hold recorded':'Your decision'}</div>
 <h2>${clean(state.summary)}</h2>
 <p>Payment claim minus bank receipt &nbsp; <strong>${money(m.claimDifference)}</strong><br>Open balance minus deduction &nbsp; <strong>${money(m.unexplained)}</strong></p>
 <div class="changed" id="changed"></div></div>
 ${stage==='review'?'<button class="cta" id="approve">Approve internal hold</button>':done?'<a href="#history">See decision history ↓</a>':'<a href="#message">Review message ↑</a>'}
 </section>
 <div class="cols gap"><section class="box"><div class="line"><h2>Evidence to request</h2>${chip(ai.mode)}</div>
 <p>${clean(ai.decision)}</p><p>${clean(ai.reason)}</p><p>${clean(ai.nextStep)}</p>
 <small class="basis">Advice only. Finance rules compare the payment, invoice references and deduction. A person decides whether to keep the balance on hold.</small>
 ${ai.run?`<small>${clean(ai.run.duration)} seconds · ${ai.run.input+ai.run.output} tokens${Number.isFinite(ai.run.estimate)?' · Estimated US$'+ai.run.estimate.toFixed(6):''}</small>`:''}
 </section><section class="box"><div class="line"><h2>Draft response</h2>${chip('Unsent','amber')}</div>
 <blockquote class="gap">${clean(state.draft)}</blockquote><small>A sample reply for staff to review. Approving a hold never sends this message.</small>
 </section></div>`;
 q('history').innerHTML=state.audit.length?`<section class="box gap"><h2>Decision history</h2><ol class="log">${[...state.audit].reverse().map(r=>`<li><small>${clean(r.time)}</small><div><b>${clean(r.actor)}</b><p>${clean(r.event)}</p></div></li>`).join('')}</ol></section>`:'';
}
function changed(){
 if(!state)return;
 const stale=state.text!==q('message').value;
 if(q('approve'))q('approve').disabled=stale;
 if(q('changed'))q('changed').textContent=stale?'The message has changed. Run the investigation again.':'';
}
async function submit(action){
 if(busy)return;
 const body=action?{action,revision:state.revision}:{};
 if(action==='investigate'){
  body.text=q('message').value.trim();
  if(!body.text){q('ops-banner').textContent='Enter a fictional message.';return}
  body.live=Boolean(q('live')?.checked);
 }
 busy=true;
 q('ops-banner').textContent='';
 q('ops-note').textContent=body.live?'Checking the payment and requesting OpenAI advice…':'';
 q('run').disabled=q('message').disabled=q('reset').disabled=true;
 if(q('approve'))q('approve').disabled=true;
 try{
  const r=await fetch('/api/handoff',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'Refresh to load the latest evidence.');
  state=data;selected=action==='approve'?5:0;
  render();q('ops-note').textContent='';
  if(action==='reset')window.scrollTo(0,0);
  else if(action){q('flow').focus({preventScroll:true});q('flow').scrollIntoView({block:'start'});}
 }catch(e){
  q('ops-note').textContent='';
  q('ops-banner').textContent=e.message+' Reload the page to check the latest decision.';
  q('ops-banner').scrollIntoView({block:'center'});
 }finally{
  busy=false;
  q('run').disabled=q('message').disabled=q('reset').disabled=!state;changed();
 }
}
q('investigate').onsubmit=e=>{e.preventDefault();submit('investigate')};
q('message').oninput=changed;
q('ops').addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||busy||!state)return;
 if(b.id==='reset')submit('reset');
 if(b.id==='approve'&&state.text===q('message').value)submit('approve');
 if('node'in b.dataset){selected=Number(b.dataset.node);evidence();q('explain').scrollIntoView({block:'nearest'});}
 if(b.dataset.choice){
  q('message').value=b.dataset.choice==='ref'?state.example.replace('INV-84','INV-89'):b.dataset.choice==='amount'?state.example.replace('£1,200','£1,000'):state.example;
  changed();q('message').focus();
 }
});
q('reset').disabled=q('message').disabled=true;
fetch('/api/status').then(r=>r.json()).then(v=>{connected=v.connected===true;}).catch(()=>{}).finally(()=>submit());
})();
