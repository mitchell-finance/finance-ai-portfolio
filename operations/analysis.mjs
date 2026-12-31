import {invoices,receipts,samples} from './records.mjs'
const words=s=>s.toLowerCase().match(/[a-z]+/g)||[]
const classes=Object.entries(samples).map(([label,examples])=>{
  const tokens=words(examples.join(' ')), terms=new Map()
  for(const w of tokens) terms.set(w,(terms.get(w)||0)+1)
  return {label,terms,n:tokens.length}
})
const vocab=new Set(words(Object.values(samples).flat().join(' ')))

// Multinomial naive Bayes with equal class priors and Laplace smoothing.
export function classify(message){
  const clues=[...new Set(words(message).filter(w=>vocab.has(w)))]
  const scores=classes.map(({label,terms,n})=>({
    label,log:clues.reduce((s,w)=>s+Math.log(((terms.get(w)||0)+1)/(n+vocab.size)),0)
  })).sort((a,b)=>b.log-a.log)
  return {label:clues.length>=2 && scores[0].log-scores[1].log>=Math.log(3) ? scores[0].label : 'Unsure',clues}
}
const key=r=>[r.company,r.customer,r.invoice].join('/')
export const sum=(rows,field)=>rows.reduce((a,r)=>a+r[field],0)
export function check(ok,reason){if(!ok)throw Error(reason)}
export function reconcile(book,bank){
  const map=new Map(),seen=new Set()
  for(const row of book){
    const id=key(row)
    check(!map.has(id),'Duplicate invoice key')
    check(Number.isSafeInteger(row.issued)&&row.issued>0,'Invalid invoice amount')
    map.set(id,{...row,id,open:row.issued,cash:0,refs:[]})
  }
  for(const r of bank){
    check(r.ref && !seen.has(r.ref),'Missing or repeated bank reference')
    seen.add(r.ref)
    const row=map.get(key(r))
    check(row,'Unmatched bank entry')
    check(Number.isSafeInteger(r.amount)&&r.amount>0&&r.amount<=row.open,'Invalid receipt amount')
    row.refs.push(r.ref)
    row.cash+=r.amount
    row.open-=r.amount
  }
  return [...map.values()]
}
export function review(row){
  const model=classify(row.message)
  const reason= !row.open ? 'Cash clears this invoice'
    : row.flag==='Promise' ? 'Agreed payment date still ahead'
    : row.flag==='Dispute' ? 'Dispute recorded in the ledger'
    : row.flag!=='Open' ? 'Unrecognised ledger status'
    : !Number.isInteger(row.days)||row.days<=0 ? 'No overdue balance established'
    : model.label==='Promise' ? 'Check the promised payment date'
    : model.label==='Dispute' ? 'Resolve the complaint first'
    : model.label==='Unsure' ? 'Ask the account manager to interpret the message'
    : null
  return {...row,model,reason:reason||'Overdue and open with a document request',route:!row.open?'Settled':reason?'Hold':'Review'}
}
export function analyse(book=invoices,bank=receipts){
  const rows=reconcile(book,bank).map(review)
  const eligible=rows.filter(r=>r.route==='Review')
  const held=rows.filter(r=>r.route==='Hold')
  const totals={issued:sum(rows,'issued'),cash:sum(rows,'cash'),open:sum(rows,'open'),
    held:sum(held,'open'),candidate:sum(eligible,'open')}
  check(Number.isSafeInteger(totals.issued)&&totals.issued===totals.cash+totals.held+totals.candidate,'Totals do not reconcile')
  return {rows,eligible,held,totals}
}
