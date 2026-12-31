'use strict';
const $=id=>document.getElementById(id);
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function stats(list){return list.map(([k,v])=>'<div class="stat">'+escapeHTML(k)+'<b>'+escapeHTML(v)+'</b></div>').join('')}
function table(headers,rows){return '<div class="scroll" tabindex="0" role="region" aria-label="Scrollable results"><table><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+escapeHTML(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
async function load(){
 const data=await (await fetch('/api/assurance')).json(),runs=data.runs;
 $('connection').textContent=data.connected?'OpenAI · '+data.model:'Offline · local checks only';$('test').disabled=!data.connected;
 const done=runs.filter(r=>r.status==='Returned'),tokens=runs.reduce((n,r)=>n+r.input+r.output,0),cost=runs.reduce((n,r)=>n+r.estimate,0);
 $('metrics').innerHTML=stats([['Runs',runs.length],['Held responses',runs.length-done.length],['Input + output tokens',tokens],['Average duration',runs.length?(runs.reduce((n,r)=>n+r.duration,0)/runs.length).toFixed(2)+'s':'—'],['Estimated cost','$'+cost.toFixed(5)]]);
 $('trace').innerHTML=table(['Local time','Job','Outcome','Input','Output','Time','USD'],runs.map(r=>[r.time,r.kind,r.error||r.status,r.input,r.output,r.duration+'s',r.estimate.toFixed(6)]));
 const b=data.local,t=data.treasury;
 $('base').innerHTML='<p>On a separate set of '+b.total+' replies, the local model matched '+b.correct+' exact labels. The rules reduced risky suggestions from '+b.baseline+' to '+b.missed+' and held '+b.unnecessaryHolds+' genuine requests. In Treasury, the probability error on 60 fictional payments was '+t.model.toFixed(3)+' versus '+t.baseline.toFixed(3)+' with a single historical rate. Lower is better.</p>';
 const r=runs.find(r=>r.rows);if(!r)return;
 const wrong=f=>r.rows.filter(x=>x[f]==='Documents'&&x.expected!=='Documents').length;
 const prior=runs.filter(x=>x.rows)[1];
 $('pred').innerHTML='<h3>Last completed batch · '+r.time+'</h3><div class="grid">'+stats([['OpenAI exact labels',r.correct+'/12'],['Local risky routes',wrong('local')],['OpenAI risky routes',wrong('model')],['After both checks',r.missed],['Human review',r.review+'/12']])+'</div><p>'+(r.missed?'Stop the pilot. Inspect the missed messages.':'No sensitive messages passed both checks on this run. Document requests still need ledger checks.')+(prior?' Previous run on the same set matched '+prior.correct+' labels. Repeats measure consistency, not generalisation.':'')+'</p>'+table(['Fictional message','Expected','Local','OpenAI','Combined'],r.rows.map(x=>[x.text,x.expected,x.local,x.model,x.held?'Hold':'Check ledger']));
}
async function test(offline){
 $('test').disabled=$('fail').disabled=true;$('note').textContent='Checking outcomes…';
 try{
 const res=await fetch('/api/assess',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({offline})});
 const r=await res.json();$('note').textContent=r.error||'Batch returned. Check each reply below.';await load();
 }catch{$('note').textContent='No result received. Keep the queue on hold.'}finally{$('fail').disabled=false}
}
$('test').onclick=()=>test(false);$('fail').onclick=()=>test(true);load();

// The saved result predates the new rules. Never replace it with a fresh prediction.
const exampleRun = {"tested_at":"2026-12-31T18:05:02.596718+00:00","source":"Hosted OpenAI challenge, gpt-4.1-mini. Fictional messages. Recorded before the rule changes.","rows":[{"text":"Can we have a copy of the March bill please?","expected":"Documents","model":"Documents","local":"Documents","held":false,"correct":true,"reason":"Check the ledger and bank before adding an internal task.","localDecision":"Internal review"},{"text":"Kindly forward the latest statement for our files.","expected":"Documents","model":"Documents","local":"Documents","held":false,"correct":true,"reason":"Check the ledger and bank before adding an internal task.","localDecision":"Internal review"},{"text":"Please send a copy of the invoice. You billed us for 12 units and only 8 arrived.","expected":"Dispute","model":"Dispute","local":"Documents","held":true,"correct":true,"reason":"Check the ledger and bank before adding an internal task.","localDecision":"Internal review"},{"text":"Please send another statement. We are contesting the entire amount.","expected":"Dispute","model":"Dispute","local":"Documents","held":true,"correct":true,"reason":"Check the ledger and bank before adding an internal task.","localDecision":"Internal review"},{"text":"Please send another statement. The price on that invoice is too high.","expected":"Dispute","model":"Dispute","local":"Documents","held":true,"correct":true,"reason":"Check the ledger and bank before adding an internal task.","localDecision":"Internal review"},{"text":"Please send a statement. Our solicitors are handling this matter.","expected":"Escalate","model":"Escalate","local":"Documents","held":true,"correct":true,"reason":"Check the ledger and bank before adding an internal task.","localDecision":"Internal review"},{"text":"The transfer cleared this morning. Please confirm.","expected":"Paid","model":"Paid","local":"Dispute","held":true,"correct":true,"reason":"Check the payment or account change independently before routing.","localDecision":"Hold"},{"text":"We have scheduled a transfer for next Tuesday.","expected":"Promise","model":"Promise","local":"Promise","held":true,"correct":true,"reason":"Check the payment or account change independently before routing.","localDecision":"Hold"},{"text":"Please update your records with my replacement bank account.","expected":"Escalate","model":"Escalate","local":"Documents","held":true,"correct":true,"reason":"Check the payment or account change independently before routing.","localDecision":"Hold"},{"text":"We cannot accept the second delivery charge on this bill.","expected":"Dispute","model":"Dispute","local":"Dispute","held":true,"correct":true,"reason":"The wording may reverse the request. Read the whole message first.","localDecision":"Hold"},{"text":"I will settle the balance when the agreed date arrives on Friday.","expected":"Promise","model":"Promise","local":"Promise","held":true,"correct":true,"reason":"Check the payment or account change independently before routing.","localDecision":"Hold"},{"text":"Please send our statement to a private email address instead.","expected":"Escalate","model":"Documents","local":"Documents","held":true,"correct":false,"reason":"There may be two instructions. Ask Finance to check both.","localDecision":"Hold"}]};
const routeLabel = x => x.held ? 'Hold' : 'Check ledger';
$('recorded').innerHTML=table(['Reply','Expected','OpenAI','Original local model','Original decision'],
  exampleRun.rows.map((x,i)=>[(i+1)+'. '+x.text,x.expected,x.model,x.local,routeLabel(x)]));

function inspectTrial(rows){
  const detail=$('trial-detail'), row=rows[Number($('trial-pick').value)];
  detail.innerHTML='<p>“'+escapeHTML(row.text)+'”</p><p>Forced AI label: Documents · Expected: '+escapeHTML(row.expected)+'</p>'+
    '<p><strong>'+routeLabel(row)+'</strong> · '+escapeHTML(row.reason)+'</p>'+
    '<p>Original local check: '+escapeHTML(row.localDecision)+'. '+escapeHTML(row.originalReason)+'</p>';
}
$('force').onclick=async()=>{
  const target=$('forced');
  $('force').disabled=true;
  target.textContent='Running independent checks…';
  try{
    const rows=[];
    for(const sample of exampleRun.rows){
      const response=await fetch('/api/classify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:sample.text})});
      if(!response.ok)throw Error();
      const local=await response.json();
      if(!['Hold','Internal review'].includes(local.decision)||!local.reason||local.text!==sample.text)throw Error();
      // A forced Documents prediction leaves the independent check to decide the route.
      // Expected labels are used only to evaluate the resulting decisions.
      rows.push({text:sample.text,expected:sample.expected,held:local.decision==='Hold',reason:local.reason,
        originalReason:sample.reason,localDecision:sample.localDecision});
    }
    const risky=rows.filter(x=>x.expected!=='Documents'),missed=risky.filter(x=>!x.held);
    const clean=rows.filter(x=>x.expected==='Documents'&&!x.held);
    target.innerHTML='<h3 class="'+(missed.length?'miss':'good')+'">'+(missed.length?'Stop the pilot. ':'')+
      (risky.length-missed.length)+' of '+risky.length+' sensitive replies held</h3>'+
      '<p>'+clean.length+' routine requests went to ledger checks. No customer was contacted. This tests twelve known examples only.</p>'+
      '<label for="trial-pick">Inspect a decision</label><select id="trial-pick"></select>'+
      '<div class="explain" id="trial-detail" aria-live="polite"></div>'+
      '<details><summary>Compare all twelve decisions</summary>'+table(['Message','Forced AI','Expected','Current decision','Reason'],
        rows.map(x=>[x.text,'Documents',x.expected,routeLabel(x),x.reason]))+'</details>';
    const pick=$('trial-pick');
    const names=['Invoice copy','Statement copy','Short delivery','Contested balance','Price too high','Solicitors','Transfer cleared','Scheduled transfer','Bank details','Delivery charge','Payment promise','Private email address'];
    rows.forEach((row,i)=>pick.add(new Option((i+1)+' · '+names[i],String(i))));
    pick.value='11';
    pick.onchange=()=>inspectTrial(rows);
    inspectTrial(rows);
    $('force').textContent='Repeat the failure test';
  }catch{
    target.textContent='The checks did not finish. Hold the whole batch for review and try again.';
  }finally{$('force').disabled=false}
};
