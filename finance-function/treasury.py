"""Neighbour-based promise reliability using a fixed fictional collections history."""
from functools import lru_cache
import csv
from pathlib import Path

def forecast_at(row,history):
    # Three observable features, known before the customer promises to pay.
    def distance(a):
        return ((a['kept']-row['kept'])/5)**2 + ((a['overdue']-row['overdue'])/30)**2 + ((a['size']-row['size'])/150000)**2
    peers=sorted(history,key=lambda p:(distance(p),p['ref']))[:15]
    return sum(a['ontime'] for a in peers)/len(peers),peers

@lru_cache(maxsize=1)
def history():
    with Path(__file__).with_name('promises.csv').open(encoding='utf8') as f:
        return [{k:v if k=='ref' else int(v) for k,v in row.items()} for row in csv.DictReader(f)]

@lru_cache(maxsize=1)
def backtest():
    fit=history()[:180]
    base=sum(p['ontime'] for p in fit)/len(fit)
    tests=[]
    for event in history()[180:]:
        p,_=forecast_at(event,fit)
        tests.append(dict(ref=event['ref'],observed=event['ontime'],estimate=p))
    def brier(constant):
        return sum(((base if constant else t['estimate'])-t['observed'])**2 for t in tests)/len(tests)
    return dict(test=tests,baseline=brier(True),model=brier(False),baseRate=base)

def scenario(snapshot,kept):
    invoice=next(r for r in snapshot['records'] if r['id']=='North/A02/1069')
    features=dict(kept=kept,size=invoice['balance'],overdue=invoice['days'])
    p,peers=forecast_at(features,history()[:180])
    return dict(features=features,probability=p,peers=peers,evaluation=backtest(),
        forecast=snapshot['forecast'],blocked=snapshot['source']['payables']['bill']['amount'],
        floor=100000,revision=snapshot['revision'])
