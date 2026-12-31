// Fixture data maintained by generate_group.py
const COMPANIES=[
  "North",
  "Midlands",
  "East",
  "South",
  "Wales",
  "West"
];
const FEEDS=[
  "Excel",
  "Xero",
  "Business Central"
];
const DOCS=[
  [
    "PB-915",
    "Supplier invoice",
    "North · Outlook attachment\nInvoice: PB-915\nSupplier: ST-22\nOrder: PO-415\nUnits: 50\nNet: £10,000\nVAT: £2,400\nTotal: £12,400\nBank ending: 7084"
  ],
  [
    "PO-415",
    "Approved purchase order",
    "North · 17 June\nOrder: PO-415\nSupplier: ST-22\nUnits: 50\nUnit cost: £200\nAgreed VAT: 20%"
  ],
  [
    "GR-415",
    "Goods received",
    "North warehouse · 24 June\nOrder: PO-415\nReceived: 50\nDamaged: 0"
  ],
  [
    "ST-22",
    "Supplier record",
    "Finance · existing supplier file\nSupplier: ST-22\nBank ending: 3117\nContact: Saved switchboard ST-22"
  ],
  [
    "PB-915-R",
    "Replacement invoice",
    "North · replacement attachment\nInvoice: PB-915-R\nReplaces: PB-915\nSupplier: ST-22\nOrder: PO-415\nUnits: 50\nNet: £10,000\nVAT: £2,000\nTotal: £12,000\nBank ending: 3117"
  ],
  [
    "CB-22",
    "Independent callback",
    "Control log · outbound call to saved number\nSupplier: ST-22\nContact: Saved switchboard ST-22\nConfirmed ending: 3117\nRejected ending: 7084"
  ]
];
const ROLES={
  "assistant": "Finance assistant",
  "controller": "Financial controller",
  "director": "Finance director",
  "auditor": "Auditor",
  "admin": "System administrator"
};
const FLOW={
  "inbox": [
    "prepare",
    "Prepare payment proposal",
    "Compare the invoice with the order, delivery and saved supplier record.",
    "assistant"
  ],
  "blocked": [
    "correct",
    "Obtain corrected invoice",
    "Replace the overstated VAT and retain the original evidence.",
    "controller"
  ],
  "corrected": [
    "verify",
    "Verify by callback",
    "Use the existing supplier number. Record the fictional callback independently.",
    "controller"
  ],
  "verified": [
    "check",
    "Check the proposal",
    "Check the revised £12,000 and pass the proposal to a director.",
    "controller"
  ],
  "checked": [
    "approve",
    "Approve proposal",
    "Approve an internal payment proposal. No money will move.",
    "director"
  ],
  "approved": [
    "sign",
    "Sign off the rehearsal",
    "Check all eight journal pairs and sign this separate close simulation.",
    "director"
  ],
  "signed": [
    "audit",
    "Verify the evidence",
    "Check segregation of duties and reperform the reconciliation.",
    "auditor"
  ]
};
const STAGES=[
  "inbox",
  "blocked",
  "corrected",
  "verified",
  "checked",
  "approved",
  "signed"
];
const STORY={
  "inbox": "Check supplier bill PB-915. Do the amount and bank details agree with the original records?",
  "blocked": "Hold the payment. VAT is overstated by £400 and the bank account has changed.",
  "corrected": "The replacement totals £12,000. Confirm the bank details through the saved contact before proceeding.",
  "verified": "The callback confirmed the account ending 3117. The replacement now needs an independent check.",
  "checked": "The controller checked £12,000. Only a director can approve the internal proposal.",
  "approved": "The £12,000 proposal is approved. Review the separate June close rehearsal before signing.",
  "signed": "The June rehearsal is signed. The supplier proposal remains internal. No payment or journal has left the exercise."
};
const CLOSE=[
  {
    "id": "GR-261",
    "title": "Missing invoice",
    "amount": 9600,
    "issue": "Goods received without a bill.",
    "evidence": "North accepted 80 units at £120 on GR-261. The purchase ledger has no invoice.",
    "remedy": "Accrue the receipt and reverse the accrual when the bill arrives.",
    "resolved": false,
    "postings": [
      {
        "account": "Inventory",
        "debit": 9600,
        "credit": 0
      },
      {
        "account": "Goods received, not invoiced",
        "debit": 0,
        "credit": 9600
      }
    ]
  },
  {
    "id": "D-832",
    "title": "Duplicate posting",
    "amount": 4250,
    "issue": "A supplier invoice appears twice.",
    "evidence": "West entries AP-82 and AP-83 have the same supplier, reference, delivery and amount. One delivery is evidenced.",
    "remedy": "Reverse AP-83 and leave AP-82 in place.",
    "resolved": false,
    "postings": [
      {
        "account": "Trade creditors",
        "debit": 4250,
        "credit": 0
      },
      {
        "account": "Supplies",
        "debit": 0,
        "credit": 4250
      }
    ]
  },
  {
    "id": "J-018",
    "title": "Cost allocation",
    "amount": 3100,
    "issue": "The transport cost went to the wrong job.",
    "evidence": "South delivery note DN-62 names job B. Journal J-018 used job A.",
    "remedy": "Transfer the cost to job B. Total profit is unchanged.",
    "resolved": false,
    "postings": [
      {
        "account": "Freight · job B",
        "debit": 3100,
        "credit": 0
      },
      {
        "account": "Freight · job A",
        "debit": 0,
        "credit": 3100
      }
    ]
  },
  {
    "id": "IC-32",
    "title": "Intercompany",
    "amount": 18000,
    "issue": "North recorded a charge that East omitted.",
    "evidence": "East confirms June service on certificate SC-32. North recorded £18,000. East recorded £0.",
    "remedy": "Recognise the East charge before eliminating the matched pair.",
    "resolved": false,
    "postings": [
      {
        "account": "Service costs · East",
        "debit": 18000,
        "credit": 0
      },
      {
        "account": "Due to North · East",
        "debit": 0,
        "credit": 18000
      }
    ]
  },
  {
    "id": "P-125",
    "title": "Prepayment",
    "amount": 11000,
    "issue": "A full year of cover was expensed in June.",
    "evidence": "Midlands paid £12,000 for 12 equal months from 1 June. Only £1,000 belongs to June.",
    "remedy": "Defer eleven months to the prepayment schedule.",
    "resolved": false,
    "postings": [
      {
        "account": "Prepayments",
        "debit": 11000,
        "credit": 0
      },
      {
        "account": "Insurance expense",
        "debit": 0,
        "credit": 11000
      }
    ]
  },
  {
    "id": "R-149",
    "title": "Revenue cut-off",
    "amount": 8750,
    "issue": "An advance was recognised as income.",
    "evidence": "Wales received £8,750 on 24 June. The contract delivery date and customer acceptance are in July.",
    "remedy": "Defer the amount until the service is delivered.",
    "resolved": false,
    "postings": [
      {
        "account": "Service revenue",
        "debit": 8750,
        "credit": 0
      },
      {
        "account": "Contract liability",
        "debit": 0,
        "credit": 8750
      }
    ]
  },
  {
    "id": "BS-55",
    "title": "Unexplained movement",
    "amount": 6000,
    "issue": "Suspense increased by £6,000.",
    "evidence": "East bank statement BK-55 and deposit agreement DA-11 trace the debit to a refundable property deposit.",
    "remedy": "Reclassify the deposit and clear the suspense item.",
    "resolved": false,
    "postings": [
      {
        "account": "Refundable deposits",
        "debit": 6000,
        "credit": 0
      },
      {
        "account": "Suspense",
        "debit": 0,
        "credit": 6000
      }
    ]
  },
  {
    "id": "JE-19",
    "title": "Unposted journal",
    "amount": 1400,
    "issue": "Depreciation is missing.",
    "evidence": "North asset register FA-19 shows £16,800 annual depreciation. The £1,400 monthly journal is still a draft.",
    "remedy": "Include June depreciation once.",
    "resolved": false,
    "postings": [
      {
        "account": "Depreciation",
        "debit": 1400,
        "credit": 0
      },
      {
        "account": "Accumulated depreciation",
        "debit": 0,
        "credit": 1400
      }
    ]
  }
];
const INITIAL={
  "stage": "inbox",
  "role": "assistant",
  "revision": 0,
  "entries": {},
  "trail": [],
  "prepared": "",
  "checked": "",
  "approved": "",
  "audited": false
};
const EXAMPLE="We paid £42,500 against invoices INV-81, INV-82, INV-83 and INV-84. We deducted £1,200 for damaged goods. Please send a revised statement.";
const BOOK={
  "INV-81": 12500,
  "INV-82": 10500,
  "INV-83": 10000,
  "INV-84": 10700
};
const BANK={
  "id": "B-811",
  "customer": "Group customer C-811",
  "amount": 42500,
  "remittance": {
    "INV-81": 12500,
    "INV-82": 10500,
    "INV-83": 10000,
    "INV-84": 9500
  }
};
const NAMES=[
  "Inbox",
  "Bank",
  "Receivables",
  "Disputes",
  "Correspondence",
  "Controller"
];
const OPENING={
  "stage": "inbox",
  "summary": "Check the customer’s deduction against the bank and four invoices.",
  "agents": [
    {
      "id": "inbox",
      "name": "Inbox",
      "finding": "Awaiting investigation.",
      "input": {},
      "output": {},
      "status": "Ready"
    },
    {
      "id": "bank",
      "name": "Bank",
      "finding": "Awaiting investigation.",
      "input": {},
      "output": {},
      "status": "Ready"
    },
    {
      "id": "receivables",
      "name": "Receivables",
      "finding": "Awaiting investigation.",
      "input": {},
      "output": {},
      "status": "Ready"
    },
    {
      "id": "disputes",
      "name": "Disputes",
      "finding": "Awaiting investigation.",
      "input": {},
      "output": {},
      "status": "Ready"
    },
    {
      "id": "correspondence",
      "name": "Correspondence",
      "finding": "Awaiting investigation.",
      "input": {},
      "output": {},
      "status": "Ready"
    },
    {
      "id": "controller",
      "name": "Controller",
      "finding": "Awaiting investigation.",
      "input": {},
      "output": {},
      "status": "Ready"
    }
  ],
  "ai": {
    "mode": "Local rules",
    "decision": "",
    "nextStep": "",
    "reason": ""
  },
  "draft": "",
  "text": "We paid £42,500 against invoices INV-81, INV-82, INV-83 and INV-84. We deducted £1,200 for damaged goods. Please send a revised statement.",
  "invoices": [
    {
      "id": "INV-81",
      "amount": 12500,
      "allocated": 12500,
      "balance": 0
    },
    {
      "id": "INV-82",
      "amount": 10500,
      "allocated": 10500,
      "balance": 0
    },
    {
      "id": "INV-83",
      "amount": 10000,
      "allocated": 10000,
      "balance": 0
    },
    {
      "id": "INV-84",
      "amount": 10700,
      "allocated": 9500,
      "balance": 1200
    }
  ],
  "bank": {
    "id": "B-811",
    "customer": "Group customer C-811",
    "amount": 42500,
    "remittance": {
      "INV-81": 12500,
      "INV-82": 10500,
      "INV-83": 10000,
      "INV-84": 9500
    }
  },
  "metrics": {
    "issued": 43700,
    "received": 42500,
    "claimed": 42500,
    "deduction": 1200,
    "unexplained": 0,
    "claimDifference": 0
  },
  "audit": [],
  "revision": 0
};
// End generated fixtures

// Only fictional records live here. Simulated role switching teaches the workflow.
const requireThat=(ok,msg)=>{if(!ok) throw Error(msg)};
const gbp=n=>'£'+n.toLocaleString('en-GB');
const clone=object=>JSON.parse(JSON.stringify(object));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const total=(items,key)=>items.reduce((n,row)=>n+row[key],0);
const dayBefore=n=>new Date(Date.UTC(2027,5,28-n)).toISOString().slice(0,10);
const clock=(mins,hour=9)=>[Math.floor(mins/60+hour)%24,mins%60].map(n=>String(n).padStart(2,'0')).join(':');
const keyFor=path=>'mfops3_'+path;
function read(path) {
  const key=keyFor(path), value=JSON.parse(sessionStorage.getItem(key)||'null');
  if(value && Date.now()<value.expires) return value.data;
  if(value) sessionStorage.removeItem(key);
  return clone(path==='handoff'?OPENING:INITIAL);
}
function save(path,data,revision) {
  requireThat(read(path).revision===revision,'The evidence changed. Refresh before continuing.');
  data.revision=revision+1;
  sessionStorage.setItem(keyFor(path),JSON.stringify({expires:Date.now()+86400000,data}));
}

// Generated for this tab. Sorting once keeps subsequent searches inexpensive.
let historyRows, importMs;
function sourceRow(i,j){
  const age=(17*j+11*i)%360, amount=100+(j*739+i*233)%5701;
  const paid=age>=30 || j%3===0 ? amount : j%5===0 ? Math.floor(amount/2) : 0;
  const company=COMPANIES[i], customer='C'+String((j*7+i)%601).padStart(3,'0'),invoice=String(20000+j);
  return {id:[company,customer,invoice].join('/'),company,customer,invoice,date:dayBefore(age),
    amount,balance:amount-paid,status:paid===amount?'Paid':paid?'Part paid':'Open',
    source:FEEDS[Math.floor(i/2)],scope:'Group history',message:'No customer correspondence in this extract.',
    receipt:paid?'RC-'+company+'-'+invoice:''};
}
const sortRows=(a,b)=>a.date===b.date?(a.id>b.id?1:-1):(a.date>b.date?-1:1);
function history(){
  if(!historyRows) {
    const t=performance.now();
    historyRows=COMPANIES.flatMap((_,i)=>Array.from({length:4198},(_,j)=>sourceRow(i,j))).sort(sortRows);
    importMs=Math.round((performance.now()-t)*100)/100;
  }
  return historyRows;
}
function verifyImport(){
  const map=new Map(history().map(r=>[r.id,r]));
  COMPANIES.forEach((_,i)=>{
    for(let j=0;j<4198;j++){
      const expected=sourceRow(i,j);
      requireThat(equal(expected,map.get(expected.id)),'The historical ledger differs from the import.');
      map.delete(expected.id);
    }
  });
  requireThat(map.size===0,'Extra records found.');
}
function book(desk,params){
  const monday=desk.records.map(r=>({id:r.id,company:r.company,customer:r.customer,invoice:r.invoice,
    date:dayBefore(r.days+30),amount:r.amount,balance:r.balance,status:r.status,source:'Finance',
    scope:'Monday review',message:r.message,receipt:r.bank||''})).sort(sortRows);
  const all=monday.concat(history());
  const t=performance.now();
  const byCompany=new Map(COMPANIES.map(name=>[name,{name,count:0,issued:0,open:0,paid:0}]));
  for(const r of all){
    const entry=byCompany.get(r.company);
    entry.count++;entry.issued+=r.amount;entry.open+=r.balance;entry.paid+=r.amount-r.balance;
  }
  const companies=[...byCompany.values()].sort((a,b)=>a.name.localeCompare(b.name));
  const metrics={count:all.length,issued:total(companies,'issued'),paid:total(companies,'paid'),
    open:total(companies,'open'),scanMs:Math.round((performance.now()-t)*100)/100,importMs};
  requireThat(metrics.count===25200 && metrics.issued===metrics.open+metrics.paid &&
    companies.every(c=>c.count===4200),'Check the number of imported rows and company totals.');
  const {scope,status,company,ref}=params;
  const term=(params.q||'').trim().toLowerCase(), exact=/^\d{4,}$/.test(term);
  const match=(v,criterion)=>!criterion || ['all','All'].includes(criterion) || v===criterion;
  const filtered=all.filter(r=>match(r.company,company) && match(r.status,status) &&
    match(r.scope,scope==='Monday'?'Monday review':scope) && (!term || (exact?r.invoice===term:
      r.id.toLowerCase().includes(term)||r.receipt.toLowerCase().includes(term))));
  const pages=Math.max(1,Math.ceil(filtered.length/12)),page=Math.min(pages,params.page??1);
  requireThat(Number.isInteger(page)&&page>0,'Choose a valid page.');
  const detail=ref?all.find(r=>r.id===ref):null;
  requireThat(!ref||detail,'Select a listed invoice.');
  return {companies,metrics,detail,ledger:{rows:filtered.slice((page-1)*12,page*12),total:filtered.length,
    issued:total(filtered,'amount'),open:total(filtered,'balance'),pages,page,detail}};
}

function documents(stage){
  const index=STAGES.indexOf(stage);
  const documents=DOCS.slice(0,index<2?4:index===2?5:6).map(([id,title,text])=>({
    id,title,text,fields:text.split('\n').slice(1).map(line=>{
      const [label,value]=line.split(': ');
      requireThat(label&&value,'Unable to read a supplier field.');
      return {label,value};
    })
  }));
  const [original,po,gr,supplier,replacement,call]=documents.map(d=>Object.fromEntries(d.fields.map(f=>[f.label,f.value])));
  const inv=replacement||original;
  const money=value=>Number(value.replace(/[£,]/g,''));
  const net=money(po['Unit cost'])*Number(po.Units),pct=parseInt(po['Agreed VAT'],10),vat=net*pct/100;
  const bank=supplier['Bank ending'],checks=[];
  const check=(label,passed,detail)=>checks.push({label,passed:!!passed,detail});
  check('Supplier and order',inv.Order===po.Order&&po.Order===gr.Order&&inv.Supplier===po.Supplier&&
    po.Supplier===supplier.Supplier&&(!replacement||replacement.Replaces===original.Invoice),
    [inv.Invoice,inv.Supplier,inv.Order].join(' · '));
  check('Three-way match',inv.Units===po.Units && gr.Received-gr.Damaged===Number(po.Units) && money(inv.Net)===net,
    gr.Received+' received at '+po['Unit cost']+' each. Net '+gbp(net)+'.');
  check('VAT and total',money(inv.VAT)===vat && money(inv.Total)===net+vat,
    pct+'% of '+gbp(net)+' is '+gbp(vat)+'. Invoice shows '+inv.VAT+'. Correct total '+gbp(net+vat)+'.');
  check('Bank details',inv['Bank ending']===bank,'Invoice ends '+inv['Bank ending']+'. Supplier record ends '+bank+'.');
  check('Independent callback',call&&call['Confirmed ending']===bank&&call.Contact===supplier.Contact&&
    call.Supplier===supplier.Supplier&&call['Rejected ending']===original['Bank ending'],call?
    'The saved contact confirmed the existing account and rejected the change.':
    'Verify the change using the saved contact, even after a replacement arrives.');
  return {documents,checks};
}
function choices(s){
  const {stage,role}=s;
  const defs=s.audited?[]:[FLOW[stage]];
  if(stage==='approved'&&Object.keys(s.entries).length<CLOSE.length)
    defs[0]=['resolve','Review a close item','Inspect the source before accepting a proposed adjustment.','controller'];
  if(!['inbox','approved','signed'].includes(stage)&&['assistant','controller'].includes(role))
    defs.push(['challenge','Try self-approval','Test whether a preparer or checker can approve this payment.',role]);
  defs.push(['scan','Reconcile the import','Regenerate the historical rows and compare each record.','admin']);
  return defs.map(([id,label,hint,required])=>({id,label,hint,role:required,enabled:role===required}));
}
function change(s,p){
  const a=p.action;
  if(a==='reset')return clone(INITIAL);
  function log(event){s.trail.push({actor:ROLES[s.role],event,time:clock(s.trail.length),sequence:s.trail.length+1})}
  if(a==='switch'){
    requireThat(Object.hasOwn(ROLES,p.role),'Choose a listed role.');
    s.role=p.role;
    log('Switched simulated role.');
    return s;
  }
  const option=choices(s).find(c=>c.id===a);
  requireThat(option,'That step is unavailable at this stage.');
  requireThat(option.enabled,'Switch to '+ROLES[option.role]+' for this step.');
  const valid=()=>documents('verified').checks.every(c=>c.passed);
  if(['audit','sign'].includes(a)){
    requireThat(s.prepared==='assistant'&&s.checked==='controller'&&s.approved==='director'&&valid(),
      'Check preparation, verification and approval.');
    requireThat(Object.keys(s.entries).length===CLOSE.length && CLOSE.every(x=>
      equal(x.postings,s.entries[x.id])&&total(x.postings,'debit')===total(x.postings,'credit')),
      'Resolve each exception against its source before sign-off.');
  }
  if(a==='scan'){
    verifyImport();log('All 25,188 historical records agree with the generated source.');
  } else if(a==='challenge'){
    log('Blocked self-approval. A director must review the checked proposal.');
  } else if(a==='resolve'){
    const item=CLOSE.find(x=>x.id===p.id);
    requireThat(item&&!s.entries[item.id],'Choose an unresolved item from the close list.');
    s.entries[item.id]=item.postings;
    log(item.id+' · accepted a balanced '+gbp(item.amount)+' rehearsal adjustment.');
  } else if(a==='audit'){
    verifyImport();s.audited=true;
    log('Rechecked the import, separate roles, supplier documents and eight balanced adjustments.');
  } else {
    if(a==='prepare')s.prepared=s.role;
    if(['verify','check','approve'].includes(a))requireThat(valid(),'Evidence does not support approval.');
    if(a==='check'){
      requireThat(s.prepared&&s.role!==s.prepared,'Independent check required.');
      s.checked=s.role;
    }
    if(a==='approve'){
      requireThat(s.prepared&&s.checked&&![s.checked,s.prepared].includes(s.role),'A different person must approve.');
      s.approved=s.role;
    }
    s.stage=STAGES[STAGES.indexOf(s.stage)+1];log(STORY[s.stage]);
  }
  return s;
}



function enterprise(state,p,desk){
  const s=p.action?change(state,p):state;
  const data=book(desk,p.action==='reset'?{}:p);
  const {metrics}=data,{stage,role,audited,trail:audit}=s;
  const close=CLOSE.map(x=>({...x,resolved:!!s.entries[x.id]}));
  metrics.exceptions=close.filter(x=>!x.resolved).length;
  const {documents:docs,checks}=documents(stage),signed=stage==='signed';
  const integrations=[];
  function trace(from,to,method,status,detail,request,response){
    integrations.push({from,to,method,status,detail,request,response});
  }
  for(const source of FEEDS){
    const rows=history().filter(r=>r.source===source),issued=total(rows,'amount');
    trace(source,'Finance','Generated records','Complete',rows.length.toLocaleString('en-GB')+' historical invoices. '+gbp(issued)+' issued.',
      {feed:source,format:'Fictional import'},{rows:rows.length,issued});
  }
  trace('Outlook','Finance','Text extraction','Complete','Parsed supplier attachment and retained its source.',
        {attachment:docs[0].id},{fields:docs[0].fields});
  trace('SharePoint','Finance','Document match',checks.every(c=>c.passed)?'Complete':'Held',
        'Compare the order and delivery against the supplier record.',{references:docs.map(d=>d.id)},{checks});
  trace('Finance','SQL','Browser grouping','Complete','Combine the history with the twelve Monday invoices.',
        {groupBy:'company',morningRows:12},{count:metrics.count,open:metrics.open});
  trace('Finance','Teams','Local approval queue',s.approved?'Complete':s.checked?'Ready':'Held',
        'Review the internal proposal. No message is sent.',
        {reference:docs.length>=5?'PB-915-R':'PB-915',preparedBy:s.prepared},
        {checkedBy:s.checked,approvedBy:s.approved,stage});
  trace('SQL','Power BI','Local summary',signed?'Complete':'Held','Rehearse publication after sign-off.',
        {period:'June 2027',resolved:close.length-metrics.exceptions},{released:signed,externalWrites:0});
  const cash=total(desk.records,'amount')-total(desk.records,'balance');
  const queue=total(desk.records.filter(r=>r.status==='Review'),'balance');
  const low=desk.metrics?.low??(185000+cash-340000);
  const agents=[
    ['Financial controller',s.approved?'Complete':s.checked?'Ready':'Held','25,200 invoices reconcile. '+(s.approved?'Supplier proposal approved.':'A director must approve the supplier proposal.')],
    ['Credit control','Ready','Monday’s twelve invoices include '+gbp(queue)+' for internal review. No reminders sent.'],
    ['Cash allocation','Complete','Monday’s '+gbp(cash)+' is included once. North and Midlands share reference 1068.'],
    ['Accounts payable',s.checked?'Complete':'Held',s.checked?'Replacement checked against the saved supplier.':'Do not pay PB-915. Inspect the original and replacement evidence.'],
    ['Treasury',low>=100000?'Complete':'Held','Monday’s projection reaches '+gbp(low)+' against a £100,000 floor. The supplier case is separate.'],
    ['Commercial finance','Ready','Monday’s margin is 27%. Check the £40,000 shortfall before attributing a cause.'],
    ['Month-end close',metrics.exceptions?'Held':'Complete',(close.length-metrics.exceptions)+' of 8 adjustments accepted. Verify the source and both journal lines.'],
    ['Audit and assurance',audited?'Complete':signed?'Ready':'Held',audited?'Reperformed the checks.':'Audit the signed close and compare the original import.'],
    ['Board reporting',signed?'Complete':'Held',signed?'The rehearsal close is signed. The Monday board paper remains independent.':'Keep the rehearsal accounts on hold until all entries have been approved.']
  ].map(([name,status,finding])=>({name,status,finding}));
  const summary=audited?'The auditor rechecked the import, approval roles and eight journals. No live records changed.':
    stage==='approved'&&!metrics.exceptions?'All eight entries balance. The finance director can sign the rehearsal.':STORY[stage];
  if(p.action)save('enterprise',s,p.revision);
  return {...data,role,roles:Object.entries(ROLES).map(([id,name])=>({id,name})),revision:s.revision,
    stage,summary,actions:choices(s),documents:docs,checks,close,signed,audited,audit,agents,integrations};
}

function extract(text){
  const amounts=[...text.matchAll(/(?:£|GBP)\s*(\d[\d,]*\d|\d)(?:\.(\d+))?/gi)]
    .filter(m=>m[1].length<=12&&(!m[2]||m[2]==='00')&&/^(?:\d{1,3}(?:,\d{3})+|\d+)$/.test(m[1]));
  const references=[...text.matchAll(/\bINV[- ]?(\d+)\b/gi)].map(m=>m[1]);
  const [reason,proof]=/damag|broken|fault/i.test(text)?['damaged goods','delivery note and photographs']:
    /short|missing|only received|only \d+ arrived/i.test(text)?['short delivery','signed delivery note and quantity received']:
    /price|rate|overcharg/i.test(text)?['pricing discrepancy','agreed price and purchase order']:
    ['unclear deduction','reason for the deduction and supporting records'];
  const paid=text.search(/\b(paid|transferred|remitted|sent)\b/i);
  const less=text.search(/\b(deduct\w*|withheld|less|shortfall|retain\w*|disput\w*)\b/i);
  const caution=/\b(not|never|haven['’]t|won['’]t|didn['’]t|solicitor\w*|bank|instead|cancel\w*|fraud|legal)\b/i.test(text);
  const valid=amounts.length===2&&(text.match(/£|GBP/gi)||[]).length===2&&paid>=0&&paid<amounts[0].index&&
    amounts[0].index<less&&less<amounts[1].index&&!caution&&equal([...references].sort(),['81','82','83','84'])&&reason!=='unclear deduction';
  const amount=i=>Number(amounts[i]?.[1].replaceAll(',','')||0);
  return {claimed:amount(0),deduction:amount(1),reason,proof,valid,references};
}
async function advice(claim,live,ask){
  const fallback={decision:'Hold the difference for review.',reason:'The customer describes '+claim.reason+'.',
    nextStep:'Ask for the '+claim.proof+'.',mode:'Local rules'};
  if(!live)return fallback;
  try {
    const suggestion=await ask('In a separate fictional case the customer claims '+claim.reason+
      '. Recommend the next document check without referring to the ledger.');
    const {decision,reason,nextStep}=suggestion;
    if(!suggestion.guard&&!suggestion.error&&[decision,reason,nextStep].every(t=>typeof t==='string'&&t.trim()&&
        !/[\d£$€]|\b(hundred|thousand|million|percent|pounds?)\b/i.test(t))){
      const result={decision,reason,nextStep,mode:'OpenAI'};
      if(suggestion.run)result.run=suggestion.run;
      return result;
    }
  } catch { /* Unavailable advice cannot change reconciliation or cause a write. */ }
  return {...fallback,mode:'Manual review',reason:'No usable AI advice. Check the evidence manually.'};
}
async function investigate(text,live,ask){
  requireThat(typeof text==='string'&&text.trim().length&&text.length<=500,'Use a fictional message of up to 500 characters.');
  const claim=extract(text),ai=await advice(claim,live,ask);
  const bank={confirmed:BANK.amount,matched:claim.claimed===BANK.amount};
  const invoices=Object.entries(BOOK).map(([id,amount])=>({id,amount,allocated:BANK.remittance[id],balance:amount-BANK.remittance[id]}));
  const allocation={allocated:total(invoices,'allocated'),balance:total(invoices,'balance')};
  requireThat(bank.confirmed===allocation.allocated&&invoices.every(r=>r.balance>=0),'Check the bank remittance.');
  const gap=allocation.balance-claim.deduction;
  const dispute={reason:claim.reason,against:'INV-84',outstanding:allocation.balance,unexplained:gap};
  const eligible=bank.matched&&!gap&&claim.valid;
  const summary=!bank.matched?'The claimed payment differs from the bank. Request the original transfer reference.':
    gap?'The deduction differs from the open invoice balance. Check the remittance.':
    !claim.valid?'Check all four invoice references, payment wording and deduction reason before approval.':
    'The bank and remittance agree. Keep £1,200 open on INV-84 while the team checks the claim.';
  const draft=eligible?'Thank you for your remittance. We have received £42,500. Please send the '+claim.proof+
    ' for INV-84 so we can review the £1,200 difference before revising your statement.':
    'Thank you for getting in touch. Please confirm your payment reference, the invoice breakdown and the reason for any deduction so we can check your statement.';
  const outputs=[claim,bank,allocation,dispute,{draft},{eligible,approved:false}];
  const inputs=[{message:text},{claim:claim.claimed,bank:BANK.id},{confirmed:bank.confirmed,split:BANK.remittance},
    {balance:allocation.balance,deduction:claim.deduction,advice:ai},dispute,{bank,allocation,dispute}];
  const findings=[claim.reason[0].toUpperCase()+claim.reason.slice(1),bank.matched?'Bank agrees with the payment claim.':'Check the payment amount.',
    'Bank remittance assigns £42,500 across four invoices.','Check the '+claim.proof+'.','Draft only. No customer contact.',summary];
  const agents=NAMES.map((name,i)=>({id:name.toLowerCase(),name,finding:findings[i],input:inputs[i],output:outputs[i],
    status:i>=3||(i===0&&!claim.valid)||(i===1&&!bank.matched)?'Held':'Complete'}));
  return {agents,text,ai,draft,stage:eligible?'review':'blocked',summary,invoices,bank:BANK,
    metrics:{issued:total(invoices,'amount'),received:bank.confirmed,claimed:claim.claimed,deduction:claim.deduction,unexplained:gap,claimDifference:claim.claimed-bank.confirmed}};
}
async function handoff(s,p,ask){
  const a=p.action;
  if(a==='investigate'){
    requireThat(s.stage!=='approved','Restart to investigate another case.');
    Object.assign(s,await investigate(p.text??EXAMPLE,p.live===true,ask));
  } else if(a==='approve'){
    requireThat(s.stage==='review','Resolve the discrepancy before approving an internal hold.');
    s.stage='approved';
    s.summary='Internal hold approved. £1,200 remains outstanding. No credit issued or reply sent.';
    const last=s.agents.at(-1);
    last.status='Complete';last.finding=s.summary;last.output.approved=true;
  } else if(a==='reset')s=clone(OPENING);
  else if(a)throw Error('Unknown action.');
  if(a){
    s.audit.push({time:clock(p.revision,10),actor:a==='investigate'?'Controller':'Finance',event:s.summary});
    save('handoff',s,p.revision);
  }
  const actions=s.stage==='approved'?[]:[{id:'investigate',label:'Investigate payment'}];
  if(s.stage==='review')actions.push({id:'approve',label:'Approve internal hold'});
  return {...s,actions,example:EXAMPLE};
}

export async function group(path,body,desk,ask){
  requireThat(['enterprise','handoff'].includes(path),'Choose a finance workspace.');
  const p=body||{}, s=read(path);
  if(p.action)requireThat(s.revision===p.revision,'Refresh before making another decision.');
  return path==='enterprise'?enterprise(s,p,desk):handoff(s,p,ask);
}
