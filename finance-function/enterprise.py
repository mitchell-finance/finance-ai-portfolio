"""Fictional enterprise simulation. Simulated roles are teaching controls, not login identities."""
import csv
from datetime import date, timedelta
from io import StringIO
import json
import re
from time import perf_counter, time

import engine
from engine import gbp, require

COMPANIES=tuple(dict.fromkeys(i.company for i in engine.BOOK))
FEEDS=('Excel','Xero','Business Central')
COLUMNS='id,company,customer,invoice,date,amount,balance,status,source,scope,message,receipt'
PAGE=12
DAY=date(2027,6,28)
ROLES={'assistant':'Finance assistant','controller':'Financial controller','director':'Finance director',
       'auditor':'Auditor','admin':'System administrator'}

# One fictional supplier, with an invoice distinct from Monday's blocked PB-914.
DOCS=(
    ('PB-915','Supplier invoice','North · Outlook attachment\nInvoice: PB-915\nSupplier: ST-22\nOrder: PO-415\nUnits: 50\nNet: £10,000\nVAT: £2,400\nTotal: £12,400\nBank ending: 7084'),
    ('PO-415','Approved purchase order','North · 17 June\nOrder: PO-415\nSupplier: ST-22\nUnits: 50\nUnit cost: £200\nAgreed VAT: 20%'),
    ('GR-415','Goods received','North warehouse · 24 June\nOrder: PO-415\nReceived: 50\nDamaged: 0'),
    ('ST-22','Supplier record','Finance · existing supplier file\nSupplier: ST-22\nBank ending: 3117\nContact: Saved switchboard ST-22'),
    ('PB-915-R','Replacement invoice','North · replacement attachment\nInvoice: PB-915-R\nReplaces: PB-915\nSupplier: ST-22\nOrder: PO-415\nUnits: 50\nNet: £10,000\nVAT: £2,000\nTotal: £12,000\nBank ending: 3117'),
    ('CB-22','Independent callback','Control log · outbound call to saved number\nSupplier: ST-22\nContact: Saved switchboard ST-22\nConfirmed ending: 3117\nRejected ending: 7084')
)

def extract(text):
    """Parse labelled text, preserving bank suffixes. Unsupported documents fail closed."""
    fields={}
    for line in text.splitlines()[1:]:
        key,sep,value=line.partition(': ')
        require(sep and key and value and key not in fields,'Ambiguous document. Check the original.')
        fields[key]=value
    return fields

def docs(index):
    available=DOCS[:4+int(index>=2)+int(index>=3)]
    items=[]
    by_id={}
    for ref,title,body in available:
        row=by_id[ref]=extract(body)
        items.append(dict(id=ref,title=title,text=body,fields=[dict(label=k,value=v) for k,v in row.items()]))
    return items,by_id

def match(records,ref):
    def money(v):
        require(re.fullmatch(r'£[0-9]{1,3}(?:,[0-9]{3})*',v),'Check amount format.')
        return int(v[1:].replace(',',''))
    inv,po,gr,supplier=(records[k] for k in (ref,'PO-415','GR-415','ST-22'))
    net=money(po['Unit cost'])*int(po['Units'])
    pct=int(po['Agreed VAT'].removesuffix('%'))
    require(net*pct%100==0,'This exercise uses whole pounds only.')
    vat=net*pct//100
    bank=supplier['Bank ending']
    call=records.get('CB-22',{})
    original=records['PB-915']
    checks=[]
    def check(label,passed,detail):
        checks.append(dict(label=label,passed=bool(passed),detail=detail))
    check('Supplier and order', inv['Order']==po['Order']==gr['Order'] and
          inv['Supplier']==po['Supplier']==supplier['Supplier'] and inv['Invoice']==ref and
          (ref=='PB-915' or inv.get('Replaces')==original['Invoice']),f"{ref} · {inv['Supplier']} · {inv['Order']}")
    check('Three-way match',inv['Units']==po['Units'] and int(gr['Received'])-int(gr['Damaged'])==int(po['Units'])
          and money(inv['Net'])==net,f"{gr['Received']} received at {po['Unit cost']} each. Net {gbp(net)}.")
    check('VAT and total', money(inv['VAT'])==vat and money(inv['Total'])==net+vat,
          f"{pct}% of {gbp(net)} is {gbp(vat)}. Invoice shows {inv['VAT']}. Correct total {gbp(net+vat)}.")
    check('Bank details',inv['Bank ending']==bank,f"Invoice ends {inv['Bank ending']}. Supplier record ends {bank}.")
    check('Independent callback',call.get('Confirmed ending')==bank and call.get('Supplier')==supplier['Supplier']
          and call.get('Contact')==supplier['Contact'] and call.get('Rejected ending')==original['Bank ending'],
          'The saved contact confirmed the existing account and rejected the change.' if call else
          'Verify the change using the saved contact, even after a replacement arrives.')
    return checks

# The feed shapes illustrate local connector contracts. These are not vendor payloads.
def feed(source):
    rows=[]
    for i,company in enumerate(COMPANIES):
        if FEEDS[i//2]!=source: continue
        for j in range(4198):
            age=(17*j+11*i)%360
            value=100+(j*739+i*233)%5701
            paid=value if age>=30 or j%3==0 else value//2 if j%5==0 else 0
            rows.append([company,f'C{(j*7+i)%601:03}',str(20000+j),
                         (DAY-timedelta(days=age)).isoformat(),value,paid])
    columns=['entity','account','number','issued','gross','settled']
    if source=='Excel':
        stream=StringIO()
        writer=csv.writer(stream)
        writer.writerow(columns)
        writer.writerows(rows)
        data=list(csv.DictReader(StringIO(stream.getvalue())))
    elif source=='Xero':
        data=[json.loads(json.dumps(dict(zip(columns,r)))) for r in rows]
    else:
        data=json.loads(json.dumps({'value':[dict(zip(columns,r)) for r in rows]}))['value']
    for d in data:
        company,customer,invoice,issued,gross,paid=[d[c] for c in columns]
        amount,paid=int(gross),int(paid)
        require(0<=paid<=amount and amount>0,'Invalid settlement in history.')
        key='/'.join((company,customer,invoice))
        status='Paid' if amount==paid else 'Part paid' if paid else 'Open'
        yield (key,company,customer,invoice,issued,amount,amount-paid,status,source,'Group history',
               'No customer correspondence in this extract.',f'RC-{company}-{invoice}' if paid else '')

def initialise(db,sid):
    db.execute("""CREATE TABLE IF NOT EXISTS ent_history(
        id TEXT PRIMARY KEY, company TEXT, customer TEXT, invoice TEXT, date TEXT,
        amount INTEGER, balance INTEGER, status TEXT, source TEXT, scope TEXT, message TEXT, receipt TEXT)""")
    db.execute("""CREATE TABLE IF NOT EXISTS ent_session(
        sid TEXT PRIMARY KEY, touched INTEGER, state TEXT)""")
    db.execute('DELETE FROM ent_session WHERE touched < ?',(int(time())-86400,))
    db.execute("CREATE TABLE IF NOT EXISTS ent_import(id INTEGER PRIMARY KEY,elapsed REAL)")
    if not db.execute('SELECT 1 FROM ent_import').fetchone():
        start=perf_counter()
        for source in FEEDS:
            db.executemany('INSERT INTO ent_history VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',feed(source))
        db.execute('INSERT INTO ent_import VALUES(1,?)',(round((perf_counter()-start)*1000,2),))
    # Replace the twelve case-study rows on each read so B12 follows the visitor's live desk.
    late=db.execute('SELECT late FROM finance_session WHERE sid=?',(sid,)).fetchone()
    receipts=engine.BANK+((engine.LATE,) if late and late[0] else ())
    live=engine.reconcile(engine.BOOK,receipts)
    db.execute('CREATE TEMP TABLE IF NOT EXISTS ent_monday AS SELECT * FROM ent_history WHERE 0')
    db.execute('DELETE FROM ent_monday')
    db.executemany('INSERT INTO ent_monday VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        [(r['id'],r['company'],r['customer'],r['invoice'],(DAY-timedelta(days=r['days']+30)).isoformat(),
          r['amount'],r['balance'],r['status'],'Finance','Monday review',r['message'],r['bank']) for r in live])
    db.execute('CREATE TEMP VIEW IF NOT EXISTS ent_book AS SELECT * FROM ent_monday UNION ALL SELECT * FROM ent_history')

def benchmark(db):
    start=perf_counter()
    grouped=[dict(r) for r in db.execute("""SELECT company AS name, count(*) AS count, sum(amount) AS issued,
        sum(amount-balance) AS paid, sum(balance) AS open FROM ent_book GROUP BY company ORDER BY company""")]
    elapsed=round((perf_counter()-start)*1000,2)
    require(len(grouped)==6 and all(r['count']==4200 and r['issued']==r['paid']+r['open'] for r in grouped),
            'The six company control totals do not agree. Review the imported data.')
    totals={k:sum(r[k] for r in grouped) for k in ('count','issued','paid','open')}
    totals.update(scanMs=elapsed,importMs=db.execute('SELECT elapsed FROM ent_import').fetchone()[0])
    return totals,grouped

def ledger(db,params):
    clauses=[]
    args=[]
    for key,options in [('company',COMPANIES),('status',('Open','Paid','Part paid','Review','Held')),
                        ('scope',('Monday','Group history','Monday review'))]:
        value=params.get(key)
        if value in (None,'','All','all'): continue
        require(value in options,f'Choose a listed {key}.')
        clauses.append(key+'=?')
        args.append('Monday review' if value=='Monday' else value)
    q=params.get('q','')
    require(isinstance(q,str) and len(q)<=100,'Search using a short invoice or account reference.')
    if re.fullmatch(r'[0-9]{4,}',q.strip()):
        clauses.append('invoice=?')
        args.append(q.strip())
    elif q.strip():
        clauses.append('(instr(lower(id),?)>0 OR instr(lower(receipt),?)>0)')
        args.extend([q.strip().lower()]*2)
    where=' WHERE '+' AND '.join(clauses) if clauses else ''
    page=params.get('page',1)
    require(type(page) is int and page>=1,'Choose a valid page.')
    totals=db.execute('SELECT count(*) AS n, coalesce(sum(amount),0) AS issued, coalesce(sum(balance),0) AS balance FROM ent_book'+where,args).fetchone()
    pages=max(1,(totals['n']+PAGE-1)//PAGE)
    page=min(page,pages)
    rows=[dict(r) for r in db.execute('SELECT * FROM ent_book'+where+
        " ORDER BY scope DESC, date DESC, id LIMIT ? OFFSET ?",[*args,PAGE,(page-1)*PAGE])]
    detail=None
    if params.get('ref'):
        require(isinstance(params['ref'],str),'Select an invoice.')
        item=db.execute('SELECT * FROM ent_book WHERE id=?',(params['ref'],)).fetchone()
        require(item,'Select a listed invoice.')
        detail=dict(item)
    return dict(rows=rows,total=totals['n'],issued=totals['issued'],open=totals['balance'],
                pages=pages,page=page,detail=detail)

# Each issue records the independent source facts and the adjusting entry in this
# closing rehearsal. No entry is applied to the separate morning performance pack.
CLOSE=(
    ('GR-261','Missing invoice',9600,'Goods received without a bill.',
     'North accepted 80 units at £120 on GR-261. The purchase ledger has no invoice.',
     'Accrue the receipt and reverse the accrual when the bill arrives.','Inventory','Goods received, not invoiced'),
    ('D-832','Duplicate posting',4250,'A supplier invoice appears twice.',
     'West entries AP-82 and AP-83 have the same supplier, reference, delivery and amount. One delivery is evidenced.',
     'Reverse AP-83 and leave AP-82 in place.','Trade creditors','Supplies'),
    ('J-018','Cost allocation',3100,'The transport cost went to the wrong job.',
     'South delivery note DN-62 names job B. Journal J-018 used job A.',
     'Transfer the cost to job B. Total profit is unchanged.','Freight · job B','Freight · job A'),
    ('IC-32','Intercompany',18000,'North recorded a charge that East omitted.',
     'East confirms June service on certificate SC-32. North recorded £18,000. East recorded £0.',
     'Recognise the East charge before eliminating the matched pair.','Service costs · East','Due to North · East'),
    ('P-125','Prepayment',11000,'A full year of cover was expensed in June.',
     'Midlands paid £12,000 for 12 equal months from 1 June. Only £1,000 belongs to June.',
     'Defer eleven months to the prepayment schedule.','Prepayments','Insurance expense'),
    ('R-149','Revenue cut-off',8750,'An advance was recognised as income.',
     'Wales received £8,750 on 24 June. The contract delivery date and customer acceptance are in July.',
     'Defer the amount until the service is delivered.','Service revenue','Contract liability'),
    ('BS-55','Unexplained movement',6000,'Suspense increased by £6,000.',
     'East bank statement BK-55 and deposit agreement DA-11 trace the debit to a refundable property deposit.',
     'Reclassify the deposit and clear the suspense item.','Refundable deposits','Suspense'),
    ('JE-19','Unposted journal',1400,'Depreciation is missing.',
     'North asset register FA-19 shows £16,800 annual depreciation. The £1,400 monthly journal is still a draft.',
     'Include June depreciation once.','Depreciation','Accumulated depreciation')
)

def close_items(state):
    items=[]
    for ref,title,amount,issue,evidence,remedy,debit,credit in CLOSE:
        entries=[dict(account=debit,debit=amount,credit=0),dict(account=credit,debit=0,credit=amount)]
        items.append(dict(id=ref,title=title,amount=amount,issue=issue,evidence=evidence,remedy=remedy,
                          resolved=ref in state['entries'],postings=entries))
    return items

STAGES=('inbox','blocked','corrected','verified','checked','approved','signed')
FLOW={
    'inbox':('prepare','Prepare payment proposal','Compare the invoice with the order, delivery and saved supplier record.','assistant'),
    'blocked':('correct','Obtain corrected invoice','Replace the overstated VAT and retain the original evidence.','controller'),
    'corrected':('verify','Verify by callback','Use the existing supplier number. Record the fictional callback independently.','controller'),
    'verified':('check','Check the proposal','Check the revised £12,000 and pass the proposal to a director.','controller'),
    'checked':('approve','Approve proposal','Approve an internal payment proposal. No money will move.','director'),
    'approved':('sign','Sign off the rehearsal','Check all eight journal pairs and sign this separate close simulation.','director'),
    'signed':('audit','Verify the evidence','Check segregation of duties and reperform the reconciliation.','auditor')
}
STORY={
    'inbox':'Check supplier bill PB-915. Do the amount and bank details agree with the original records?',
    'blocked':'Hold the payment. VAT is overstated by £400 and the bank account has changed.',
    'corrected':'The replacement totals £12,000. Confirm the bank details through the saved contact before proceeding.',
    'verified':'The callback confirmed the account ending 3117. The replacement now needs an independent check.',
    'checked':'The controller checked £12,000. Only a director can approve the internal proposal.',
    'approved':'The £12,000 proposal is approved. Review the separate June close rehearsal before signing.',
    'signed':'The June rehearsal is signed. The supplier proposal remains internal. No payment or journal has left the exercise.'
}

def fresh():
    return dict(stage='inbox',role='assistant',revision=0,entries={},trail=[],prepared='',checked='',approved='',audited=False)

def log(state,event):
    minute=len(state['trail'])
    state['trail'].append(dict(actor=ROLES[state['role']],event=event,
                               time=f'{(9+minute//60)%24:02}:{minute%60:02}',sequence=minute+1))

def choices(s):
    stage=s['stage']
    role=s['role']
    defs=[] if s['audited'] else [FLOW[stage]]
    if stage=='approved' and len(s['entries'])<len(CLOSE):
        defs=[('resolve','Review a close item','Inspect the source before accepting a proposed adjustment.','controller')]
    if stage not in ('inbox','approved','signed') and role in ('assistant','controller'):
        defs.append(('challenge','Try self-approval','Test whether a preparer or checker can approve this payment.',role))
    defs.append(('scan','Reconcile the import','Re-read every source row and verify the stored values.','admin'))
    return [dict(id=k,label=l,hint=h,role=r,enabled=role==r) for k,l,h,r in defs]

def validate_signoff(s):
    require((s['prepared'],s['checked'],s['approved'])==('assistant','controller','director'),
             'Check the preparation, review and approval history.')
    require(all(c['passed'] for c in match(docs(3)[1],'PB-915-R')),'Check the replacement invoice.')
    require(s['entries']=={r['id']:r['postings'] for r in close_items(s)},
            'Resolve each of the eight exceptions against its source first.')
    for pair in s['entries'].values():
        require(sum(r['debit']-r['credit'] for r in pair)==0,'Unbalanced adjustment. Keep the close open.')

def verify_import(db):
    for source in FEEDS:
        items={row[0]:tuple(row) for row in db.execute('SELECT * FROM ent_history WHERE source=?',(source,))}
        for expected in feed(source):
            require(items.pop(expected[0],None)==expected,'Historical ledger differs from the imported source.')
        require(not items,'Unexpected extra records in the ledger.')

def act(db,s,params):
    action=params.get('action')
    if not action:return s
    require(type(params.get('revision')) is int and params['revision']==s['revision'],
            'The exercise changed in another tab. Refresh and inspect the latest decision.')
    revision=s['revision']+1
    if action=='reset':
        s=fresh()
    elif action=='switch':
        role=params.get('role')
        require(isinstance(role,str) and role in ROLES,'Choose a listed role.')
        s['role']=role
        log(s,'Switched simulated role.')
    else:
        permitted=next((o for o in choices(s) if o['id']==action),None)
        require(permitted,'Check the current stage. That step is not available.')
        require(permitted['enabled'],f"Switch to {ROLES[permitted['role']]} for this step.")
        if action=='scan':
            verify_import(db)
            log(s,'All 25,188 imported records matched their source by reference and value.')
        elif action=='challenge':
            require(s['role']!='director','Select a preparer or checker.')
            log(s,'Blocked self-approval. A director must review the checked proposal.')
        elif action=='resolve':
            item=next((r for r in close_items(s) if r['id']==params.get('id')),None)
            require(item and not item['resolved'],'Choose an unresolved item from the close list.')
            s['entries'][item['id']]=item['postings']
            log(s,f"{item['id']} · accepted a balanced {gbp(item['amount'])} rehearsal adjustment.")
        elif action=='audit':
            validate_signoff(s)
            verify_import(db)
            s['audited']=True
            log(s,'Rechecked the import, separate roles, supplier documents and eight balanced adjustments.')
        else:
            if action=='prepare':
                s['prepared']=s['role']
                require(not all(c['passed'] for c in match(docs(0)[1],'PB-915')),'Expected blocked source document.')
            if action in ('verify','check','approve'):
                require(all(c['passed'] for c in match(docs(3)[1],'PB-915-R')),'The evidence does not support approval.')
            if action=='check':
                require(s['prepared'] and s['role']!=s['prepared'],'Independent check required.')
                s['checked']=s['role']
            if action=='approve':
                require(s['prepared'] and s['checked'] and s['role'] not in (s['prepared'],s['checked']),
                        'A different person must approve.')
                s['approved']=s['role']
            if action=='sign':validate_signoff(s)
            s['stage']=STAGES[STAGES.index(s['stage'])+1]
            log(s,STORY[s['stage']])
    s['revision']=revision
    return s

def network(db,s,metrics,docs,checks):
    routes=[]
    def route(src,dest,method,status,detail,payload,response):
        routes.append({'from':src,'to':dest,'method':method,'status':status,'detail':detail,
                       'request':payload,'response':response})
    for source,fmt in zip(FEEDS,('CSV','Local JSON','Local value array')):
        count,total=db.execute('SELECT count(*),sum(amount) FROM ent_history WHERE source=?',(source,)).fetchone()
        route(source,'Finance',fmt,'Complete',f'{count:,} historical invoices. {gbp(total)} issued.',
              dict(feed=source,format=fmt),dict(rows=count,issued=total))
    route('Outlook','Finance','Text extraction','Complete','Parsed supplier attachment and retained its source.',
          dict(attachment=docs[0]['id']),dict(fields=docs[0]['fields']))
    route('SharePoint','Finance','Document match','Complete' if all(c['passed'] for c in checks) else 'Held',
          'Compare the order and delivery against the supplier record.',
          dict(references=[d['id'] for d in docs]),dict(checks=checks))
    route('Finance','SQL','SQLite query','Complete','Combine the history with the twelve Monday invoices.',
          dict(groupBy='company',morningRows=12),dict(count=metrics['count'],open=metrics['open']))
    stage=s['stage']
    route('Finance','Teams','Local approval queue','Complete' if s['approved'] else 'Ready' if s['checked'] else 'Held',
          'Review the internal proposal. No message is sent.',
          dict(reference='PB-915-R' if STAGES.index(stage)>=2 else 'PB-915',preparedBy=s['prepared']),
          dict(checkedBy=s['checked'],approvedBy=s['approved'],stage=stage))
    route('SQL','Power BI','Local summary','Complete' if stage=='signed' else 'Held',
          'Rehearse publication of the close summary after sign-off.',
          dict(period='June 2027',resolved=len(s['entries'])),dict(released=stage=='signed',externalWrites=0))
    return routes

def agents(db,s,m):
    passed=len(s['entries'])
    desk=[dict(r) for r in db.execute('SELECT * FROM ent_monday')]
    receipts=sum(r['amount']-r['balance'] for r in desk)
    queued=sum(r['balance'] for r in desk if r['status']=='Review')
    low=min(r['value'] for r in engine.treasury(receipts,desk))
    profit=engine.commercial()
    return [
        dict(name='Financial controller',status='Complete' if s['approved'] else 'Ready' if s['checked'] else 'Held',
             finding=f"{m['count']:,} invoices reconcile. "+('The supplier proposal is approved.' if s['approved'] else 'A separate director must approve the supplier proposal.')),
        dict(name='Credit control',status='Ready',finding=f"Monday’s twelve invoices include {gbp(queued)} for internal review. No reminders have been sent."),
        dict(name='Cash allocation',status='Complete',finding=f"Monday’s {gbp(receipts)} of receipts are included once in the group totals. North and Midlands share reference 1068."),
        dict(name='Accounts payable',status='Complete' if s['checked'] else 'Held',
             finding='Replacement checked against the saved supplier.' if s['checked'] else 'Do not pay PB-915. Inspect the original and replacement evidence.'),
        dict(name='Treasury',status='Complete' if low>=engine.FLOOR else 'Held',
             finding=f"Monday’s cash projection reaches a low of {gbp(low)} against a {gbp(engine.FLOOR)} floor. The separate supplier case is excluded."),
        dict(name='Commercial finance',status='Ready',
             finding=f"Monday’s margin is {profit['margin']}%. Trace the {gbp(-profit['variance'])} shortfall before attributing a cause."),
        dict(name='Month-end close',status='Complete' if passed==8 else 'Held',
             finding=f'{passed} of 8 adjustments accepted. Verify the source and both journal lines.'),
        dict(name='Audit and assurance',status='Complete' if s['audited'] else 'Ready' if s['stage']=='signed' else 'Held',
             finding='Reperformed the checks.' if s['audited'] else 'Audit the signed close and compare the original import.'),
        dict(name='Board reporting',status='Complete' if s['stage']=='signed' else 'Held',
             finding='The rehearsal close is signed. The Monday board paper remains independent.' if s['stage']=='signed' else 'Keep the rehearsal accounts on hold until all entries have been approved.')]

def handle(db,sid,params):
    require(isinstance(params,dict),'Supply the request as a JSON object.')
    with engine.transaction(db):
        initialise(db,sid)
        stored=db.execute('SELECT state FROM ent_session WHERE sid=?',(sid,)).fetchone()
        s=act(db,json.loads(stored[0]) if stored else fresh(),params)
        db.execute('INSERT OR REPLACE INTO ent_session VALUES(?,?,?)',(sid,int(time()),json.dumps(s)))
        data=ledger(db,{} if params.get('action')=='reset' else params)
        metrics,companies=benchmark(db)
        stage=s['stage']
        index=STAGES.index(stage)
        documents,details=docs(index)
        checks=match(details,'PB-915-R' if index>=2 else 'PB-915')
        metrics.update(exceptions=len(CLOSE)-len(s['entries']))
        summary=STORY[stage]
        if stage=='approved' and not metrics['exceptions']:
            summary='All eight entries balance. The finance director can sign the rehearsal.'
        if s['audited']:summary='The auditor rechecked the import, approval roles and eight journals. No live records changed.'
        return dict(revision=s['revision'],role=s['role'],roles=[dict(id=k,name=n) for k,n in ROLES.items()],
                    actions=choices(s),stage=stage,summary=summary,metrics=metrics,companies=companies,
                    ledger=data,detail=data['detail'],documents=documents,checks=checks,close=close_items(s),
                    signed=stage=='signed',audited=s['audited'],audit=s['trail'],agents=agents(db,s,metrics),
                    integrations=network(db,s,metrics,documents,checks))

def context(db,sid):
    state=handle(db,sid,{})
    return dict(scope='Enterprise receivables include Monday invoices once. PB-915 and the June close are separate rehearsals. GBP.',
                metrics={k:v for k,v in state['metrics'].items() if not k.endswith('Ms')},
                stage=state['stage'],summary=state['summary'],signed=state['signed'],role=state['role'],
                payable=dict(id='PB-915',original=12400,correct=12000,checks=state['checks']),
                exceptions=[dict(id=r['id'],title=r['title'],amount=r['amount']) for r in state['close'] if not r['resolved']])
