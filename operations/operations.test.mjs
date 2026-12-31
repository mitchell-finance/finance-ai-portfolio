import test from 'node:test'
import assert from 'node:assert/strict'
import {invoices,receipts} from './records.mjs'
import {analyse,reconcile,classify,review} from './analysis.mjs'
import {act,view,start,upsert} from './engine.mjs'
const run=(...actions)=>actions.reduce(act,start())

test('book equals cash plus staff review plus holds',()=>{
  const d=analyse()
  assert.equal(new Set(d.rows.map(r=>r.company)).size,6)
  assert.deepEqual(d.totals,{issued:120000000,cash:23500000,open:96500000,held:66500000,candidate:30000000})
  assert.deepEqual(d.eligible.map(r=>r.id),['Midlands/A01/1068','South/A08/1075','Wales/A09/1076','West/A11/1078'])
  assert.deepEqual(d.held.map(r=>r.invoice),['1069','1071','1072','1073','1074','1077','1079'])
})
test('same customer and invoice in a different company is untouched',()=>{
  const {rows}=analyse()
  assert.equal(rows[0].open,0)
  assert.equal(rows[2].open,12000000)
  assert.equal(rows[3].open,6000000)
  assert.equal(rows[3].flag,'Promise')
})
test('unmatched, duplicate or overpaid records stop the batch',()=>{
  const [r]=receipts
  assert.throws(()=>reconcile(invoices,[r,r]),/repeated/)
  assert.throws(()=>reconcile([...invoices,invoices[0]],[]),/Duplicate/)
  for(const patch of [{company:'West'},{customer:'A99'},{amount:0},{amount:1.5},{amount:21000001}])
    assert.throws(()=>reconcile(invoices,[{...r,...patch}]))
})
test('model can abstain and can miss a negation',()=>{
  assert.equal(classify('Will settle the balance').label,'Promise')
  assert.equal(classify('Wrong charge').label,'Dispute')
  assert.equal(classify('Please').label,'Unsure')
  assert.equal(classify('Do not send a statement').label,'Documents')
})
test('rules veto the document label for paid, promised, invalid and current entries',()=>{
  const r=analyse().eligible[0]
  for(const patch of [{open:0},{flag:'Promise'},{flag:'Unknown'},{days:0},{days:null},{message:'Unknown'}])
    assert.notEqual(review({...r,...patch}).route,'Review')
})
test('approval must match every amount, key and revision',()=>{
  assert.throws(()=>run('queue'),/approval/)
  for(const field of ['pence','revision','key']){
    const s=run('approve')
    s.approved[0][field]=0
    assert.throws(()=>act(s,'queue'),/approval/)
  }
})
test('new cash cancels approval and requires a new batch',()=>{
  const s=run('approve','late')
  assert.equal(s.approved,null)
  assert.throws(()=>act(s,'queue'),/approval/)
  assert.deepEqual(view(s).totals,{issued:120000000,cash:29500000,open:90500000,held:66500000,candidate:24000000})
  assert.throws(()=>act(s,'late'))
  assert.equal(run('approve','late','approve','queue','report').tasks.length,3)
})
test('lost response blocks the board, replay creates no duplicates',()=>{
  const s=run('approve','timeout')
  assert.equal(s.tasks.length,4)
  assert.throws(()=>act(s,'report'),/Reconcile/)
  assert.throws(()=>act(s,'late'))
  assert.throws(()=>act(s,'queue'))
  const replay=act(act(s,'retry'),'retry')
  assert.deepEqual(replay.tasks,s.tasks)
  assert.equal(act(replay,'report').phase,'board')
  assert.throws(()=>upsert(s.tasks,[{...s.tasks[0],pence:1}]),/Conflicting/)
})
test('offsetting amount errors fail line-level sign-off',()=>{
  const s=run('approve','queue')
  s.tasks[0].pence+=1
  s.tasks[1].pence-=1
  assert.equal(view(s).posted,view(s).totals.candidate)
  assert.throws(()=>act(s,'report'),/Reconcile/)
})
test('identical task count and value with one wrong key still fail',()=>{
  const s=run('approve','queue')
  s.tasks[0].key='other'
  assert.throws(()=>act(s,'report'),/Reconcile/)
})
