import {el,gbp,rows} from "../../assets/desk.mjs";

el('workspace').addEventListener('click',event=>{
  if(event.target.id!=='run')return;
  const choice=Number(document.querySelector('[data-field="0"][aria-pressed="true"]').dataset.index);
  let customer=['','South','South','North'][choice];
  let rejected='', restarted=false;
  const history=['November-24 · S101 North £1,200 and S103 West £1,600 committed.'];
  if(customer)history.push('S102 £825 in staging under '+customer+'.');
  el('replay')?.remove();
  el('snapshot')?.remove();
  const article=document.createElement('article');
  article.id='replay';
  el('answer').after(article);
  const snapshot=document.createElement('p');
  snapshot.id='snapshot';
  el('records').append(snapshot);
  const original=el('answer').innerHTML;
  function display(){
    const count=customer?3:2,total=customer?362500:280000;
    const problem=customer==='North',complete=customer==='South';
    el('answer').innerHTML=original;
    if(history.length>(choice?2:1))el('answer').innerHTML='<div role="status" class="outcome '+(complete?'ok':'warn')+'">'+history.at(-1)+'</div>';
    const decision=problem?'Hold the batch. Finance must confirm the mapping.':!customer?'Recover S102 only. The other two records are complete.':restarted?'One S102 remains after replay.':'Check what happens if the import worker restarts.';
    article.innerHTML='<small>Current position · browser simulation</small><h2>'+decision+'</h2>'+
      rows([['Closed export','3 invoices · £3,625'],['Staged',count+' invoices · '+gbp(total)],['S102 expected','South · £825'],['S102 staged',customer?customer+' · £825':'Missing'],['Rejected copy',rejected||'None']])+
      '<button id="advance"></button><p>The browser simulates the restart. The Python test closes and reopens an actual SQLite staging database.</p>';
    snapshot.textContent='Starting records above. Current run · '+history.join(' ')+' Rejected copy · '+(rejected||'none')+'.';
    el('ai').querySelector('textarea').hidden=true;
    el('ai').querySelector('[role=status]').textContent='';
    el('advance').textContent=problem?'Approve MAP-02 and isolate North':complete?'Restart and retry the import':'Recover only S102';
    el('advance').onclick=()=>{
      if(problem){
        rejected='S102 · North · £825 · MAP-02';
        customer='';
        history.push('MAP-02 · preserved the North record separately. Check South against the closed export.');
      }else if(!complete){
        customer='South';
        history.push('Inserted S102 for South once. The three invoices now agree by customer and value.');
      }else{
        if(!restarted)history.push('Reopened staging and compared all three records. Zero new rows.');
        restarted=true;
      }
      display();
      el('advance').focus();
    };
  }
  display();
});
