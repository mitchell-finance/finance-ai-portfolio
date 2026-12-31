import {invoices,receipts,late} from './records.mjs'
import {analyse,sum,check} from './analysis.mjs'

// The account, invoice and review cycle identify one CRM task.
export function upsert(tasks,batch){
  const next=new Map(tasks.map(t=>[t.key,t]))
  for(const task of batch){
    const prev=next.get(task.key)
    check(!prev || (prev.pence===task.pence && prev.revision===task.revision),'Conflicting task replay')
    next.set(task.key,{...task})
  }
  return [...next.values()]
}
export function start(){
  return {revision:1,phase:'review',approved:null,tasks:[],events:['Loaded 12 invoices and two bank receipts.']}
}
export function view(state){
  const bank=state.revision===1?receipts:[...receipts,late]
  const report=analyse(invoices,bank)
  const batch=report.eligible.map(r=>({key:'28Jun/'+r.id,pence:r.open,revision:state.revision}))
  const balanced=state.tasks.length===batch.length && batch.every(task=>state.tasks.some(t=>t.key===task.key&&t.revision===task.revision&&t.pence===task.pence))
  return {...report,bank,batch,balanced,posted:sum(state.tasks,'pence')}
}
export function act(state,action){
  const change=(overrides,event)=>({...state,...overrides,events:[...state.events,event]})
  const {balanced,batch}=view(state)
  if(action==='late'){
    check(state.revision===1 && ['review','approved'].includes(state.phase),'Receipt must precede the first write')
    return change({phase:'review',revision:2,approved:null},'B12 received. Rebuilt the list and cleared any approval.')
  }
  if(action==='approve'){
    check(state.phase==='review','Review the current batch first')
    return change({phase:'approved',approved:batch},'Finance approved '+batch.length+' internal tasks for revision '+state.revision+'.')
  }
  check(JSON.stringify(state.approved)===JSON.stringify(batch),'No matching approval')
  if(action==='timeout'||action==='queue'){
    check(state.phase==='approved'&&!state.tasks.length,'Already attempted')
    const tasks=upsert(state.tasks,batch)
    return change({tasks,phase:action==='queue'?'done':'unknown'},action==='queue'?'CRM confirmed all writes.':'CRM wrote the tasks but the response was lost.')
  }
  if(action==='retry'){
    check(['unknown','done'].includes(state.phase),'No attempt to recover')
    const tasks=upsert(state.tasks,batch)
    return change({phase:'done',tasks},'Replayed the approved batch. '+(tasks.length-state.tasks.length)+' new tasks.')
  }
  if(action==='report'){
    check(state.phase==='done'&&balanced,'Reconcile the CRM before reporting')
    return change({phase:'board'},'Reconciled all task keys, amounts and approval versions.')
  }
  throw Error('Unsupported action')
}
