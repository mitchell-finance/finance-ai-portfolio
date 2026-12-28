import {openCase,advance,position,jobBilled,collect} from './workflow.mjs';
const el=id=>document.getElementById(id);
const money=n=>'£'+n.toLocaleString('en-GB');
async function load(file){
  const r=await fetch(file);
  if(!r.ok)throw Error('Cannot load '+file);
  return r.json();
}
async function start(){
  const [values,docs]=await Promise.all([load('valuations.json'),load('evidence.json')]);
  let c=openCase(values);
  const firstTitle=el('title').textContent,firstIntro=el('intro').textContent;
  function render(){
    el('collect').hidden=c.stage!=='closed';
    if(c.stage==='closed'){
      el('retention').checked=el('dispute').checked=true;
      const update=()=>{
        const x=collect(c,el('retention').checked,el('dispute').checked);
        el('collectible').textContent=money(x.outstanding)+' open less '+money(x.retention)+' retained and '+
          money(x.dispute)+' disputed leaves '+money(x.chase)+' to chase. The site lead owns the evidence. Check the release date before chasing retention.';
      };
      el('retention').onchange=el('dispute').onchange=update;
      update();
    }
    const pos=position(c), posted=jobBilled(c);
    const next=values['2026-11-03'].available-posted;
    const target=c.invoices.find(row=>row.id==='V17-01');
    let title,intro,rows=[],buttons=[],stage;
    switch(c.stage){
      case 'start':
        stage='Job V17 · Fictional construction billing case';title=firstTitle;intro=firstIntro;
        buttons=[['review','Review the October certificate']];break;
      case 'october':
        stage='31 October · Finance review';title='100 metres certified. £5,300 available to bill.';
        intro='The site diary records another ten metres. They still need inspection. Choose whether to post the October invoice or leave it in draft.';
        rows=[['Submitted · 110 metres at £85','£9,350'],['Awaiting certification','£850'],['C1 · 100 metres at £85','£8,500'],['B1 · Previously billed and settled','£3,200'],['October invoice V17-01','£5,300']];
        buttons=[['post','Post £5,300'],['defer','Keep £5,300 in draft']];break;
      case 'certificate':
        stage='3 November · Commercial manager';title='The final ten metres are certified.';
        intro='C2 replaces the October certificate. It confirms 110 metres in total. Check the October billing register before releasing the next invoice.';
        rows=[['October invoice V17-01',c.draft?'Draft · £5,300':'Posted · £5,300'],['C2 · Cumulative certified value','£9,350']];
        buttons=[['accept','Check November billing']];break;
      case 'november':
        stage='3 November · Billing register';
        title=c.draft?'Update the existing draft to £6,150.':'Only £850 remains to invoice.';
        intro=c.draft?'V17-01 is still a draft. Update that same document to include the additional £850 and post it once.':'October’s £5,300 is already on the ledger. Prepare a second invoice for the additional ten metres.';
        rows=[['Certified to date','£9,350'],['Previously posted, including B1',money(3200+posted)],['Available to post',money(next)]];
        buttons=[['post',c.draft?'Update and post V17-01':'Post £850 on V17-02']];break;
      case 'bank':
        stage='6 November · Bank statement';title='£5,300 has reached the bank.';
        intro='BR-112 names the customer but gives no invoice number. The same customer also owes £5,300 on a separate job, V22.';
        rows=[...c.invoices.map(i=>[i.id+' · Open',money(i.amount)]),['V22-01 · Open',money(c.other.amount)]];
        buttons=[['receive','Record cash and request remittance']];break;
      case 'remittance':
        stage='6 November · Credit control';title='Hold invoice-specific chasing.';
        intro='The bank receipt reduces the customer’s net balance. Until remittance identifies the invoice, finance keeps the receipt unapplied.';
        rows=[['Open invoice balances',money(pos.customerOpen)],['Unapplied receipt',money(pos.unapplied)],['Customer net outstanding',money(pos.net)]];
        buttons=[['read','Open the customer’s remittance']];break;
      case 'allocate':
        stage='7 November · Customer remittance';title='The customer identifies V17-01.';
        intro='RA-12 references bank receipt BR-112 and directs the full £5,300 to V17-01. The separate V22 invoice stays open.';
        rows=[['V17-01 before allocation',money(target.amount-target.paid)],['BR-112 to allocate','£5,300'],['V17-01 after allocation',money(target.amount-target.paid-5300)]];
        buttons=[['apply','Apply the £5,300 receipt']];break;
      case 'closed':
        stage='7 November · Reconciled';title='£850 remains open on this job.';
        intro=c.invoices.length===2?'October’s invoice is settled. The £850 balance belongs to the November invoice.':'The receipt part-pays the single £6,150 invoice. Its remaining balance is £850.';
        rows=[['V17 · Certified and billed to date',money(3200+posted)],['V17 · Cash collected, including earlier £3,200',money(3200+target.paid)],...c.invoices.map(i=>[i.id+' · Open',money(i.amount-i.paid)]),['Other job V22-01 · Open',money(c.other.amount)],['Customer net outstanding',money(pos.net)]];
        buttons=[['retry','Replay the remittance'],['reset','Restart and try the other route']];break;
    }
    el('stage').textContent=stage;el('title').textContent=title;el('intro').textContent=intro;
    el('figures').hidden=!rows.length;
    el('figures').replaceChildren(...rows.map(([label,value])=>{
      const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=value;row.append(dt,dd);return row;
    }));
    el('feedback').textContent='';
    el('actions').replaceChildren(...buttons.map(([act,label],index)=>{
      const button=document.createElement('button');button.textContent=label;if(index)button.className='secondary';
      button.onclick=()=>{
        if(act==='retry'){
          if(!advance(c,'apply'))el('feedback').textContent='RA-12 was already applied. V17 still has £850 outstanding.';
          return;
        }
        if(act==='reset'){c=openCase(values);el('docs').open=el('log').open=false;}
        else if(!advance(c,act))return;
        render();el('title').focus();
      };return button;
    }));
    const cutoff=c.stage==='october'?'2026-10-31':'2026-11-03';
    el('docs').hidden=el('log').hidden=c.stage==='start';
    el('sources').replaceChildren(...docs.filter(doc=>doc.date<=cutoff).map(doc=>{
      const p=document.createElement('p');p.textContent=doc.id+' · '+doc.date+' · '+doc.source+' — '+doc.text;return p;
    }));
    el('history').replaceChildren(...c.history.map(event=>{const li=document.createElement('li');li.textContent=event;return li;}));
  }
  render();
}
start().catch(error=>{el('feedback').textContent='The case could not load. Refresh to try again. '+error.message;});
