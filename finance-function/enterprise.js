(() => {
'use strict';
const root=document.querySelector('#ops'), q=s=>root.querySelector(s), main=q('main'), dialog=q('dialog');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>Number(v).toLocaleString('en-GB'), pounds=v=>(v<0?'−':'')+'£'+number(Math.abs(v));
const mark=(value,cls='')=>`<span class="chip ${cls}">${esc(value)}</span>`;
const button=(label,attr,cls='cta')=>`<button class="${cls}" ${attr}>${esc(label)}</button>`;
const link=(label,key,cls='text')=>`<a class="${cls}" href="#${key}">${esc(label)} →</a>`;
const tabs={ledger:'Group ledger',documents:'Documents',roles:'Approvals',close:'Month-end',network:'Connections',agents:'Agents',audit:'Activity'};
const icons={
 ledger:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
 documents:'M6 2h8l5 5v15H6zM14 2v6h5M9 12h7M9 16h5',
 roles:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6',
 close:'M3 5h18v16H3zM8 3v4m8-4v4M3 10h18M8 15l3 3 5-5',
 network:'M10 3h4v4h-4zM12 7v5M5 16v-4h14v4M3 16h4v5H3zm14 0h4v5h-4z',
 agents:'M10 3c0 7 3 8 8 9-6 1-8 4-8 9-1-6-3-8-8-9 6-1 8-3 8-9zM19 2v6m-3-3h6m-3 11v5m-2.5-2.5h5',
 audit:'M2 13h5l3-9 4 16 3-10 2 3h3'
};
const icon=id=>`<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
const blank=()=>({q:'',company:'',status:'',scope:'',page:1});
let s,filters=blank(), doc=0,selected=0,exception=0,paused=false,busy=false;
const view=()=>Object.hasOwn(tabs,location.hash.slice(1))?location.hash.slice(1):'ledger';
const role=id=>s.roles.find(r=>r.id===id)?.name||id;
const action=id=>s.actions.find(a=>a.id===id);
const pending=()=>s.close.filter(c=>!c.resolved);
const approved=()=>['approved','signed'].includes(s.stage);
const next=()=>({inbox:'prepare',blocked:'correct',corrected:'verify',verified:'check',checked:'approve',approved:pending().length?'resolve':'sign',signed:'audit'}[s.stage]);
const go=(where,initial=false)=>{
 if(initial||view()===where){render();main.focus({preventScroll:true});window.scrollTo(0,0);}
 else location.hash=where;
};
function intro(kicker,title,desc,aside=''){
 return `<div class="lead"><div><div class="brow">${kicker}</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${aside}</div>`;
}
function modal(title,body,kicker='Group operations'){
 q('#ops-body').innerHTML=`<div class="brow">${esc(kicker)}</div><h2 id="ops-title">${esc(title)}</h2>${body}`;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function rolePicker(){
 return `<label class="role">Simulated role<select id="ops-role">${s.roles.map(r=>`<option value="${esc(r.id)}" ${s.role===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label>`;
}
function run(id,ctx=''){
 const a=action(id);
 if(!a)return '';
 return a.enabled?button(a.label,`data-run="${esc(id)}" ${ctx}`,['challenge','scan'].includes(id)?'outline':'cta'):
 a.role&&a.role!==s.role?button('Switch to '+role(a.role),`data-switch="${esc(a.role)}"`):mark('Unavailable','amber');
}
function step(){
 const id=next(),a=action(id),p=s.stage;
 if(s.audited)return `<div class="next"><div><div class="brow">Rehearsal complete</div><h2>All eight adjustments verified</h2><p>${esc(s.summary)}</p></div>${link('Download the audit evidence','audit','cta')}</div>`;
 if(id==='resolve')return `<div class="next"><div><div class="brow">Month-end</div><h2>Review ${pending().length} open ${pending().length===1?'item':'items'}</h2><p>The payment proposal is approved. The accounts still need a separate decision.</p></div>${link('Inspect exceptions','close','cta')}</div>`;
 if(!a)return '';
 return `<div class="next"><div><div class="brow">${p==='signed'?'After sign-off':'Next step'} · ${esc(role(a.role))}</div><h2>${esc(a.label)}</h2><p>${esc(a.hint)}</p></div>${run(id)}</div>`;
}
function journey(){
 const path=[['inbox','Source'],['blocked','Hold'],['corrected','Correction'],['verified','Callback'],['checked','Review'],['approved','Approval'],['signed','Close']];
 const cursor=path.findIndex(i=>i[0]===s.stage);
 return `<ol class="path" aria-label="Progress">${path.map(([,name],i)=>`<li class="${i<cursor?'past':i===cursor?'now':''}" ${i===cursor?'aria-current="step"':''}><span>${i<cursor?'✓':i+1}</span>${name}</li>`).join('')}</ol>`;
}
function facts(entries){
 return '<dl class="facts">'+entries.map(([name,value])=>`<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('')+'</dl>';
}
function ledger(){
 const m=s.metrics,l=s.ledger;
 const select=(name,label,list)=>`<label><span class="sr">${label}</span><select name="${name}"><option value="">${label}</option>${list.map(v=>`<option ${filters[name]===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
 const first=filters.scope==='Monday';
 const max=Math.max(...s.companies.map(c=>c.open));
 return intro('Enterprise simulation &nbsp; / &nbsp; Six companies','Follow the money','Search the group’s invoices or take a supplier bill through approval and month-end.',link(s.stage==='inbox'?'Start the supplier case':approved()?'View month-end':'Continue approval',s.stage==='inbox'?'documents':approved()?'close':'roles','cta'))+
 `<div class="cols"><section class="box hero"><div class="line"><h2>Group receivables</h2>${mark(number(m.count)+' invoices')}</div>
 <div class="big">${pounds(m.open)}</div><p>Outstanding across all six companies</p>
 <div class="bar" role="img" aria-label="Paid ${pounds(m.paid)} of ${pounds(m.issued)}"><span style="width:${100*m.paid/m.issued}%"></span></div>
 <div class="line pair"><div><small>Issued</small><strong>${pounds(m.issued)}</strong></div><div><small>Received</small><strong>${pounds(m.paid)}</strong></div></div>
 <p class="caption">The group includes the 12 invoices in the Monday exercise. The current Monday balances flow into these totals.</p>
 </section>
 <section class="box"><div class="line"><h2>Outstanding by company</h2><small>Choose to filter</small></div>
 <div class="company">${s.companies.map(c=>`<button data-company="${esc(c.name)}" aria-pressed="${filters.company===c.name}" title="Show ${number(c.count)} invoices"><span>${esc(c.name)}</span><span class="rail"><i style="width:${100*c.open/max}%"></i></span><b>${pounds(c.open)}</b></button>`).join('')}</div></section></div>
 <section id="list" class="box gap" tabindex="-1">
 <div class="line"><h2>${number(l.total)} matching ${l.total===1?'invoice':'invoices'}</h2>
 ${button(first?'Show full group':'Find Monday’s 12 invoices','data-scope','text')}</div>
 <form id="filter">
 <label><span class="sr">Customer or invoice</span><input type="search" maxlength="65" placeholder="Try invoice 1068" name="q" value="${esc(filters.q)}"></label>
 ${select('company','All companies',s.companies.map(c=>c.name))}
 ${select('status','All statuses',['Paid','Open','Part paid','Held','Review'])}
 <button class="cta">Search</button><button class="text" type="button" data-clear>Clear</button></form><p class="caption">Filtered totals · ${pounds(l.issued)} issued · ${pounds(l.open)} outstanding</p>
 ${first?'<p class="scope">Showing Monday’s 12 records only.</p>':''}
 <div class="rows"><div class="row heads"><span>Company</span><span>Customer</span><span>Invoice</span><span>Date</span><span>Issued</span><span>Open</span><span>Status</span></div>
 ${l.rows.map(r=>`<button class="row" data-ref="${esc(r.id)}"><span>${esc(r.company)}</span><span>${esc(r.customer)}</span><span class="hi">${esc(r.invoice)} ↗</span><span>${esc(r.date)}</span><span>${pounds(r.amount)}</span><span>${pounds(r.balance)}</span><span>${mark(r.status,r.status==='Paid'?'good':r.status==='Held'?'amber':'')}</span></button>`).join('')||'<p>No matches. Clear the filters or try a shorter reference.</p>'}</div>
 <div class="line pager"><button data-page="${l.page-1}" ${l.page<=1?'disabled':''}>← Previous</button><span>Page ${l.pages?number(l.page):0} of ${number(l.pages)}</span><button data-page="${l.page+1}" ${l.page>=l.pages?'disabled':''}>Next →</button></div></section>
 <aside class="next"><div><div class="brow">Local benchmark</div><h2>${number(m.count)} records · ${esc(m.scanMs)} ms</h2><p>Time to group invoices and total balances in SQLite on this machine. The initial import is separate.</p></div>${link('Trace connections','network','outline')}</aside>`;
}
function inspect(r){
 modal('Invoice '+r.invoice,`
 <p>${esc(r.company)} · ${esc(r.customer)} · ${esc(r.status)}</p>
 ${facts([['Reference',r.id],['Issued',r.date],['Source',r.source],['Original amount',pounds(r.amount)],['Received',pounds(r.amount-r.balance)],['Open balance',pounds(r.balance)]])}
 ${r.message?`<h3>Customer message</h3><blockquote>${esc(r.message)}</blockquote>`:''}
 ${r.receipt?`<p>Bank evidence · ${esc(typeof r.receipt==='object'?JSON.stringify(r.receipt):r.receipt)}</p>`:''}
 <div class="line">${button('Search this invoice across companies','data-cross="'+esc(r.invoice)+'"','text')}${link('View connections','network')}</div>`, 'Receivables · Source record');
}
function documents(){
 doc=Math.max(0,Math.min(doc,s.documents.length-1));
 const d=s.documents[doc];
 return intro('Supplier case &nbsp; / &nbsp; PB-915','Would you pay this invoice?','Compare the supplier’s bill with the order and saved bank details. This is a separate purchase from the receivables ledger.',rolePicker())+
 journey()+`<div class="line"><p>${esc(s.summary)}</p><button class="text" data-checks>Review payment checks ↓</button></div>
 <div class="docs line">${s.documents.map((r,i)=>`<button class="outline" data-doc="${i}" aria-pressed="${i===doc}">${esc(r.title)}</button>`).join('')}</div>
 <div class="cols"><section class="sheet"><div class="line"><strong>MF <i>/</i> Source record</strong><small>Fictional</small></div>
 <h2>${esc(d.title)}</h2><pre>${esc(d.text)}</pre><div class="rule"></div><small>Original text · ${esc(d.id)}</small></section>
 <section class="box"><div class="line"><h2>Extracted fields</h2>${mark(d.fields.length+' fields')}</div>
 ${facts(d.fields.map(f=>[f.label,f.value]))}
 <p class="caption">The local parser reads labelled fields in the text. No real documents are uploaded.</p>
 </section></div>
 <section id="current-checks" class="box gap" tabindex="-1"><div class="line"><h2>Current payment checks · ${s.documents.length>4?'PB-915-R':'PB-915'}</h2>${link('Inspect approvals','roles')}</div>${checks()}</section>${step()}`;
}
function checks(){
 return s.checks.map(c=>`<div class="check"><strong>${esc(c.label)}</strong><p>${esc(c.detail)}</p>${mark(c.passed?'Passed':'Check',c.passed?'good':'amber')}</div>`).join('');
}
function roles(){
 const block=action('challenge');
 return intro('Supplier case &nbsp; / &nbsp; Separation of duties','Who can authorise payment?','Switch roles to see who prepares, verifies and approves the proposal. This simulation never sends money to a bank.',rolePicker())+
 journey()+step()+
 `<div class="cols gap"><section class="box"><div class="line"><h2>Supplier controls</h2>${link('View documents','documents')}</div><p class="caption">${esc(s.summary)}</p>${checks()}
 ${block?.enabled?`<div class="warn"><h3>Test the safeguard</h3><p>${esc(block.hint)}</p>${run('challenge')}</div>`:''}
 </section><section class="box"><div class="line"><h2>Approval history</h2>${link('All events','audit')}</div>${timeline(5)}</section></div>
 <section class="box gap"><h2>Explore each role</h2><p class="caption">This is a one-person rehearsal. The server checks each action against the selected role. In a live system, users would sign in with separate identities.</p>
 <div class="line">${s.roles.map(r=>button(r.name,`aria-pressed="${r.id===s.role}" data-switch="${esc(r.id)}"`,'outline')).join('')}</div>
 ${action('scan')?.enabled?run('scan'):''}</section>`;
}
function close(){
 const c=s.close[exception],num=s.close.length-pending().length;
 const journal=c.postings?.length?`<h3>${c.resolved?'Recorded':'Proposed'} journal</h3>
 <table><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>${c.postings.map(p=>`<tr><td>${esc(p.account)}</td><td>${p.debit?pounds(p.debit):'–'}</td><td>${p.credit?pounds(p.credit):'–'}</td></tr>`).join('')}</tbody></table>`:'';
 return intro('Month-end &nbsp; / &nbsp; Group accounts','Can we close the books?','Inspect each exception and check its correction. The director can sign only when the payment proposal and month-end checks are complete.',rolePicker())+
 (pending().length===0?step():'')+
 `<div class="line count"><h2>${num} of ${s.close.length} resolved</h2><div class="rail"><i style="width:${100*num/s.close.length}%"></i></div>${mark(s.signed?'Signed':'Sign-off pending',s.signed?'good':'amber')}</div>
 <div class="cols split"><section class="box choices"><h2>Exceptions</h2>
 ${s.close.map((x,i)=>`<button data-exception="${i}" aria-pressed="${i===exception}"><span>${esc(x.title)}</span><b>${pounds(x.amount)}</b>${mark(x.resolved?'Done':'Open',x.resolved?'good':'amber')}</button>`).join('')}</section>
 <section class="box" tabindex="-1" id="entry"><div class="brow">${esc(c.id)} · ${pounds(c.amount)}</div>
 <h2>${esc(c.title)}</h2><p>${esc(c.issue)}</p><h3>Evidence</h3><p>${esc(c.evidence)}</p>
 <h3>Correction</h3><p>${esc(c.remedy)}</p>${journal}
 <div class="line gap">${c.resolved?mark('Resolved','good'):!approved()?link('Finish supplier approval','documents'):s.role==='controller'?button('Apply correction',`data-resolve="${esc(c.id)}"`):button('Switch to '+role('controller'),'data-switch="controller"')}
 ${pending().length>0&&c.resolved?button('Next open item','data-exception="'+s.close.findIndex(x=>!x.resolved)+'"','text'):''}</div>
 </section></div>`+
 (!approved()?`<div class="next"><div><h2>Supplier approval outstanding</h2><p>Finish the supplier case before signing off the group.</p></div>${link('Open supplier case','documents','cta')}</div>`:'');
}
function timeline(limit){
 if(!s.audit.length)return '<p class="caption">No decisions yet. Prepare the payment proposal to record the first step.</p>';
 return '<ol class="log">'+s.audit.slice().reverse().slice(0,limit).map(e=>`<li><small>${esc(e.time)}</small><div><strong>${esc(e.actor)}</strong><p>${esc(e.event)}</p></div></li>`).join('')+'</ol>';
}
function agents(){
 return intro('Nine finance roles','How the team shares the work','Follow a handover or inspect the source records. Models help interpret text and predict collections. Exact calculations and approval checks use rules.',link('Trace a connection','network','cta'))+
 `<div class="tiles">${s.agents.map((a,i)=>`<article class="box"><div class="line"><div class="brow">0${i+1}</div>${mark(a.status,tone(a.status))}</div><h2>${esc(a.name)}</h2><p>${esc(a.finding)}</p>${button('Inspect finding →','data-agent="'+i+'"','text')}</article>`).join('')}</div>`;
}
function audit(){
 return intro('Evidence &nbsp; / &nbsp; Simulated decisions','Reconstruct the review','Follow role changes, blocked attempts and approved corrections in reverse order. Export the current snapshot to check the figures independently.',rolePicker())+
 `<div class="cols"><section class="box"><h2>Decision record</h2>${timeline(s.audit.length)}</section><section class="box"><h2>Current position</h2>
 ${facts([['Version',s.revision],['Supplier bill',s.stage],['Month-end items open',pending().length],['Signed',s.signed?'Yes':'No'],['Group receivables',pounds(s.metrics.open)]])}
 <p class="caption">The download includes the visible ledger page, its filters and totals, the document records, month-end checks and integration traces.</p>
 ${button('Download evidence ↓','data-export')}
 <div class="gap">${link('Inspect connections','network')}</div><div class="gap">${link('Inspect approvals','roles')}</div></section></div>`+
 (s.signed&&action('audit')?step():'');
}
const tone=status=>status==='Complete'?'good':status==='Held'?'amber':'';
function connectionDetail(){
 const pair=s.integrations[selected];
 return `<div class="line"><div class="brow">Connection ${String(selected+1).padStart(2,'0')}</div>${mark(pair.status,tone(pair.status))}</div>
 <h2>${esc(pair.from)} → ${esc(pair.to)}</h2><p>${esc(pair.detail)}</p>
 <p class="caption">${esc(pair.method)} · Simulated adapter</p>
 <details><summary>Inspect the data exchange</summary><h3>Request</h3><pre>${esc(JSON.stringify(pair.request,null,2))}</pre><h3>Response</h3><pre>${esc(JSON.stringify(pair.response,null,2))}</pre></details>
 <div class="gap">${['Excel','Business Central','Xero','Power BI','SQL'].includes(pair.from)||pair.to==='SQL'?link('Browse ledger','ledger'):pair.to==='Teams'?link('Review approvals','roles'):link('View documents','documents')}</div>`;
}
function network(){
 const coords={'Excel':[118,66],'Xero':[118,156],'Business Central':[118,246],Outlook:[118,336],SharePoint:[118,426],Finance:[465,246],SQL:[729,146],Teams:[729,350],'Power BI':[981,146]};
 const edges=s.integrations.map((p,i)=>{
   const [x,y]=coords[p.from]||[118,66],[x1,y1]=coords[p.to]||[465,246];
   const l=x+(p.from==='Finance'?76:96),r=x1-(p.to==='Finance'?74:96),mx=(l+r)/2,my=(y+y1)/2;
   const path=`M${l} ${y}C${mx} ${y},${mx} ${y1},${r} ${y1}`;
   return `<g role="button" tabindex="0" aria-pressed="${i===selected}" aria-label="${esc(p.from+' to '+p.to+', '+p.status)}" data-edge="${i}" class="edge ${tone(p.status)}"><path class="hit" d="${path}"/><path class="wire" d="${path}"/><path class="pulse" d="${path}"/><g transform="translate(${mx},${my})"><circle r="15"/><text y="5">${i+1}</text></g></g>`;
 }).join('');
 const tiles=Object.entries(coords).map(([name,[x,y]])=>name==='Finance'?`<g transform="translate(${x} ${y})"><circle r="75" fill="#102d57" stroke="#2b78af"/><circle r="61" fill="url(#plate)" stroke="#81d7ff"/>
 <path d="M-25 -27L0 -40 25 -27 0 -14Z M-25 -18L0 -5 25 -18 M-25 -9L0 4 25 -9" stroke="#9eeaff" stroke-width="3" fill="none"/><text y="32">Finance</text></g>`:
 `<g transform="translate(${x} ${y})"><rect x="-96" y="-27" width="192" height="61" rx="12" fill="#03102c" stroke="#225588"/><rect x="-96" y="-29" width="192" height="58" rx="12" stroke="#398dd3" fill="#0e2a50"/><text y="7">${name}</text></g>`).join('');
 return intro('Systems architecture','Trace the data','Select a numbered connection to inspect the request and response. These local adapters demonstrate how the applications could exchange records. No vendor account is connected.')+
 `<section id="map" class="box ${paused?'paused':''}"><div class="line"><h2>Connected applications</h2><div class="line"><button data-pause class="text">${paused?'Resume flow':'Pause flow'}</button><button class="outline" data-expand>Full screen</button></div></div>
 <div class="legend line">${mark('Complete','good')}${mark('Held','amber')}${mark('Ready')}<small>Animation illustrates direction</small></div>
 <svg class="diagram" viewBox="0 0 1100 490" role="group" aria-label="Select a connection to inspect its data">
 <defs><pattern id="grid" width="56" height="28" patternUnits="userSpaceOnUse"><path d="M0 14L28 0 56 14 28 28Z" stroke="#204978" fill="none"/></pattern><linearGradient id="plate" x2="0" y2="1"><stop stop-color="#165fc1"/><stop offset="1" stop-color="#071937"/></linearGradient></defs>
 <rect width="1100" height="490" fill="url(#grid)" opacity=".48"/>${edges}${tiles}</svg>
 <div class="map-bottom"><div class="edges">${s.integrations.map((p,i)=>`<button data-edge="${i}" aria-pressed="${i===selected}" class="${tone(p.status)}"><span>${i+1}</span>${esc(p.from)} <i aria-hidden="true">→</i> ${esc(p.to)}<b class="sr">${esc(p.status)}</b></button>`).join('')}</div><article id="readback" tabindex="-1" aria-live="polite">${connectionDetail()}</article></div>
 </section>`+
 `<aside class="next"><div><div class="brow">System administrator</div><h2>Check all six company totals</h2><p>Local scan · ${s.metrics.scanMs} ms. ${esc(action('scan')?.hint)}</p></div>${run('scan')}</aside>`;
}
function render(){
 if(!s)return;
 const key=view();
 q('nav').innerHTML=Object.entries(tabs).map(([id,name])=>`<a href="#${id}" ${key===id?'aria-current="page"':''}>${icon(id)}${name}</a>`).join('');
 document.title=tabs[key]+' · Mitchell Finance';
 main.innerHTML=({ledger,documents,roles,close,network,agents,audit})[key]();
}
async function update(params={},mode='top'){
 if(busy)return;
 busy=true;main.setAttribute('aria-busy','true');q('#ops-banner').innerHTML='';q('#ops-note').textContent='';
 const old=s?.revision,used=view();
 try{
   const body={...filters,...params};
   if(params.action)body.revision=old;
   const response=await fetch('/api/enterprise',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const data=await response.json();if(!response.ok)throw Error(data.error||'Please refresh the workspace.');
   s=data;
   if(params.ref&&used===view()){inspect(s.ledger.detail||s.detail);return;}
   if(params.action==='reset'){filters=blank();doc=selected=exception=0;}
   if(['correct','verify'].includes(params.action))doc=s.documents.length-1;
   render();
   if(mode==='list'){q('#list')?.focus({preventScroll:true});q('#list')?.scrollIntoView({block:'start'});}
   else if(mode==='top')window.scrollTo(0,0);
   if(params.action){
    const last=s.audit.at(-1);
    q('#ops-note').textContent=last?.event||s.summary;
    if(mode==='entry')q(pending().length?'#entry':'.next')?.scrollIntoView({block:'nearest'});
    if(view()==='documents'&&['prepare','check','approve'].includes(params.action))location.hash='roles';
    if(view()==='documents'&&params.action==='switch')q('#current-checks').scrollIntoView({block:'start'});
    if(view()==='close'&&params.action==='switch')(pending().length?q('#entry'):q('.next'))?.scrollIntoView({block:'nearest'});
   }
 }catch(err){
  q('#ops-banner').innerHTML=esc(err.message)+' '+button('Reload latest records','data-refresh','text');
  q('#ops-banner').scrollIntoView({block:'center'});
 }finally{busy=false;main.removeAttribute('aria-busy');}
}
function guide(){
 modal('Follow one supplier bill',`<ol class="guide"><li><a href="#documents">Inspect PB-915</a> against the order. Look for an extra £400 and changed bank details.</li><li>Prepare the proposal as the assistant. <a href="#roles">Test self-approval</a> and check the recorded refusal.</li><li>Switch to the controller. Get the correction, verify the saved number and check the revised amount. Authorise as the director.</li><li><a href="#close">Review month-end</a> as the controller. Clear the exceptions. Sign as the director and verify as the auditor.</li></ol>
 <p>Use <a href="#network">Connections</a> to follow the simulated data exchange. The ledger includes the 12 Monday invoices. The supplier case is separate from both the Monday supplier hold and the customer ledger.</p>`,'Group guide');
}
function changeFilter(patch){filters={...filters,...patch};update({},'list');}
function choose(index){
 selected=Number(index);
 q('#readback').innerHTML=connectionDetail();
 root.querySelectorAll('[data-edge]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.edge)===selected)));
 q('#readback').scrollIntoView({block:'nearest'});
}
function route(){
 if(dialog.open)dialog.close();
 if(location.hash==='#content'){main.focus();return;}
 if(s)go(view(),true);
}
root.addEventListener('click',async e=>{
 const target=e.target.closest('button,a,[data-edge]');
 if(!target||!root.contains(target))return;
 const d=target.dataset;
 if('checks'in d){e.preventDefault();q('#current-checks').focus();q('#current-checks').scrollIntoView({block:'start'});return;}
 if(target.tagName==='A'){if(dialog.open)dialog.close();if(document.fullscreenElement)await document.exitFullscreen();return;}
 if('guide'in d)return guide();
 if('restart'in d)return modal('Restart the group case?',`<p>Clear the document decisions, month-end checks and activity for this exercise. Your Monday review is separate.</p><div class="line gap">${button('Restart group case','data-run="reset"')}${button('Keep working','data-cancel','outline')}</div>`);
 if('cancel'in d)return dialog.close();
 if('refresh'in d)return update();
 if(busy)return;
 if(d.run){if(dialog.open)dialog.close();if(d.run==='reset')filters=blank();return update({action:d.run});}
 if(d.switch)return update({action:'switch',role:d.switch});
 if(d.resolve)return update({action:'resolve',id:d.resolve},'entry');
 if(d.ref)return update({ref:d.ref});
 if(d.cross){dialog.close();return changeFilter({...blank(),q:d.cross});}
 if('scope'in d)return changeFilter({...blank(),scope:filters.scope?'':'Monday'});
 if('clear'in d)return changeFilter(blank());
 if(d.company)return changeFilter({...blank(),company:filters.company===d.company?'':d.company});
 if(d.page)return changeFilter({page:Number(d.page)});
 if(d.doc){doc=Number(d.doc);render();q('[data-doc][aria-pressed="true"]').focus({preventScroll:true});}
 if(d.exception){exception=Number(d.exception);render();q('#entry').focus({preventScroll:true});q('#entry').scrollIntoView({block:'nearest'});}
 if(d.agent){
   const i=Number(d.agent),a=s.agents[i];
   const source=[link('Approval history','roles'),'<a href="/desk.html">Check customer replies →</a>',button('Trace invoice 1068 →','data-trace','text'),link('Inspect PB-915','documents'),'<a href="/treasury.html">Stress-test the forecast →</a>','<a href="/desk.html">Explore the margin movement →</a>',link('Check the eight entries','close'),link('Inspect the audit record','audit'),link('Inspect sign-off','close')][i];
   const to=[6,2,4,0,8,8,7,8,0][i];
   modal(a.name,`<p>${esc(a.finding)}</p><div class="gap">${source}</div>
   <div class="next"><div><div class="brow">Related finding</div><h3>${esc(s.agents[to].name)}</h3><p>${esc(s.agents[to].finding)}</p></div>${button('Follow handover →','data-agent="'+to+'"','text')}</div>`,a.status);
 }
 if('trace'in d){dialog.close();history.pushState(null,'','#ledger');return changeFilter({...blank(),q:'1068'});}
 if('edge'in d)return choose(d.edge);
 if('pause'in d){paused=!paused;q('#map').classList.toggle('paused',paused);target.textContent=paused?'Resume flow':'Pause flow';}
 if('expand'in d){
  const map=q('#map');
  if(document.fullscreenElement)return document.exitFullscreen();
  if(map.requestFullscreen){try{await map.requestFullscreen();return;}catch{}}
  map.classList.toggle('max');target.textContent=map.classList.contains('max')?'Exit full screen':'Full screen';
 }
 if('export'in d){
  const a=document.createElement('a');a.download='group-review.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify({filters,...s},null,2)],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
});
document.addEventListener('fullscreenchange',()=>{const b=q('[data-expand]');if(b)b.textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
root.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&q('#map.max'))q('[data-expand]').click();
 if(e.target.matches('g[data-edge]')&&['Enter',' '].includes(e.key)){e.preventDefault();choose(e.target.dataset.edge);}
});
root.addEventListener('change',e=>{if(e.target.id==='ops-role')update({action:'switch',role:e.target.value});});
root.addEventListener('submit',e=>{
 if(e.target.id!=='filter')return;e.preventDefault();
 changeFilter({...Object.fromEntries(new FormData(e.target)),page:1});
});
window.addEventListener('hashchange',route);
update();
})();
