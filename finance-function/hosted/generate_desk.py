"""Compile fictional evidence and allowed actions from the tested Python workflow.

Run from any directory with Python 3.11+. Uses an isolated memory-only ledger.
Use --check with Node.js 22+ and Python 3.12+ for browser model parity.
Approval, reconciliation, retries and forecasting still run in the visitor's tab.
"""
from collections import deque
from contextlib import closing
import json
from pathlib import Path
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
import server
import classifier
import treasury


def key(snapshot):
    late = len(snapshot['source']['receipts']) == 3
    held = snapshot['source']['payables']['quarantined']
    return f"{snapshot['phase']}-{int(late)}{int(held)}"


def compile_graph(db):
    pool=[]
    ids={}
    def index(record):
        encoded=json.dumps(record,ensure_ascii=False,sort_keys=True)
        if encoded not in ids:
            ids[encoded]=len(pool)
            pool.append(record)
        return ids[encoded]
    def run(path):
        sid=':'.join(path) or 'morning'
        snap=server.review(db,sid)
        for action in path:
            snap=server.review(db,sid,action,snap['revision'])
        return snap
    start=run(())
    graph={}
    routes=deque([((),start)])
    fields=('phase','headline','summary','actions','metrics','forecast','records','report','checks','source','ai')
    while routes:
        path,snap=routes.popleft()
        name=key(snap)
        if name in graph:
            continue
        node=graph[name]=dict(data={k:index(snap[k]) for k in fields},
                              agents=[index(a) for a in snap['agents']],edges={})
        for option in snap['actions']:
            action=option['id']
            next_path=(*path,action)
            next_snap=run(next_path)
            extra=next_snap['audit'][len(snap['audit']):]
            node['edges'][action]=dict(target=key(next_snap),events=index([[e['actor'],e['event']] for e in extra]))
            routes.append((next_path,next_snap))
    return dict(start=key(start),initial=start['audit'],pool=pool,graph=graph,
                rules=classifier.RULES,evaluation=classifier.evaluation(),history=treasury.history())


def check_parity():
    import tempfile
    import subprocess
    with tempfile.TemporaryDirectory() as tmp:
        d=Path(tmp)
        fixtures=[]
        db=server.connect(':memory:')
        for i,steps in enumerate(['run approve send report','run hold approve lose recover replay report','run approve hold late approve lose recover replay replay replay report','run approve late approve send hold replay report','run approve late approve lose hold recover report','run approve late hold approve send report','run approve lose recover hold report','run approve late approve lose recover replay reset run approve send report']):
            r=server.review(db,str(i))
            def snap(r):
                return dict(r,treasuryIllustration=treasury.scenario(r,3))
            states=[snap(r)]
            for action in steps.split():
                r=server.review(db,str(i),action,r['revision'])
                states.append(snap(r))
            fixtures.append(dict(steps=steps.split(),states=states))
        fixtures[0]['forecasts']=[treasury.scenario(fixtures[0]['states'][-1],i) for i in range(6)]
        db.close()
        (d/'cases.json').write_text(json.dumps(fixtures))
        (d/'desk.mjs').write_bytes((HERE/'desk.js').read_bytes())
        (d/'desk-data.json').write_bytes((HERE/'desk-data.json').read_bytes())
        (d/'run.mjs').write_text("""
    import {desk} from './desk.mjs';
    import fs from 'node:fs';
    import assert from 'node:assert/strict';
    const read=x=>JSON.parse(fs.readFileSync(x,'utf8'));
    globalThis.fetch=async x=>({ok:true,json:()=>read(x)});
    const m=new Map();
    globalThis.sessionStorage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
    let n=0;
    for(const {steps,states,forecasts} of read('cases.json')){
            m.clear();
            assert.deepEqual(await desk('export'),states[0]);
            for(const [i,action] of steps.entries()){
                    if(action==='reset')m.set('mfops3_board','stale');
                    await desk('action',{action,revision:i});
                    await assert.rejects(desk('action',{action,revision:i}));
                    assert.deepEqual(await desk('export'),states[i+1]);
                    if(action==='reset')assert(!m.has('mfops3_board'));
                    n++;
            }
            for(const [kept,expected] of (forecasts||[]).entries())assert.deepEqual(await desk('treasury',{kept}),expected);
    }
    const evals=await desk('evaluation');
    for(const {expected,...row} of evals.results)assert.deepEqual(await desk('classify',{text:row.text}),row);
    console.log('Verified',n,'steps all fields, stale revisions, reset, all 30 text and six treasury checks.');
    const v=JSON.parse(m.get('mfops3_desk'));
    v.tasks[0].amount-=1;v.tasks[1].amount+=1;
    m.set('mfops3_desk',JSON.stringify(v));
    await assert.rejects(desk('state'));
    v.until=Date.now()-1000;m.set('mfops3_desk',JSON.stringify(v));
    assert.equal((await desk('state')).phase,'morning');
    console.log('Rejected offsetting differences and cleared expired state.');
    """)
        proc=subprocess.run(['node','run.mjs'],cwd=d,capture_output=True,text=True,encoding='utf8')
        print(proc.stdout,proc.stderr[:1300])
        if proc.returncode:raise SystemExit(proc.returncode)

if __name__=='__main__':
    if '--check' in sys.argv:
        check_parity()
        raise SystemExit()
    with closing(server.connect(':memory:')) as db:
        out=compile_graph(db)
    path=HERE/'desk-data.json'
    path.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print(len(out['graph']), 'states,', path.stat().st_size,'bytes')
