// A fresh ledger per rehearsal. All amounts in integer pence.
export const source = [
  { id: "S101", customer: "North", version: 1, pence: 120000 },
  { id: "S102", customer: "South", version: 2, pence: 82500 },
  { id: "S103", customer: "West", version: 1, pence: 160000 },
];
export function ledger() {
  const records = new Map();
  const list = () =>
    Array.from(records.values(), (r) => ({ ...r })).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
  function put(row) {
    if (
      !row ||
      !/^S[0-9]{3}$/.test(row.id) ||
      typeof row.id !== "string" ||
      !["North", "South", "West", "East"].includes(row.customer) ||
      !Number.isSafeInteger(row.version) ||
      row.version < 1 ||
      !Number.isSafeInteger(row.pence) ||
      row.pence < 1
    )
      return [422, "Invalid invoice"];
    const prior = records.get(row.id);
    if (prior && prior.version > row.version)
      return [409, "Older version rejected"];
    if (prior && prior.version === row.version)
      return prior.pence === row.pence && prior.customer === row.customer
        ? [200, "Already applied"]
        : [409, "Conflicting payload"];
    const { id, version, customer, pence } = row;
    records.set(id, { id, customer, version, pence });
    return prior ? [200, "Updated"] : [201, "Created"];
  }
  return { list, put };
}
// A total can agree despite a duplicate, a stale version or a misdirected invoice.
export function gaps(records, expected = source) {
  const ids = new Set([...expected, ...records].map(row=>row.id));
  return [...ids].filter(id=>{
    const matches=records.filter(row=>row.id===id);
    const original=expected.find(row=>row.id===id);
    return !original || matches.length!==1 ||
      ['customer','pence','version'].some(field=>matches[0][field]!==original[field]);
  });
}
export const faults = [
  "Duplicate request",
  "Missing invoice",
  "Wrong customer",
  "Lost response",
  "Service unavailable",
  "Out-of-order update",
];
export function simulation(index) {
  const db=ledger(), events=[], trace=[];
  const expected=source.map(row=>({...row}));
  const [a,b,c]=source;
  function record(request,response,attempt) {
    const id='REQ-'+String(trace.length+1).padStart(2,'0');
    const stored=db.list().find(row=>row.id===request.id) || null;
    trace.push({id,attempt,request:{...request},response,stored});
    events.push(id+' · '+attempt+' · '+request.id+' · v'+request.version+
      ' · '+request.customer+' → '+response);
  }
  function send(row,attempt='PUT',lost=false) {
    const [code,message]=db.put(row);
    record(row,lost?'Timeout after write':code+' '+message,attempt);
  }
  send(a);
  if(index===1)record(b,'Omitted before sending','Source check');
  else if(index===2)send({...b,customer:'East'});
  else if(index===4)record(b,'503 unavailable before write','PUT');
  else send(b,'PUT',index===3);
  send(c);
  if(index===0)send(b,'Duplicate PUT');
  if(index===5)send({...b,version:1,pence:80000},'Late PUT');
  return {
    events, trace, expected, list:db.list,
    recover(){
      if(index===2)expected[1].version=3;
      send(expected[1],index===2 && !trace.some(e=>e.request.version===3)
        ? 'Approved correction' : 'Retry PUT');
      const rows=db.list();
      events.push('GET /invoices → '+rows.length+' records · '+gaps(rows,expected).length+' unmatched');
    },
  };
}
