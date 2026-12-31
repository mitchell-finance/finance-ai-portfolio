"""Recalculate the fictional board evidence without importing application code."""
import json
from collections import Counter
import sys

def verify(data):
    def require(ok,reason):
        if not ok: raise ValueError(reason)
    records=data['records']
    totals=data['metrics']
    source=data['source']
    require(data['phase']=='reported' and data['report'],'Prepare the board report first')
    cash=Counter()
    seen=set()
    for ref,key,value in source['receipts']:
        require(ref not in seen and value>0,'Invalid or repeated bank reference')
        cash[key]+=value
        seen.add(ref)
    ids=set()
    expected={}
    version=2 if 'B12' in seen else 1
    for r in records:
        k='/'.join((r['company'],r['customer'],r['invoice']))
        require(k==r['id'] and k not in ids,'Invoice reference mismatch')
        ids.add(k)
        require(r['amount']-cash[k]==r['balance']>=0,'Invalid invoice balance')
        if r['status']=='Review':
            require(r['balance']>0 and r['days']>0 and r['flag']=='Open','Invalid review task')
            expected[k]=(r['balance'],version)
    require(set(cash)<=ids and len(ids)==12,'Missing source records')
    issued=sum(r['amount'] for r in records)
    review=sum(t[0] for t in expected.values())
    held=sum(r['balance'] for r in records if r['status']=='Held')
    require(issued==1200000==totals['issued'] and sum(cash.values())==totals['cash'],'Invalid ledger totals')
    require(issued-totals['cash']==totals['receivables']==review+held,'Balance difference')
    require(held==totals['held'] and review==totals['review']==totals['approved'],'Approval totals differ')
    for entries in (data['confirmed'],data['integration']['tasks']):
        require(len(entries)==len(expected)==totals['tasks'] and
                {x['key']:(x['amount'],x['revision']) for x in entries}==expected,'CRM task mismatch')
    require(data['integration']['confirmed'],'CRM has no current confirmation')
    closing=totals['opening']
    for day in data['forecast']:
        closing+=day['change']
        require(closing==day['value'],'Forecast movement mismatch')
    require(closing==totals['forecast'] and min(d['value'] for d in data['forecast'])==totals['low'],'Cash forecast mismatch')
    p=source['commercial']
    require(p['sales']-sum(x[2] for x in p['lines'])==p['actual'] and
            sum(x[1]-x[2] for x in p['lines'])==totals['variance']==-40000,'Profit bridge mismatch')
    require(sum(a-b for _,a,b in source['intercompany'])==18000,'Month-end exception missing')
    require(source['payables']['blocked'],'Changed bank details released')
    return f"Reconciled {len(ids)} invoices, {len(expected)} tasks worth £{review:,}, closing forecast £{closing:,}. Month-end remains open."

if __name__=='__main__':
    with open(sys.argv[1],encoding='utf8') as f:
        print(verify(json.load(f)))
