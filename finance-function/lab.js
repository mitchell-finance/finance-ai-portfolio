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
