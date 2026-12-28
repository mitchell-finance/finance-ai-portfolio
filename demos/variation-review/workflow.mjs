// Whole GBP. Both jobs belong to the same fictional customer.
export function openCase(valuations) {
  return {
    stage: 'start', valuations, invoices: [], draft: null, receipt: null,
    other: {id:'V22-01', amount:5300, paid:0},
    history: []
  };
}
export function jobBilled(c) {
  return c.invoices.reduce((total, row) => total + row.amount, 0);
}
export function position(c) {
  const jobOpen = c.invoices.reduce((total,row)=>total+row.amount-row.paid,0);
  const unapplied = c.receipt && !c.receipt.applied ? c.receipt.amount : 0;
  const customerOpen = jobOpen+c.other.amount-c.other.paid;
  return {jobOpen,unapplied,customerOpen,net:customerOpen-unapplied};
}
function post(c) {
  if (!c.draft || c.invoices.some(row=>row.id===c.draft.id)) return false;
  c.invoices.push({...c.draft,paid:0});
  c.draft=null;
  return true;
}
export function advance(c,action) {
  const october=c.valuations['2026-10-31'].available;
  const november=c.valuations['2026-11-03'].available;
  let event;
  switch(c.stage+'/'+action){
    case 'start/review':
      c.stage='october';
      event='31 Oct · C1 supports 100 metres. B1 shows £3,200 previously billed and settled.';
      break;
    case 'october/post':
    case 'october/defer':
      c.draft={id:'V17-01',amount:october};
      if(action==='post') post(c);
      event=action==='post'?'31 Oct · Finance posted V17-01 for £5,300.':'31 Oct · Finance retained V17-01 as an unposted £5,300 draft.';
      c.stage='certificate';break;
    case 'certificate/accept':
      event='3 Nov · C2 replaces C1 and certifies 110 metres cumulatively.';
      c.stage='november';break;
    case 'november/post': {
      const amount=november-jobBilled(c);
      if(amount<=0) return false;
      const id=c.draft?.id || 'V17-02';
      c.draft={id,amount};
      if(!post(c)) return false;
      event='3 Nov · Finance posted '+id+' for £'+amount.toLocaleString('en-GB')+'.';
      c.stage='bank';break;
    }
    case 'bank/receive':
      c.receipt={id:'BR-112',amount:5300,applied:false};
      event='6 Nov · BR-112 recorded once. Customer identified, invoice confirmation requested.';
      c.stage='remittance';break;
    case 'remittance/read':
      c.stage='allocate';event='7 Nov · RA-12 identifies BR-112 and invoice V17-01.';break;
    case 'allocate/apply': {
      const target=c.invoices.find(row=>row.id==='V17-01');
      if(!target || c.receipt.applied || target.amount-target.paid<c.receipt.amount) return false;
      target.paid+=c.receipt.amount;c.receipt.applied=true;
      event='7 Nov · £5,300 allocated to V17-01 against RA-12.';
      c.stage='closed';break;
    }
    default:return false;
  }
  c.history.push(event);
  return true;
}

// Illustrative later collection terms. These do not change the invoiced value.
export function collect(c,retained,disputed) {
  if (c.stage !== "closed") throw Error("Certify, post and allocate first");
  const outstanding=position(c).jobOpen;
  const retention=retained ? 300 : 0;
  const dispute=disputed ? 200 : 0;
  const chase=outstanding-retention-dispute;
  if (chase<0) throw Error("Deductions exceed the balance");
  return {outstanding,retention,dispute,chase};
}
