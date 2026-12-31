"""Cash stress tests, board paper and automation economics for the fictional review.

The scenario is a decision aid. It can change assumptions, never the source ledger.
Currency is whole GBP. Rounding takes place only when presenting results.
"""
import json
from fractions import Fraction
from math import ceil

# Default, minimum, maximum. Scenario switches are integers, not truthy strings.
FIELDS = {
    'late': (0, 0, 1), 'early': (0, 0, 1), 'lost': (0, 0, 1),
    'tax': (0, 0, 200000), 'wage': (0, 0, 40), 'cut': (0, 0, 80000),
    'vol': (2500, 1, 100000), 'staff': (5, 1, 500),
    'minutes': (8, 1, 120), 'review': (3, 0, 120),
    'errors': (6, 0, 100), 'remaining': (2, 0, 100),
    'fix': (20, 0, 180), 'salary': (38000, 1, 250000),
    'overtime': (40, 0, 5000), 'rate': (30, 1, 250),
    'setup': (12500, 0, 1000000), 'current': (240, 0, 50000),
    'future': (580, 0, 50000)
}

def money(n):
    return ('−' if n < 0 else '') + f'£{abs(n):,}'


def stress(snapshot, a):
    """Preserve forecast timing. The early-payment shock moves an existing item."""
    m = snapshot['metrics']
    base = m['opening']
    case = base
    pay = -snapshot['forecast'][1]['change']
    line = 80000 - a['cut']
    events = [
        ('28 Jun', 'Bank receipts', 'Bank', 0, 'B10 and B11. B12 enters only when West pays.'),
        ('29 Jun', 'Payroll', 'Payroll', -round(Fraction(pay * a['wage'], 100)), 'Additional payroll is a cash assumption only.'),
        ('30 Jun', 'Approved suppliers', 'AP', -120000*a['early'], 'A separate £120,000 due on 6 July can move here. PB-914 stays blocked.'),
        ('1 Jul', 'Tax payment', 'Tax', -a['tax'], 'Add an unexpected demand to the scheduled £100,000 payment.'),
        ('2 Jul', 'North 1069', 'Promise', -snapshot['forecast'][4]['change']*a['late'], 'A 30-day delay moves the full receipt beyond this forecast.'),
        ('5 Jul', 'New order deposit', 'Plan 01', -80000*a['lost'], 'Fictional deposit on a new contract. It is outside the invoice book and June sales.'),
        ('6 Jul', 'Supplier instalment', 'Plan 02', 120000*a['early'], 'A fictional instalment within trade creditors. If paid in June it cannot leave again.')
    ]
    changes = [d['change'] for d in snapshot['forecast']] + [80000, -120000]
    rows = []
    for (date, name, ref, adjustment, note), change in zip(events, changes):
        base += change
        case += change + adjustment
        rows.append(dict(date=date, name=name, ref=ref, note=note, movement=change,
                         delta=adjustment, value=case, base=base, gap=max(m['floor']-case,0)))
    low = min(rows,key=lambda r:r['value'])
    first = next((r['date'] for r in rows if r['gap']),None)
    short = max(0,low['gap']-line)
    if short:
        decision = f"Find another {money(short)} beyond the facility."
    elif first:
        decision = f"Confirm access to {money(low['gap'])} of the facility."
    else:
        decision = f"Keep {money(low['value']-m['floor'])} of headroom under review."
    detail = (f"Act before {first}. " if first else '') + (
        f"The lowest balance is {money(low['value'])} on {low['date']}, before any drawdown. "
        f"The cash reserve is {money(m['floor'])}.")
    return dict(rows=rows, line=line, floor=m['floor'], decision=decision, explanation=detail,
                first=first, low=low['value'], date=low['date'], cover=low['gap'], short=short,
                opening=m['opening'], baseLow=min(r['base'] for r in rows), end=case)


def economics(a):
    """Release counts include avoided rework. Only removable overtime is cash."""
    before = Fraction(a['minutes']*100+a['errors']*a['fix'],6000)
    after = Fraction(a['review']*100+a['remaining']*a['fix'],6000)
    hourly = Fraction(a['salary'], 12*140)
    def tally(volume, review=after, monthly=a['future']):
        released = (before-review)*volume
        avoided = max(0,min(released,a['overtime']))
        gross = avoided*a['rate']
        net = gross + a['current'] - monthly
        payback = ceil(a['setup']/net) if net>0 else None
        return dict(hours=round(float(released),1), avoidable=round(float(avoided),1),
                    freed=round(float(released-avoided),1),
                    capacity=round((released-avoided)*hourly), gross=round(gross),
                    net=round(net), year=round(net*12-a['setup']), months=payback,
                    roi=round(float((net*12-a['setup'])*100/a['setup']),1) if a['setup'] else None)
    base=tally(a['vol'])
    teamHours=a['staff']*140
    current=before*a['vol']
    future=after*a['vol']
    warning=None
    if current > teamHours+a['overtime']:
        warning='The current workload exceeds the stated team and overtime hours. Check volume or staffing before relying on the return.'
    elif future > teamHours+max(0,a['overtime']-max(0,current-future)):
        warning='The new workload exceeds available hours. Price any extra staffing before relying on the return.'
    elif current<a['overtime']:
        warning='Removable overtime exceeds current process hours. Check the monthly assumption.'
    scenarios=[
        ('As entered',base),
        ('Half the volume',tally(max(1,a['vol']//2))),
        ('Two more minutes per review',tally(a['vol'],after+Fraction(2,60))),
        ('20% higher running cost',tally(a['vol'],monthly=Fraction(a['future']*6,5))),
        ('No overtime removed',dict(year=(a['current']-a['future'])*12-a['setup'],net=a['current']-a['future']))
    ]
    return dict(**base,before=round(float(current),1),after=round(float(future),1),
                available=teamHours,warning=warning,scenarios=[dict(name=n,net=v['net'],year=v['year']) for n,v in scenarios])


def paper(snapshot):
    m=snapshot['metrics']
    p=snapshot['source']['commercial']
    # Supporting trial balance. Only the reviewed invoice portfolio and its bank
    # receipts move between opening and current. The extra lines are assumptions.
    assets = [('Bank',m['opening'],m['opening']+m['cash'],'Bank before and after the listed receipts'),
              ('Trade receivables',m['issued'],m['receivables'],'Twelve invoices less cleared receipts'),
              ('Stock',285000,285000,'Illustrative inventory register'),
              ('Equipment',790000,790000,'Illustrative carrying value')]
    creditors = [('Trade creditors',350000,350000,'£95k due, £120k instalment, £48k blocked, £87k other'),
                 ('Payroll payable',145000,145000,'Tuesday payroll'),
                 ('Tax payable',100000,100000,'Thursday tax bill')]
    pnl = [('Sales',p['sales'],p['sales'],'June sales ledger, independent of aged invoices')]
    pnl.extend((label,-plan,-actual,'June cost ledger') for label,plan,actual in p['lines'])
    pnl.extend([('Gross profit',p['expected'],p['actual'],'Sales less the three direct costs'),
                ('Overheads',-95000,-95000,'Illustrative operating expenses'),
                ('Operating profit',p['expected']-95000,p['actual']-95000,'Gross profit less overheads')])
    funding = [('Term loan',400000,400000,'Illustrative long-term borrowing'),
               ('Share capital',500000,500000,'Illustrative opening capital'),
               ('Retained earnings',790000,790000,'Illustrative earnings before June'),
               ('June result',p['actual']-95000,p['actual']-95000,'Operating profit. No interest or profit tax in this illustration.')]
    total=sum(x[2] for x in assets)
    if any(sum(x[i] for x in assets)!=sum(x[i] for x in creditors+funding) for i in (1,2)):
        raise ValueError('Balance sheet differs. Review the illustration before preparing the paper.')
    wc=sum(x[2] for x in assets[:3])-sum(x[2] for x in creditors)
    gap=sum(x[1]-x[2] for x in snapshot['source']['intercompany'])
    overdue=sum(r['balance'] for r in snapshot['records'] if r['days']>0)
    aged=[]
    for title,lo,hi in [('Current',0,0),('1–14 days',1,14),('15–30 days',15,30),('31+ days',31,100000)]:
        rows=[r for r in snapshot['records'] if lo<=r['days']<=hi and r['balance']]
        aged.append(dict(title=title,value=sum(r['balance'] for r in rows),rows=[
            dict(ref=r['id'],days=r['days'],balance=r['balance'],reason=r['reason']) for r in rows]))
    return dict(pnl=pnl,assets=assets,creditors=creditors,funding=funding,total=total,wc=wc,
                overdue=overdue,aged=aged,ic=gap,blocked=snapshot['source']['payables']['bill']['amount'],
                receipts=snapshot['source']['receipts'],checks=snapshot['checks'],
                ready=snapshot['phase']=='reported' and snapshot.get('integration',{}).get('confirmed',True))


def handle(db,sid,params,snapshot):
    if type(params)!=dict or set(params)-{'action','version','revision','changes'}:
        raise ValueError('Check the scenario fields and retry.')
    action=params.get('action','read')
    if action not in ('read','reset','apply'):
        raise ValueError('Select a valid scenario action.')
    db.execute('''CREATE TABLE IF NOT EXISTS finance_strategy(
               sid TEXT PRIMARY KEY REFERENCES finance_session(sid) ON DELETE CASCADE,
               version INTEGER NOT NULL, payload TEXT NOT NULL)''')
    defaults={k:v[0] for k,v in FIELDS.items()}
    row=db.execute('SELECT version,payload FROM finance_strategy WHERE sid=?',(sid,)).fetchone()
    version,inputs=(row[0],json.loads(row[1])) if row else (0,defaults.copy())
    if action!='read':
        changes=params.get('changes',{})
        if type(changes)!=dict or not all(k in FIELDS and type(v)==int and FIELDS[k][1]<=v<=FIELDS[k][2] for k,v in changes.items()):
            raise ValueError('Use whole numbers inside each displayed range.')
        if action=='reset':
            inputs=defaults.copy()
        else:
            inputs.update(changes)
        if (type(params.get('version'))!=int or version!=params['version'] or
            type(params.get('revision'))!=int or snapshot['revision']!=params['revision']):
            raise ValueError('This scenario has changed in another tab. Refresh and review the figures.')
        db.execute('SAVEPOINT strategy_write')
        try:
            live=db.execute('SELECT revision FROM finance_session WHERE sid=?',(sid,)).fetchone()
            if not live or live[0]!=snapshot['revision']:
                raise ValueError('The ledger has changed. Refresh before changing the scenario.')
            saved=db.execute('''INSERT INTO finance_strategy(sid,version,payload) VALUES(?,?,?)
                ON CONFLICT(sid) DO UPDATE SET version=excluded.version,payload=excluded.payload
                WHERE finance_strategy.version=?''',(sid,version+1,json.dumps(inputs),version))
            if saved.rowcount!=1:
                raise ValueError('Another tab changed the assumptions. Refresh before continuing.')
            db.execute('RELEASE strategy_write')
            version+=1
        except Exception:
            db.execute('ROLLBACK TO strategy_write')
            db.execute('RELEASE strategy_write')
            raise
    return dict(inputs=inputs,fields=FIELDS,version=version,revision=snapshot['revision'],phase=snapshot['phase'],
                metrics=snapshot['metrics'],cash=stress(snapshot,inputs),returnCase=economics(inputs),board=paper(snapshot))


def context(db,sid,snapshot):
    r=handle(db,sid,{},snapshot)
    c,b,v=r['cash'],r['board'],r['returnCase']
    return dict(scope='Monday 12-invoice illustration. Whole GBP. Stress assumptions change forecast only. No drawdown or payment.',
        cashScenario={k:c[k] for k in ('opening','line','low','date','first','cover','short','floor','end','decision')},
        scenarioChanges={k:r['inputs'][k] for k in ('late','early','tax','cut','lost','wage')},
        dailyGBP={d['date']:d['value'] for d in c['rows']},
        boardReady=b['ready'],overdue=b['overdue'],workingCapital=b['wc'],assets=b['total'],
        unresolvedIntercompany=b['ic'],commercial=b['pnl'],
        automationPilot={**{k:v[k] for k in ('net','year','months','hours','freed','warning')},
          'units':'monthly net cash, first-year cash after setup, payback months, monthly hours released, hours redeployable'},
        source='/strategy.html#board')
