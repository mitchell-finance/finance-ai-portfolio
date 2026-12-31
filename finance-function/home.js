'use strict';
const $=s=>document.getElementById(s),money=n=>'£'+n.toLocaleString('en-GB');
const cards=[
['01 / Finance director','Who still needs a call?','Approve the review list, introduce a £60,000 receipt and recover a lost CRM reply.','Review the morning','/desk.html','M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4'],
['02 / Group finance','Can you trust the import?','Search 25,200 invoices across six companies. Try reference 1068 and see why the company matters.','Inspect the records','/enterprise.html#ledger','M2 5h20v15H2zM2 10h20M8 5v15M2 15h20'],
['03 / Accounts payable','Should the supplier be paid?','Match the order, delivery and invoice. Investigate two discrepancies and test who can authorise a correction.','Inspect the paperwork','/enterprise.html#documents','M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6'],
['04 / Controller','Can you close June?','Find the missing costs and accounting errors. Inspect both sides of each journal before signing off.','Rehearse month-end','/enterprise.html#close','M2 6h20v15H2zM7 2v7M17 2v7M2 11h20M8 16l3 2 5-5'],
['05 / Treasury','How long will the cash last?','Delay a receipt, lose a contract or reduce borrowing. See which day you need to arrange cover.','Run a cash crisis','/strategy.html#crisis','M3 3v18h19M5 9l5 6 4-4 8 7'],
['06 / Board','What needs a decision?','Inspect the margin movement and working capital. Trace the figures back to their source and print the board pack.','Enter the boardroom','/strategy.html#board','M3 20h18M5 16v-5h3v5zm6 0V3h3v13zm6 0V7h3v9z'],
['07 / Investment','Will automation pay back?','Separate time released from cash savings. Change the review time, cost of software and implementation budget.','Model the return','/strategy.html#return','M3 20V4m0 16h18M6 16l6-7 3 3 6-8M16 4h5v5'],
['08 / Technology','Where does the data go?','Trace the local interfaces, follow handovers between nine finance roles and see what blocks a release.','Explore connections','/enterprise.html#network','M2 2h7v6H2zM15 16h7v6h-7zM9 5h10v11M5 8v11h10'],
['09 / Governance','Can you approve your own work?','Switch between the people who prepare, check, authorise and audit a supplier invoice. Try the wrong role.','Test the permissions','/enterprise.html#roles','M5 22v-7q7-6 14 0v7M12 2a4 4 0 1 0 .1 0Z']];
$('cards').innerHTML=cards.map(([i,title,desc,go,url,path])=>`<a class="tile" href="${url}"><div class="num">${i}<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg></div><h3>${title}</h3><p>${desc}</p><strong>${go} &nbsp; →</strong></a>`).join('');
function ring({companies,metrics}){
  ['issued','paid','open'].forEach(k=>$(k).textContent=money(metrics[k]));
  $('count').textContent=metrics.count.toLocaleString('en-GB');
  let paths='<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>';
  for(const radius of [97,102,131,144])paths+='<circle cx="260" cy="167" r="'+radius+'" fill="none" stroke="#559fee" opacity=".32"/>';
  paths+='<circle class="spin" cx="260" cy="167" r="138" stroke="#78e5ff" stroke-dasharray="2 12" fill="none"/>';
  let pos=-Math.PI/2;
  const point=(a,r)=>[260+Math.cos(a)*r,167+Math.sin(a)*r];
  companies.forEach((c,i)=>{
    const end=pos+2*Math.PI*c.issued/metrics.issued,mid=(pos+end)/2;
    const [x,y]=point(mid,134),left=x<260,right=left?104:416,tx=left?4:516;
    const col=['#9deaff','#379bff','#77edd9','#267adc','#5dc7ff','#8cafff'][i];
    const arc='M'+point(pos+.025,116).join(' ')+'A116 116 0 0 1 '+point(end-.025,116).join(' ');
    const ly=[43,167,293,293,167,43][i];
    paths+=`<g><title>${c.name} · ${money(c.issued)} invoiced</title><path d="${arc}" stroke="${col}" stroke-width="20" fill="none" filter="url(#glow)" opacity=".55"/><path d="${arc}" stroke="${col}" stroke-width="16" fill="none"/><path d="M${x} ${y}L${right} ${ly}H${tx}" stroke="${col}" stroke-opacity=".65" fill="none"/><circle cx="${x}" cy="${y}" r="4" fill="${col}"/><text text-anchor="${left?'start':'end'}" x="${tx}" y="${ly-9}" fill="#ffffff" font-size="18">${c.name}</text><text text-anchor="${left?'start':'end'}" x="${tx}" y="${ly+23}" font-size="18" fill="${col}">£${(c.issued/1e6).toFixed(2)}m</text></g>`;
    pos=end;
  });
  $('radar').innerHTML=paths;
}
fetch('/api/enterprise',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.json()).then(ring).catch(()=>$('load').textContent='Could not load the group ledger. Refresh to retry.');
const scenes=[
  ['25,200 invoices','Match cash to the right company','North and Midlands both use reference 1068. North’s £210,000 receipt clears just one of the two invoices.',1],
  ['£300,000 → £240,000','Stop a call to a customer who paid','West pays after approval. The review list falls from four tasks to three and the original approval expires.',0],
  ['3 tasks · 1 lost reply','Recover without duplicating work','The CRM committed the batch but the response never arrived. The same task references let Finance check the result.',0],
  ['£400 excess VAT','Hold the supplier payment','Invoice PB-915 has a tax discrepancy and new bank details. Finance checks both before the director can authorise the corrected record.',2],
  ['£20,000 short','Find the cash gap','Without West’s late receipt, Thursday’s balance falls to £80,000. A Friday promise cannot cover Thursday’s tax bill.',4],
  ['31% → 27%','Explain the margin change','Materials and labour account for a £40,000 gap. Trace those costs before briefing the board. This tour has left your records unchanged.',5]];
let seconds=0,tick,playing=false;
function show(){
 const i=Math.min(5,Math.floor(seconds/10)),[amount,title,body,j]=scenes[i];
 $('stage').innerHTML=`<b>${amount}</b><h2 id="scene">${title}</h2><p>${body}</p><a href="${cards[j][4]}">${cards[j][3]} →</a>`;
 $('step').textContent='Illustrative tour  /  '+(i+1)+' of 6';$('prev').disabled=i===0;$('next').textContent=i===5?'Finish':'Next →';document.querySelector('progress').value=seconds;
}
function play(on){
 clearInterval(tick);playing=on;$('pause').textContent=on?'Pause':seconds===60?'Replay':'Play';
 if(on)tick=setInterval(()=>{seconds++;document.querySelector('progress').value=seconds;if(seconds===60)play(false);else if(seconds%10===0)show()},1000);
}
$('tour').onclick=()=>{seconds=0;show();$('walk').showModal();play(!matchMedia('(prefers-reduced-motion: reduce)').matches)};
$('walk').onclose=()=>play(false);$('exit').onclick=()=>$('walk').close();
$('pause').onclick=()=>{if(seconds===60){seconds=0;show()}play(!playing)};
$('prev').onclick=()=>{seconds=Math.max(0,Math.min(40,Math.floor(seconds/10)*10-10));show();play(false)};
$('next').onclick=()=>{if(seconds>=50)return $('walk').close();seconds=Math.floor(seconds/10)*10+10;show();play(false)};
