import {correction,credit} from "./correction.mjs";
import {el,gbp,rows} from "../../assets/desk.mjs";

el("workspace").addEventListener("click",event=>{
  if(event.target.id!=="run")return;
  const choice=i=>Number(document.querySelector('[data-field="'+i+'"][aria-pressed="true"]').dataset.index);
  const changed=choice(1)===1, accepted=choice(0)===0?36:48;
  let state=correction({changed,accepted});
  el('follow-up')?.remove();
  el('snapshot')?.remove();
  const article=document.createElement('article');
  article.id='follow-up';
  el('answer').after(article);
  const snapshot=document.createElement('p');
  snapshot.id='snapshot';
  el('records').append(snapshot);
  const original=el('answer').innerHTML;
  function display(message){
    el('answer').innerHTML=state.postedPence?'<div class="outcome '+(state.claim?'warn':'ok')+'">'+(state.claim?'After posting · £540 disputed':'Credit posted · £1,080 net on AP-47')+'</div>':original;
    const net=state.postedPence-state.credit;
    const record=state.history.join(' ')+' Claim '+gbp(state.claim)+'. Net new posting '+gbp(net)+'.';
    snapshot.textContent=record;
    el('ai').querySelector('textarea').hidden=true;
    el('ai').querySelector('[role=status]').textContent='';
    const decision=changed?'Purchasing must approve revision 4. The old approval covers revision 3 only.':
      state.postedPence?state.credit?'Claim closed. The net charge now covers 24 units.':'Open a supplier claim. The gross posting stays in the journal until Finance records the credit.':
      state.rule.staleReceipt?'Stop the draft. The earlier match used receipt v1. Ask for a corrected invoice for 24 units and a fresh review.':'The first receipt supports the draft. Recheck it when inspection changes.';
    article.innerHTML='<small>AP-47 · '+(state.postedPence?'Already posted':'Before posting')+'</small><h2>'+decision+'</h2>'+
      rows([['Accepted less prior bills',state.rule.available+' accepted units'],['Unsupported',gbp(state.rule.unsupported*4500)],['Supplier claim open',gbp(state.claim)],['New invoice posted',gbp(state.postedPence)],['Credit posted',gbp(state.credit)],['Net new spend',gbp(net)]])+
      '<p role="status"></p><p><a href="https://mitchell-finance.github.io/school-finance-lab/science-kits/inspection.html">Try the same control on a school order</a></p>';
    const status=article.querySelector('[role=status]');
    status.textContent=message||'';
    function button(label,fn){
      const b=document.createElement('button');
      b.textContent=label;
      b.onclick=()=>{fn();article.querySelector('button')?.focus()};
      status.before(b);
    }
    if(!changed && accepted===36){
      if(!state.postedPence)button('What if Finance already posted it?',()=>{
        state=correction({accepted,posted:true});
        display('Alternate history · £1,620 posted before the inspection changed. £540 is disputed.');
      });
      else{
        button(state.credit?'Replay credit CN-47':'Post the £540 credit',()=>{
          display(credit(state)?'CN-47 applied once.':'Duplicate CN-47 blocked. No change to spend.');
        });
        button('Return to the draft',()=>{state=correction({accepted});display('Back to the unposted invoice.')});
      }
    }
  }
  display();
});
