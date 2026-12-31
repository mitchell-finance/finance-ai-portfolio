// Private preview and static edition share the same fictional figures and field limits.
// All cash movements are whole pounds. A scenario never updates the source ledger.
const fields = {
 late:[0,0,1], early:[0,0,1], lost:[0,0,1], tax:[0,0,200000], wage:[0,0,40],
 cut:[0,0,80000], vol:[2500,1,100000], staff:[5,1,500], minutes:[8,1,120],
 review:[3,0,120], errors:[6,0,100], remaining:[2,0,100], fix:[20,0,180],
 salary:[38000,1,250000], overtime:[40,0,5000], rate:[30,1,250],
 setup:[12500,0,1000000], current:[240,0,50000], future:[580,0,50000]
};
const key='mfops3_board', expiry=86400000;
const defaults=()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[0]]));
const valid=changes=>changes && typeof changes==='object' && !Array.isArray(changes) &&
 Object.entries(changes).every(([name,n])=>Object.hasOwn(fields,name) && Number.isInteger(n) &&
 n>=fields[name][1] && n<=fields[name][2]);
const money=n=>(n<0?'−':'')+'£'+Math.abs(n).toLocaleString('en-GB');
// Round halves to even, including negative profits.
function rounded(n,d){
 const a=Math.abs(n), q=Math.floor(a/d), r=a%d;
 return Math.sign(n)*(q+Number(2*r>d || (2*r===d && q%2===1)));
}
function tenth(v){
 // Match single-decimal float presentation, including exact binary ties.
 return Number.isInteger(v*4)?rounded(v*40,4)/10:Number(v.toFixed(1));
}
function stress(d,a){
 const {opening,floor}=d.metrics;
 let base=opening,value=opening;
 const line=80000-a.cut;
 const moves=[...d.forecast.map(f=>f.change),80000,-120000];
 const rows=[
  ['28 Jun','Bank receipts','Bank',0,'B10 and B11. B12 enters only when West pays.'],
  ['29 Jun','Payroll','Payroll',rounded(moves[1]*a.wage,100),'Additional payroll is a cash assumption only.'],
  ['30 Jun','Approved suppliers','AP',-120000*a.early,'A separate £120,000 due on 6 July can move here. PB-914 stays blocked.'],
  ['1 Jul','Tax payment','Tax',-a.tax,'Add an unexpected demand to the scheduled £100,000 payment.'],
  ['2 Jul','North 1069','Promise',-moves[4]*a.late,'A 30-day delay moves the full receipt beyond this forecast.'],
  ['5 Jul','New order deposit','Plan 01',-80000*a.lost,'Fictional deposit on a new contract. It is outside the invoice book and June sales.'],
  ['6 Jul','Supplier instalment','Plan 02',120000*a.early,'A fictional instalment within trade creditors. If paid in June it cannot leave again.']
 ].map(([date,name,ref,delta,note],i)=>{
  const movement=moves[i];
  base+=movement;
  value+=movement+delta;
  return {date,name,ref,note,movement,delta,value,base,gap:Math.max(floor-value,0)};
 });
 const {value:low,gap:cover,date}=rows.reduce((l,r)=>r.value<l.value?r:l);
 const first=rows.find(r=>r.gap)?.date??null, short=Math.max(0,cover-line);
 const decision=short?'Find another '+money(short)+' beyond the facility.':
  first?'Confirm access to '+money(cover)+' of the facility.':
  'Keep '+money(low-floor)+' of headroom under review.';
 const explanation=(first?'Act before '+first+'. ':'')+'The lowest balance is '+money(low)+' on '+date+
  ', before any drawdown. The cash reserve is '+money(floor)+'.';
 return {rows,line,floor,decision,explanation,first,low,date,cover,short,opening,
  baseLow:Math.min(...rows.map(r=>r.base)),end:value};
}
function economics(a){
 // Units of 1/6000 hour preserve exact input cents of minutes and rates.
 const scale=6000, before=a.minutes*100+a.errors*a.fix,after=a.review*100+a.remaining*a.fix;
 function tally(volume,review=after,cost=a.future*scale){
  const released=(before-review)*volume;
  const avoided=Math.max(0,Math.min(released,a.overtime*scale));
  const gross=avoided*a.rate, net=gross+a.current*scale-cost;
  const year=net*12-a.setup*scale;
  return {hours:tenth(released/scale),avoidable:tenth(avoided/scale),freed:tenth((released-avoided)/scale),
   capacity:rounded((released-avoided)*a.salary,scale*12*140),
   gross:rounded(gross,scale),net:rounded(net,scale),year:rounded(year,scale),
   months:net>0?Math.ceil(a.setup*scale/net):null,roi:a.setup?tenth(year*100/(scale*a.setup)):null};
 }
 const original=tally(a.vol),available=a.staff*140;
 const current=before*a.vol,future=after*a.vol;
 let warning=null;
 if(current>scale*(available+a.overtime)){
  warning='The current workload exceeds the stated team and overtime hours. Check volume or staffing before relying on the return.';
 }else if(future>scale*available+Math.max(0,a.overtime*scale-Math.max(0,current-future))){
  warning='The new workload exceeds available hours. Price any extra staffing before relying on the return.';
 }else if(current<a.overtime*scale){
  warning='Removable overtime exceeds current process hours. Check the monthly assumption.';
 }
 const scenarios=[
  ['As entered',original],
  ['Half the volume',tally(Math.max(1,Math.floor(a.vol/2)))],
  ['Two more minutes per review',tally(a.vol,after+200)],
  ['20% higher running cost',tally(a.vol,after,a.future*scale*6/5)],
  ['No overtime removed',{net:a.current-a.future,year:(a.current-a.future)*12-a.setup}]
 ].map(([name,{net,year}])=>({name,net,year}));
 return {...original,before:tenth(current/scale),after:tenth(future/scale),available,warning,scenarios};
}
function paper(d){
 const {metrics:m,source,records,checks}=d,p=source.commercial;
 const assets=[
  ['Bank',m.opening,m.opening+m.cash,'Bank before and after the listed receipts'],
  ['Trade receivables',m.issued,m.receivables,'Twelve invoices less cleared receipts'],
  ['Stock',285000,285000,'Illustrative inventory register'],
  ['Equipment',790000,790000,'Illustrative carrying value']
 ];
 const creditors=[
  ['Trade creditors',350000,350000,'£95k due, £120k instalment, £48k blocked, £87k other'],
  ['Payroll payable',145000,145000,'Tuesday payroll'],
  ['Tax payable',100000,100000,'Thursday tax bill']
 ];
 const pnl=[
  ['Sales',p.sales,p.sales,'June sales ledger, independent of aged invoices'],
  ...p.lines.map(([label,plan,actual])=>[label,-plan,-actual,'June cost ledger']),
  ['Gross profit',p.expected,p.actual,'Sales less the three direct costs'],
  ['Overheads',-95000,-95000,'Illustrative operating expenses'],
  ['Operating profit',p.expected-95000,p.actual-95000,'Gross profit less overheads']
 ];
 const funding=[
  ['Term loan',400000,400000,'Illustrative long-term borrowing'],
  ['Share capital',500000,500000,'Illustrative opening capital'],
  ['Retained earnings',790000,790000,'Illustrative earnings before June'],
  ['June result',p.actual-95000,p.actual-95000,'Operating profit. No interest or profit tax in this illustration.']
 ];
 const sum=(lines,i=2)=>lines.reduce((n,x)=>n+x[i],0);
 if([1,2].some(i=>sum(assets,i)!==sum([...creditors,...funding],i))){
  throw Error('Balance sheet differs. Review the illustration before preparing the paper.');
 }
 const ic=source.intercompany.reduce((n,[,a,b])=>n+a-b,0);
 const overdue=records.reduce((n,r)=>n+(r.days>0?r.balance:0),0);
 const aged=[['Current',0,0],['1–14 days',1,14],['15–30 days',15,30],['31+ days',31,100000]].map(([title,lo,hi])=>{
  const rows=records.filter(r=>r.days>=lo&&r.days<=hi&&r.balance)
   .map(({id:ref,days,balance,reason})=>({ref,days,balance,reason}));
  return {title,rows,value:rows.reduce((n,r)=>n+r.balance,0)};
 });
 return {pnl,assets,creditors,funding,total:sum(assets),wc:sum(assets.slice(0,3))-sum(creditors),
  overdue,aged,ic,blocked:source.payables.bill.amount,receipts:source.receipts,checks,
  ready:d.phase==='reported'&&(d.integration?.confirmed??true)};
}
function read(){
 let saved;
 try{saved=JSON.parse(sessionStorage.getItem(key));}catch{saved=null;}
 if(saved&&Number.isSafeInteger(saved.version)&&saved.version>=0&&
   Number.isFinite(saved.expires)&&saved.expires>Date.now()&&saved.expires<=Date.now()+expiry&&
   valid(saved.inputs)&&Object.keys(saved.inputs).length===Object.keys(fields).length)return saved;
 sessionStorage.removeItem(key);
 return {inputs:defaults(),version:0};
}
export async function board(body,desk){
 if(!body || typeof body!=='object'||Array.isArray(body)||
    Object.keys(body).some(k=>!['action','version','revision','changes'].includes(k))){
  throw Error('Check the scenario fields and retry.');
 }
 const {action='read',changes={}}=body;
 if(!['read','apply','reset'].includes(action))throw Error('Select a valid scenario action.');
 let {inputs,version}=read();
 if(action!=='read'){
  if(!valid(changes))throw Error('Use whole numbers inside each displayed range.');
  if(body.version!==version || body.revision!==desk.revision){
   throw Error('This scenario has changed in another tab. Refresh and review the figures.');
  }
  inputs=action==='reset'?defaults():{...inputs,...changes};
  version++;
 }
 const result={inputs,fields,version,revision:desk.revision,phase:desk.phase,metrics:desk.metrics,
  cash:stress(desk,inputs),returnCase:economics(inputs),board:paper(desk)};
 if(action!=='read')sessionStorage.setItem(key,JSON.stringify({inputs,version,expires:Date.now()+expiry}));
 return result;
}
