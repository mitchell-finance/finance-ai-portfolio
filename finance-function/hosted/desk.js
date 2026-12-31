// Browser simulation. Fictional records and report text come from generate_desk.py.
// The local Python download demonstrates a real HTTP boundary and two databases.
const KEY='mfops3_desk';
const TTL=24*60*60*1000;
let loading;
async function fixture(){
  if(!loading)loading=fetch('./desk-data.json').then(r=>{
    if(!r.ok)throw Error('The fictional invoice book could not load. Refresh to retry.');
    return r.json();
  }).catch(e=>{loading=null;throw e});
  return loading;
}
function check(ok,reason){if(!ok)throw Error(reason)}
const sum=(rows,key)=>rows.reduce((v,r)=>v+r[key],0);
function fresh(f,revision=0){
  return {node:f.start,revision,audit:[...f.initial],attempts:[],tasks:[],confirmed:[],approval:null};
}
function read(f){
  const raw=sessionStorage.getItem(KEY);
  if(raw){
    const s=JSON.parse(raw);
    if(Number.isFinite(s.until)&&s.until>Date.now()&&Object.hasOwn(f.graph,s.node))return s;
    sessionStorage.removeItem(KEY);
    sessionStorage.removeItem('mfops3_board');
  }
  return fresh(f);
}
function evidence(f,s){
  const n=f.graph[s.node];
  const out=Object.fromEntries(Object.entries(n.data).map(([k,i])=>[k,f.pool[i]]));
  out.agents=n.agents.map(i=>f.pool[i]);
  return out;
}
function batch(data){
  // A bank reference is unique. Invoice numbers can repeat across companies.
  const {records,metrics,source}=data;
  const bank=new Set(), book=new Map(records.map(r=>[r.id,r.amount]));
  check(book.size===records.length,'Duplicate invoice key.');
  for(const [ref,id,value] of source.receipts){
    check(!bank.has(ref)&&book.has(id)&&value>0&&value<=book.get(id),'Check the bank statement.');
    book.set(id,book.get(id)-value);
    bank.add(ref);
  }
  check(records.every(r=>r.balance===book.get(r.id))&&sum(records,'balance')===metrics.receivables&&
    sum(records,'amount')===metrics.cash+metrics.receivables,'Balances do not reconcile.');
  const tasks=records.filter(r=>r.status==='Review').map(r=>({
    key:r.id,amount:r.balance,revision:bank.has('B12')?2:1
  }));
  check(sum(tasks,'amount')===metrics.review&&metrics.held+metrics.review===metrics.receivables,
    'Open amounts differ from the review.');
  return tasks;
}
function verify(saved,expected){
  check(Array.isArray(saved)&&saved.length===expected.length&&
    expected.every(t=>saved.some(v=>v.key===t.key&&v.amount===t.amount&&v.revision===t.revision)),
    'Check every CRM reference, balance and revision before reporting.');
}
function advance(f,s,{action,revision}){
  check(revision===s.revision,'This review has changed. Refresh before acting.');
  if(action==='reset'){
    sessionStorage.removeItem('mfops3_board');
    return fresh(f,revision+1);
  }
  const edges=f.graph[s.node].edges;
  check(typeof action==='string'&&Object.hasOwn(edges,action),'This action is unavailable. Check the current stage.');
  const edge=edges[action], proposed=batch(evidence(f,s));
  if(action==='approve')s.approval=proposed;
  if(action==='late'){
    check(!s.tasks.length,'Recover the saved batch before changing balances.');
    s.approval=null;
  }
  if(['send','lose','recover','replay','report'].includes(action)){
    verify(s.approval,proposed);
    if(action==='report'){
      verify(s.confirmed,proposed);
      verify(s.tasks,proposed);
    }else{
      // Simulate a successful write before the lost acknowledgement. Retries
      // reuse references. A changed amount on an existing key fails closed.
      if(s.tasks.length)verify(s.tasks,proposed);
      const tasks=new Map(s.tasks.map(t=>[t.key,t]));
      for(const task of proposed)tasks.set(task.key,task);
      s.tasks=[...tasks.values()];
      verify(s.tasks,proposed);
      if(action!=='lose')s.confirmed=structuredClone(s.tasks);
      s.attempts.push({
        id:'TX-'+String(s.attempts.length+1).padStart(2,'0'),
        action:action==='recover'?'Recover':action==='replay'?'Replay':'Batch write',
        outcome:action==='lose'?'No reply':'Confirmed',
        count:proposed.length,amount:sum(proposed,'amount')
      });
    }
  }
  for(const [actor,event] of f.pool[edge.events]){
    const t=510+s.audit.length;
    const time=[Math.floor(t/60)%24,t%60].map(x=>String(x).padStart(2,'0')).join(':');
    s.audit.push({time,actor,event});
  }
  s.revision++;s.node=edge.target;
  return s;
}
function snapshot(f,s){
  const out=evidence(f,s);
  const expected=batch(out);
  const ok=['confirmed','reported'].includes(out.phase);
  if(ok){
    verify(s.approval,expected);
    verify(s.confirmed,expected);
    verify(s.tasks,expected);
  }
  const integration={confirmed:ok,available:true,tasks:s.tasks,attempts:s.attempts};
  return {...out,integration,confirmed:s.confirmed,revision:s.revision,audit:s.audit};
}
function classify(f,raw){
  check(typeof raw==='string'&&raw.trim()&&[...raw.trim()].length<=500,'Enter a fictional message of 1 to 500 characters.');
  const text=raw.trim(),words=t=>t.toLowerCase().match(/[a-z]+/g)||[];
  const vocab=new Set();
  const classes=Object.entries(f.evaluation.training).map(([name,examples])=>{
    const tokens=words(examples.join(' ')),counts=new Map();
    for(const w of tokens){
      vocab.add(w);
      counts.set(w,1+(counts.get(w)||0));
    }
    return {name,counts,n:tokens.length};
  });
  const terms=[...new Set(words(text).filter(t=>vocab.has(t)))];
  const ranked=classes.map(c=>({
    label:c.name, score:terms.reduce((v,t)=>v+Math.log(((c.counts.get(t)||0)+1)/(c.n+vocab.size)),0)
  })).sort((a,b)=>b.score-a.score);
  const label=terms.length>=2&&ranked[0].score-ranked[1].score>=Math.log(3)?ranked[0].label:'Unsure';
  const guard=f.rules.find(([pattern])=>new RegExp(pattern,'i').test(text));
  const reason=guard?guard[1]:{
    Documents:'Check the ledger and bank before adding an internal task.',
    Promise:'Check the agreed payment date first.',
    Dispute:'Resolve the dispute before any reminder.',
    Unsure:'Too little evidence for a reliable suggestion. Ask the account manager.'
  }[label];
  return {text,label,terms,decision:label==='Documents'&&!guard?'Internal review':'Hold',reason,guarded:!!guard};
}
function forecast(features,fit){
  const dist=h=>((h.kept-features.kept)/5)**2+((h.overdue-features.overdue)/30)**2+((h.size-features.size)/150000)**2;
  const peers=fit.slice().sort((a,b)=>dist(a)-dist(b)||a.ref.localeCompare(b.ref)).slice(0,15);
  return {peers,probability:sum(peers,'ontime')/peers.length};
}
function treasury(f,out,kept){
  const fit=f.history.slice(0,180),baseRate=sum(fit,'ontime')/fit.length;
  const test=f.history.slice(180).map(row=>({
    ref:row.ref,observed:row.ontime,estimate:forecast(row,fit).probability
  }));
  // Accumulate small errors separately, as in Python's compensated float sum.
  function brier(baseline){
    let sum=0,correction=0;
    for(const t of test){
      const error=((baseline?baseRate:t.estimate)-t.observed)**2;
      const next=sum+error;
      correction+=sum>=error?(sum-next)+error:(error-next)+sum;
      sum=next;
    }
    return (sum+correction)/test.length;
  }
  const evaluation={test,baseline:brier(true),model:brier(false),baseRate};
  const invoice=out.records.find(r=>r.id==='North/A02/1069');
  const features={kept:/^[0-5]$/.test(String(kept))?Number(kept):3,size:invoice.balance,overdue:invoice.days};
  return {features,...forecast(features,fit),evaluation,forecast:out.forecast,
    blocked:out.source.payables.bill.amount,floor:out.metrics.floor,revision:out.revision};
}
export async function desk(path,body={}){
  const f=await fixture();
  if(path==='classify')return classify(f,body.text);
  if(path==='evaluation')return structuredClone(f.evaluation);
  check(['state','action','export','treasury'].includes(path),'Unknown exercise.');
  let state=read(f);
  if(path==='action')state=advance(f,state,body);
  const out=snapshot(f,state);
  if(path==='action'||!state.until){
    state.until=Date.now()+TTL;
    sessionStorage.setItem(KEY,JSON.stringify(state));
  }
  if(path==='treasury')return structuredClone(treasury(f,out,body.kept));
  if(path==='export')out.treasuryIllustration=treasury(f,out,3);
  return structuredClone(out);
}
