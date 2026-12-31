'use strict';
const $=id=>document.getElementById(id);
const gbp=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(n);
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
let data, request=0;
function draw(){
  if(!data)return;
  const f=data.forecast, bill=$('bill').checked?data.blocked:0;
  const values=f.map((r,i)=>r.value-(i>=3?bill:0));
  const low=values[3], best=values[4], floor=data.floor, deficit=floor-low;
  $('low').textContent=gbp(low); $('best').textContent=gbp(best); $('worst').textContent=gbp(low);
  const x=i=>64+i*119, y=v=>220-v/2400;
  const path=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
  const label='Thursday '+gbp(low)+', Friday '+gbp(best)+' on time or '+gbp(low)+' delayed.';
  $('graph').innerHTML=`<svg viewBox="0 0 584 265" role="img" aria-label="${label}">
    <defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#268cff" stop-opacity=".42"/><stop offset="1" stop-color="#268cff" stop-opacity=".015"/></linearGradient></defs>
    ${[0,100000,200000,300000,400000].map(v=>`<path d="M58 ${y(v)}H562" stroke="${v===floor?'#ffd18a':'#28405a'}" stroke-dasharray="${v===floor?'7 5':'0'}"/><text x="48" y="${y(v)+5}" text-anchor="end">${v/1000}k</text>`).join('')}
    <path d="${path}V220H64Z" fill="url(#shade)"/><path d="${path}" stroke="#81d7ff" fill="none" stroke-width="4"/>
    <path d="M${x(3)} ${y(low)}H${x(4)}" stroke="#69efce" stroke-dasharray="6 5" stroke-width="3"/>
    <path d="M${x(4)} ${y(low)-8}l8 8-8 8-8-8Z" fill="#69efce"/>
    ${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="5" stroke="#81d7ff" stroke-width="3" fill="#082246"/><text x="${x(i)}" y="250" text-anchor="middle">${f[i].label}</text>`).join('')}</svg>`;
  $('decision').textContent=deficit>0?'Arrange '+gbp(deficit)+' of cover before Thursday.':'Keep '+gbp(-deficit)+' of headroom under review.';
  document.querySelector('.decision').classList.toggle('good',deficit<=0);
  $('explain').textContent='Even if North pays on time, the money arrives after Thursday’s tax payment. '+(bill?'Keep the bank change blocked until independently verified. ':'')+'Plan on '+gbp(low)+' if Friday’s receipt slips. The model changes the likelihood, never the bank balance.';
  $('rows').innerHTML=table(['Day','Movement','Change','On time'],f.map((r,i)=>[r.label,r.item+(bill&&i===3?' + stress test':''),gbp(r.change-(i===3?bill:0)),gbp(values[i])]));
}
async function load(){
  const current=++request, kept=$('kept').value;
  $('k').textContent=kept+' of 5';
  try{
    const url='/api/treasury?kept='+kept;
    const res=await fetch(url);if(!res.ok)throw Error();
    const d=await res.json();if(current!==request)return;
    data=d;
    $('error').textContent='';
    $('json').href=url;
    $('odds').textContent=Math.round(100*d.probability)+'%';
    $('count').textContent=d.peers.reduce((a,b)=>a+b.ontime,0)+' on time';
    $('score').textContent='Average squared probability error (Brier score, lower is better) was '+d.evaluation.model.toFixed(3)+' for the model and '+d.evaluation.baseline.toFixed(3)+' using the same historical rate for everyone. Invoice 1069 is '+d.features.overdue+' days overdue.';
    $('peers').innerHTML=table(['Ref','Kept / 5','Days late','Invoice','On time'],d.peers.map(p=>[p.ref,p.kept,p.overdue,gbp(p.size),p.ontime?'Yes':'No']));
    draw();
  }catch(e){if(current===request){$('error').textContent='Unable to refresh the forecast. Reload this page before using the figures.';$('odds').textContent='—';$('count').textContent='Unavailable'}}
}
$('kept').oninput=load;$('bill').onchange=draw;
$('reset').onclick=()=>{$('kept').value=3;$('bill').checked=false;load()};
load();
