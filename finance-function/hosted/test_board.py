"""Check the hosted finance planning module against private preview calculations."""
from pathlib import Path
import json
import random
import sqlite3
import subprocess
import sys

folder = Path(__file__).resolve().parent
sys.path.insert(0,str(folder.parent))
import engine, strategy

checker = """
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const mod=await import(pathToFileURL(process.argv[1]).href);
const store=new Map();
global.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
let n=0, d;
for(const [desk,body,expected] of JSON.parse(fs.readFileSync(0,'utf8'))){
 d=desk;
 const actual=JSON.parse(JSON.stringify(await mod.board(body,desk)));
 assert.deepEqual(actual,expected);
 n++;
}
for(const body of [{action:'apply',revision:d.revision,version:0,changes:{}},
 {action:'apply',changes:{wage:true}},{action:'apply',changes:{salary:0}},{action:'apply',changes:{fake:1}},
 {action:'delete'},{unexpected:1},{action:'apply',changes:null}]){
 await assert.rejects(()=>mod.board(body,d));
}
const old=Date.now;
Date.now=()=>old()+86400001;
const expired=await mod.board({},d);
assert.equal(expired.version,0);
assert.equal(expired.inputs.vol,2500);
console.log(n+' exact browser/Python comparisons, 7 rejection cases and 24h expiry passed');
"""
def main():
    db=sqlite3.connect(':memory:')
    db.row_factory=sqlite3.Row
    rng=random.Random(7729)
    cases=[]
    sid='board-sample'
    desk=engine.snapshot(db,sid)
    version=0
    def compare(changes=None):
        nonlocal version
        body={} if changes is None else dict(action='apply',changes=changes,version=version,revision=desk['revision'])
        result=strategy.handle(db,sid,body,desk)
        cases.append((desk,body,result))
        version=result['version']
    compare()
    for action in 'run approve late approve lose recover replay report'.split():
        desk=engine.act(db,sid,action,desk['revision'])
        compare()
        compare(dict(late=1,early=1,lost=1,wage=10,cut=40000,tax=50000))
    for i in (0,1,2):
        compare({k:spec[i] for k,spec in strategy.FIELDS.items()})
    for _ in range(200):
        compare({k:rng.randint(lo,hi) for k,(_,lo,hi) in strategy.FIELDS.items()})
    compare()
    subprocess.run(['node','--input-type=module','-e',checker,str(folder/'board.js')],check=True,
                   input=json.dumps(cases).encode('utf-8'))
    db.close()
if __name__=='__main__':
    main()
