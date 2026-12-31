(()=>{
'use strict';
const host=document.createElement('div');document.body.append(host);
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
:host{font:15px/1.5 Public,Arial,sans-serif;color:#eaf7ff}*{box-sizing:border-box}
button,a{font:inherit;color:#93e3ff;cursor:pointer}button{border-radius:12px;border:1px solid #375d83;padding:9px 13px;background:#0f2b49}
button:disabled{opacity:.65;cursor:wait}button:hover{filter:brightness(1.2)}
#launch,#send{font-weight:700;color:#041933;background:#8edfff;border:1px solid #9ce6ff}
#launch{position:fixed;bottom:20px;right:24px;z-index:80;box-shadow:0 8px 28px #0008,0 0 0 5px #2589ff18;padding:12px 19px;border-radius:28px}
dialog{margin:0 0 0 auto;width:min(510px,100%);max-width:100vw;height:100dvh;max-height:100dvh;overflow:auto;background:linear-gradient(135deg,#112e50,#06172b 50%);padding:24px;border:1px solid #2d537d;color:inherit}
dialog::backdrop{background:#021125a8;backdrop-filter:blur(3px)}
.head, .choices{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between}.choices{justify-content:flex-start;margin-bottom:16px}.choices button{font-size:14px}
h2{font-size:26px;letter-spacing:-.04em;margin:4px 0}h3{margin:12px 0 4px;color:#89ecd4;font-size:15px}
p{margin:5px 0 14px}small{color:#c3d7ec;display:block;margin:8px 0 14px;font-size:13px}
textarea{resize:vertical;color:white;background:#05152b;font:inherit;padding:12px;border:1px solid #497398;border-radius:10px;width:100%;margin-top:8px}
#response{margin-top:20px;border-top:1px solid #2c5075;padding-top:12px;overflow-wrap:anywhere}
details{margin-bottom:8px;background:#122b45;padding:12px;border-radius:10px}summary{cursor:pointer}dl{margin:10px 0}dt{color:#b5cee8;margin-top:6px;font-size:13px}dd{margin:0;font-weight:600}dd dl{margin-left:10px}
@media(max-width:600px){dialog{padding:17px}#launch{bottom:9px;right:10px;padding:9px 14px;font-size:14px}}
@media print{:host{display:none}}
</style><button id="launch" aria-haspopup="dialog">✦ Ask Finance</button>
<dialog aria-labelledby="aft"><div class="head"><h2 id="aft">Ask Finance</h2><button id="close" aria-label="Close assistant">✕</button></div>
<p>Ask about the fictional accounts. I can read the evidence and propose a next step. I can’t change records or contact anyone.</p>
<div class="choices"></div><form><label for="question">Your question or fictional customer reply</label>
<textarea id="question" rows="3" maxlength="420" required placeholder="Why is Thursday’s cash tight?"></textarea>
<small>Your question and relevant fictional records go to OpenAI. Leave out private data. Each request uses API credit.</small>
<button id="send">Ask OpenAI →</button></form>
<div id="response" role="status">Choose a question or write your own.</div><a href="/lab.html">Check AI performance and usage ↗</a></dialog>`;
const el=s=>root.querySelector(s), panel=el('dialog'),q=el('#question'),answer=el('#response');
const choices={'Cash gap':'Explain how the base cash movements create or remove the Thursday shortfall. What should the director do before Thursday?', 'Profit':'Why did gross margin fall? What needs investigating?', 'Payment':'Can I pay PB-914 on Thursday?', 'Group':'Check the separate group exercise. What blocks approval of PB-915?', 'Board briefing':'Prepare a board briefing using the current scenario.', 'Customer reply':'Please send a copy of the invoice. You billed us for 12 units and only 8 arrived. Should we chase this? Ask for evidence and draft a reply.'};
for(const [key,text] of Object.entries(choices)){const b=document.createElement('button');b.textContent=key;b.onclick=()=>{q.value=text;q.focus()};el('.choices').append(b)}
function open(text){if(!panel.open)panel.showModal();if(text)q.value=text;q.focus()}
el('#launch').onclick=()=>open();el('#close').onclick=()=>panel.close();
window.addEventListener('askfinance',e=>open(e.detail));
function add(tag,text,parent=answer){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function draw(facts,parent){
 const dl=add('dl','',parent);
 for(const [k,v] of Object.entries(facts)){
  add('dt',k.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,x=>x.toUpperCase()),dl);
  const dd=add('dd','',dl);
  if(v&&typeof v==='object')draw(v,dd);else dd.textContent=typeof v==='number'?v.toLocaleString('en-GB'):String(v??'—')
 }
}
el('form').onsubmit=async ev=>{
 ev.preventDefault();if(!q.value.trim()||el('#send').disabled)return;
 el('#send').disabled=true;answer.textContent='Selecting records and checking the response…';
 const question=q.value.trim();
 try{
  const res=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question})});
  const out=await res.json();
  answer.textContent='';
  if(out.error){add('h3','Manual review needed');add('p',out.error);return}
  add('small','OpenAI · draft for review · '+out.run.duration+'s · '+(out.run.input+out.run.output)+' tokens');
  add('h3','Question');add('p',question);
  if(out.controls?.length){add('h3','Calculated by Finance');out.controls.forEach(v=>add('p',v))}
  if(out.guard)add('p',out.guard);
  else for(const [label,key] of [['AI recommendation','decision'],['Why','reason'],['Next step','nextStep']]){add('h3',label);add('p',out[key])}
  add('h3','Source figures');add('small','These values come directly from the records. Check the interpretation before acting.');
  out.sources.forEach((s,i)=>{const d=add('details','');d.open=i===0;add('summary',s.title,d);draw(s.facts,d);add('a','Inspect source →',d).href=s.url});
  add('small','Sources selected · '+out.tools.join(' · '));
 }catch{answer.textContent='No verified response. Use the original reports.'}
 finally{el('#send').disabled=false;answer.scrollIntoView({block:'start'})}
};
})();
