"""Fictional 28 June 2027 group review. One isolated SQLite ledger per visitor.

Amounts are whole GBP. The local CRM is separate from Finance's own store
of confirmed records. A write can succeed and its acknowledgement go missing.
"""
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta
import json
import time
import uuid

import crm
from classifier import predict


@dataclass(frozen=True)
class Invoice:
    company: str
    customer: str
    number: str
    amount: int
    days: int
    flag: str
    message: str

    @property
    def key(self):
        return f'{self.company}/{self.customer}/{self.number}'


# Shared with the existing public operations exercise. Two subsidiaries
# deliberately use the same invoice and customer numbers.
BOOK = (
    Invoice('North','A01','1068',210000,16,'Open','Please send our statement and an invoice copy.'),
    Invoice('North','A02','1069',135000,12,'Promise','We will settle by Friday.'),
    Invoice('Midlands','A01','1068',120000,20,'Open','Can we have a copy of the outstanding invoice?'),
    Invoice('Midlands','A04','1071',85000,8,'Promise','The balance will be paid next week.'),
    Invoice('East','A05','1072',160000,33,'Dispute','We dispute the delivery charge.'),
    Invoice('East','A06','1073',95000,0,'Open','Please send a statement.'),
    Invoice('South','A07','1074',115000,17,'Open','We reject this charge and need a credit.'),
    Invoice('South','A08','1075',45000,7,'Open','Please send the missing invoice copy.'),
    Invoice('Wales','A09','1076',75000,41,'Open','Please send another statement.'),
    Invoice('Wales','A10','1077',65000,9,'Open','We will pay the balance next week.'),
    Invoice('West','A11','1078',60000,14,'Open','Could we have the invoice copy?'),
    Invoice('West','A12','1079',35000,11,'Open','Ring us about June.'),
)
BANK = (('B10','North/A01/1068',210000), ('B11','Midlands/A04/1071',25000))
LATE = ('B12','West/A11/1078',60000)
START = datetime(2027, 6, 28, 8, 30)
FLOOR = 100000
OPENING = 185000


def require(condition, message):
    if not condition:
        raise ValueError(message)


def gbp(n):
    return ('−' if n < 0 else '') + f'£{abs(n):,}'


def reconcile(book, bank):
    """Apply matched cash before interpreting an inbox label."""
    balances = {i.key: i.amount for i in book}
    require(len(balances) == len(book), 'Duplicate ledger key. Check the source invoices.')
    refs = set()
    applied = {}
    for ref, key, value in bank:
        require(ref and ref not in refs, 'Repeated bank reference. Check the statement.')
        require(key in balances, 'Unmatched receipt. Check company, customer and invoice.')
        require(type(value) is int and 0 < value <= balances[key], 'Check the receipt amount before allocating.')
        balances[key] -= value
        refs.add(ref)
        applied.setdefault(key, []).append(ref)
    rows = []
    for i in book:
        amount = balances[i.key]
        label = predict(i.message)
        if not amount:
            status, reason = 'Paid', 'Matched in full. Exclude from collections.'
        elif i.flag == 'Dispute' or label == 'Dispute':
            status, reason = 'Held', 'Dispute. Resolve the charge before any reminder.'
        elif i.flag == 'Promise' or label == 'Promise':
            status, reason = 'Held', 'Payment promised. Wait for the agreed date.'
        elif i.days <= 0:
            status, reason = 'Held', 'Not overdue. Answer the document request separately.'
        elif label == 'Documents':
            status, reason = 'Review', 'Overdue. Check the document request before contact.'
        else:
            status, reason = 'Held', 'Unclear reply. Ask a person to check the context.'
        rows.append(dict(id=i.key, company=i.company, name=f'{i.customer} · {i.number}',
                         customer=i.customer, invoice=i.number, days=i.days, flag=i.flag,
                         message=i.message, model=label, bank=', '.join(applied.get(i.key, [])),
                         amount=i.amount, balance=amount, status=status, reason=reason))
    return rows


def supplier(quarantined):
    order = {'id':'PO-414', 'units':120, 'price':400, 'received':120, 'stored':'••2048'}
    bill = {'id':'PB-914', 'units':120, 'amount':48000, 'requested':'••7091'}
    matched = (order['units'] == order['received'] == bill['units'] and
               bill['amount'] == order['units'] * order['price'])
    changed = bill['requested'] != order['stored']
    return dict(order=order, bill=bill, matched=matched, changed=changed,
                blocked=changed or not matched or quarantined, quarantined=bool(quarantined))


def commercial():
    # June management figures, independent of the open receivables population.
    lines = [('Materials', 455000, 477000), ('Labour', 170000, 188000), ('Freight', 65000, 65000)]
    sales = 1000000
    expected = sales - sum(row[1] for row in lines)
    actual = sales - sum(row[2] for row in lines)
    return dict(lines=lines, sales=sales, expected=expected, actual=actual,
                variance=actual-expected, margin=actual*100//sales)


def treasury(cash, records):
    # Payroll, scheduled suppliers and tax. Friday's promise is a scenario,
    # never cleared cash. The disputed bank instruction is outside this run.
    promised = next(r['balance'] for r in records if r['id'] == 'North/A02/1069')
    balance = OPENING
    forecast = []
    for label, item, delta in [('Mon','Matched receipts',cash), ('Tue','Payroll',-145000),
                               ('Wed','Approved suppliers',-95000), ('Thu','Tax',-100000),
                               ('Fri','Assumed receipt from North A02',promised)]:
        balance += delta
        forecast.append(dict(label=label, value=balance, item=item, change=delta))
    return forecast


@contextmanager
def transaction(db):
    """A write reservation serialises compare-and-swap across browser tabs."""
    outer = db.in_transaction
    db.execute('SAVEPOINT finance' if outer else 'BEGIN IMMEDIATE')
    try:
        db.execute('''CREATE TABLE IF NOT EXISTS finance_session(
            sid TEXT PRIMARY KEY, cycle TEXT NOT NULL, touched INTEGER NOT NULL, revision INTEGER DEFAULT 0,
            phase TEXT DEFAULT 'morning', late INTEGER DEFAULT 0, approval TEXT,
            quarantined INTEGER DEFAULT 0)''')
        db.execute('''CREATE TABLE IF NOT EXISTS finance_crm(
            sid TEXT REFERENCES finance_session(sid) ON DELETE CASCADE, ref TEXT,
            amount INTEGER NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(sid,ref))''')
        db.execute('''CREATE TABLE IF NOT EXISTS finance_log(
            sid TEXT REFERENCES finance_session(sid) ON DELETE CASCADE, seq INTEGER,
            actor TEXT, event TEXT, PRIMARY KEY(sid,seq))''')
        yield
        db.execute('RELEASE finance' if outer else 'COMMIT')
    except Exception:
        db.execute('ROLLBACK TO finance' if outer else 'ROLLBACK')
        if outer:
            db.execute('RELEASE finance')
        raise


def purge(db, before):
    with transaction(db):
        for table in ('finance_log','finance_crm'):
            db.execute(f'DELETE FROM {table} WHERE sid IN (SELECT sid FROM finance_session WHERE touched < ?)', (before,))
        return db.execute('DELETE FROM finance_session WHERE touched < ?', (before,)).rowcount


def log(db, sid, actor, event):
    db.execute('INSERT INTO finance_log SELECT ?, COALESCE(MAX(seq),-1)+1, ?, ? FROM finance_log WHERE sid=?',
               (sid,actor,event,sid))


def state(db, sid):
    if db.execute('INSERT OR IGNORE INTO finance_session(sid,cycle,touched) VALUES(?,?,?)', (sid,uuid.uuid4().hex,int(time.time()))).rowcount:
        log(db,sid,'Controller','Opened the group review. Six companies and 12 invoices.')
    db.execute('UPDATE finance_session SET touched=? WHERE sid=?', (int(time.time()),sid))
    return dict(db.execute('SELECT * FROM finance_session WHERE sid=?',(sid,)).fetchone())


def batch_for(s):
    rows = reconcile(BOOK, BANK + ((LATE,) if s['late'] else ()))
    batch = {r['id']:[r['balance'],1+s['late']] for r in rows if r['status']=='Review'}
    return rows, batch


def tasks(db, sid):
    return {r['ref']:[r['amount'],r['version']] for r in
            db.execute('SELECT ref,amount,version FROM finance_crm WHERE sid=?',(sid,))}


def verify(reply, batch):
    require(isinstance(reply,list) and len(reply)==len(batch), 'Check the number of CRM records.')
    seen = set()
    for item in reply:
        require(isinstance(item,dict) and isinstance(item.get('key'),str)
                and item['key'] not in seen and type(item.get('amount')) is int
                and type(item.get('revision')) is int
                and batch.get(item['key'])==[item['amount'],item['revision']],
                'CRM detail differs. Investigate before reporting.')
        seen.add(item['key'])


def actions(s):
    phase = s['phase']
    options = []
    def add(key,label,hint):
        options.append(dict(id=key,label=label,hint=hint))
    if phase=='morning':
        add('run','Run the review','Match receipts and check the customer replies.')
    elif phase in ('review','revised'):
        add('approve','Approve internal tasks','Only staff review tasks are authorised. Nobody is contacted.')
    elif phase=='approved':
        if not s['late']:
            add('late','Add a £60,000 receipt','See what happens when West pays after approval.')
        add('lose','Simulate a lost reply','The CRM saves the tasks but its confirmation goes missing.')
        add('send','Save tasks normally','Use the simulated CRM without a fault.')
    elif phase=='lost':
        add('recover','Recover the batch','Reuse the original references and check every task.')
    elif phase=='confirmed':
        add('report','Prepare board report','Check the cash, exceptions and CRM records together.')
        add('replay','Retry the same batch','Confirm that a second attempt creates no extra tasks.')
    if phase not in ('morning','reported') and not s['quarantined']:
        add('hold','Quarantine £48,000','Reject the changed bank details and request an independent callback.')
    return options


def act(db, sid, action, revision):
    with transaction(db):
        s = state(db,sid)
        require(type(revision) is int and revision == s['revision'], 'This review has changed. Refresh before acting.')
        require(action=='reset' or action in [a['id'] for a in actions(s)], 'This action is unavailable. Check the current stage.')
        rows,batch = batch_for(s)
        signed = json.dumps(batch,sort_keys=True)
        if action=='reset':
            for table in ('finance_log','finance_crm','finance_session'):
                db.execute(f'DELETE FROM {table} WHERE sid=?',(sid,))
            s = state(db,sid)
        elif action=='run':
            s['phase']='review'
            log(db,sid,'Cash allocation','B10 clears North 1068. B11 leaves £60,000 on Midlands 1071.')
            log(db,sid,'Credit control',f'{len(batch)} internal reviews proposed. No reminders sent.')
            log(db,sid,'Payables','PB-914 blocked. Bank details differ from the supplier record.')
            log(db,sid,'Treasury','Thursday is £20,000 below the cash floor.')
        elif action=='approve':
            s.update(approval=signed,phase='approved')
            log(db,sid,'Finance',f'Approved {len(batch)} internal tasks covering {gbp(sum(v[0] for v in batch.values()))}.')
        elif action=='late':
            # A genuine outage might leave Finance in 'approved' while the CRM
            # has committed. Never change the batch under a saved key.
            require(crm.read(sid,s['cycle'])==[],
                    'The CRM already has tasks. Retry the original batch before changing balances.')
            s.update(approval=None,late=1,phase='revised')
            log(db,sid,'Cash allocation','B12 clears West 1078. Removed £60,000 from review.')
            log(db,sid,'Controller','Cancelled the previous approval. Finance must review the new list.')
        elif action=='hold':
            require(supplier(False)['changed'],'No change of bank details to check.')
            s['quarantined']=1
            log(db,sid,'Finance','Rejected the bank change. Callback requested using the existing supplier record.')
        else:
            require(s['approval']==signed, 'Approval has expired. Recheck the batch.')
            if action=='report':
                require(tasks(db,sid)==batch,'CRM detail differs. Investigate before reporting.')
                verify(crm.read(sid,s['cycle']),batch)
                s['phase']='reported'
                log(db,sid,'Assurance','All approved task keys, balances and versions match the CRM.')
                log(db,sid,'Board','Prepared an internal update with open risks.')
            else:
                prior = tasks(db,sid)
                require(not prior or prior==batch,'The saved tasks conflict with this batch. Investigate before retrying.')
                request = [dict(key=k, amount=v[0], revision=v[1]) for k,v in batch.items()]
                reply = crm.write(sid,s['cycle'],request,lost=action=='lose')
                if reply is None:
                    s['phase']='lost'
                    log(db,sid,'CRM','No reply. Keep reporting blocked until the CRM confirms the batch.')
                else:
                    verify(reply,batch)
                    db.executemany('INSERT INTO finance_crm VALUES(?,?,?,?) ON CONFLICT (sid,ref) DO NOTHING',
                                   [(sid,k,*v) for k,v in batch.items()])
                    require(tasks(db,sid)==batch,'CRM reconciliation failed.')
                    s['phase']='confirmed'
                    log(db,sid,'CRM',f'{len(batch)} tasks confirmed. Each reference appears once.')
        db.execute('UPDATE finance_session SET revision=?,phase=?,approval=?,late=?,quarantined=? WHERE sid=?',
                   (revision+1,s['phase'],s['approval'],s['late'],s['quarantined'],sid))
        return render(db,state(db,sid))


def snapshot(db,sid):
    with transaction(db):
        return render(db,state(db,sid))


def render(db,s):
    phase = s['phase']
    rows,batch = batch_for(s)
    posted = tasks(db,s['sid'])
    approved = s['approval'] == json.dumps(batch,sort_keys=True)
    reconciled = phase in ('confirmed','reported') and approved and posted==batch
    receipts = BANK + ((LATE,) if s['late'] else ())
    issued = sum(r['amount'] for r in rows)
    cash = sum(v for _,_,v in receipts)
    outstanding = sum(r['balance'] for r in rows)
    review = sum(v[0] for v in batch.values())
    held = sum(r['balance'] for r in rows if r['status']=='Held')
    hold_totals = {}
    for row in rows:
        if row['status']=='Held':
            reason = row['reason'].split('.')[0]
            hold_totals[reason] = hold_totals.get(reason,0)+row['balance']
    balanced = issued == cash + outstanding and review + held == outstanding
    require(balanced,'The ledger does not reconcile. Check receipts before continuing.')
    forecast = treasury(cash,rows)
    low = min(forecast,key=lambda r:r['value'])
    gap = low['value'] - FLOOR
    cash_note = f"Thursday is {gbp(abs(gap))} {'above' if gap>=0 else 'below'} the £100,000 floor."
    action_note = ('Keep a contingency for Friday if the promise slips.' if gap>=0 else
                   'Arrange cover before Thursday. Friday’s promise arrives too late.')
    ap = supplier(s['quarantined'])
    supplier_note = ('Bank change rejected. Verify the request on the supplier’s existing number.'
                     if ap['quarantined'] else 'Block the payment and verify the bank change independently.')
    pnl = commercial()
    # An unmatched intercompany service charge sits outside customer receivables.
    intercompany = [('IC-31',64000,64000),('IC-32',18000,0)]
    difference = sum(a-b for _,a,b in intercompany)
    count = len(batch)
    headline,summary = {
        'morning':('Your Monday finance review', 'Six companies. £1.2m invoiced. Decide who needs a call, investigate a blocked payment and brief the board on Thursday’s cash shortfall.'),
        'review':('Four accounts need a closer look.', 'North and Midlands both issued invoice 1068. Only North has been paid. Approve internal checks on £300,000 of overdue balances.'),
        'approved':(f'{count} internal tasks approved.', 'The team can save the tasks to the CRM. Test what happens if the confirmation goes missing.' if s['late'] else 'What if cash arrives before the tasks reach the CRM? Add the receipt from West to test the approval.'),
        'revised':('West has paid. Approval cancelled.', 'The bank matched £60,000 to invoice 1078. Three accounts remain. Check the revised list before approving it.'),
        'lost':('Did the CRM save the tasks?', 'The connection dropped before confirmation. Reuse the existing references to check the CRM without creating duplicates.'),
        'confirmed':(f'{count} tasks confirmed once each.', f'The CRM matches the approved list of {gbp(review)}. Prepare the board report or repeat the same request to test it.'),
        'reported':('Board report ready.', f'{gbp(cash)} received and {gbp(held)} held. The team has {count} internal tasks. No customer has been contacted.')
    }[phase]
    metrics = dict(cash=cash,issued=issued,receivables=outstanding,review=review,held=held,
                   approved=review if approved else 0,tasks=len(posted),forecast=forecast[-1]['value'],
                   margin=pnl['margin'],variance=pnl['variance'],floor=FLOOR,low=low['value'],opening=OPENING)
    crm_note = (f'{count} confirmed tasks covering {gbp(review)}.' if reconciled else
                'Confirmation missing. Recover by original reference.' if phase=='lost' else
                'No confirmed CRM records yet.')
    checks = [
        dict(label='Invoice balances',passed=balanced,detail=f'{gbp(cash)} received + {gbp(outstanding)} open = {gbp(issued)} issued.'),
        dict(label='Allocation',passed=held+review==outstanding,detail=f'{gbp(held)} held + {gbp(review)} for staff review.'),
        dict(label='Finance approval',passed=approved,detail='Every key, amount and version matches.' if approved else 'Approval needed for the current list.'),
        dict(label='CRM confirmation',passed=reconciled,detail=crm_note)
    ]
    agents = []
    def add(key,name,status,title,summary,method,evidence,finding):
        agents.append(dict(id=key,name=name,status='ready' if phase=='morning' else status,title=title,
                           summary=summary,method=method,evidence=[dict(label=k,value=v) for k,v in evidence],
                           finding=finding))
    add('controller','Financial controller','done' if approved else 'review',
        f'{gbp(review)} for review',f'{count} overdue balances need a person to check the next step.',
        'Approval is tied to each company, customer, invoice, amount and version.',
        [('Issued',gbp(issued)),('Received',gbp(cash)),('On hold',gbp(held)),('Staff review',gbp(review))],
        'Only internal work is authorised. No messages leave the system.' if approved else
        'Check the current batch. A new receipt cancels the earlier approval.')
    add('cash','Cash allocation','done',f'{gbp(cash)} matched',
        'Two companies used A01 and invoice 1068. Only North received £210,000.',
        'Match each receipt by company, customer and invoice. Block duplicates and overpayments.',
        [(f'{ref} · {key}',gbp(value)) for ref,key,value in receipts],
        'West 1078 is now paid in full.' if s['late'] else 'Midlands 1071 still has £60,000 outstanding after a part payment.')
    add('ar','Credit control','done' if reconciled else 'review',f'{gbp(held)} held back',
        'One message requests a credit. Two invoices share the same reference.',
        'A local text model suggests a category. Ledger flags, bank evidence and due dates take priority.',
        [(reason,gbp(amount)) for reason,amount in hold_totals.items()],
        'Resolve the dispute on South 1074. Never convert an unclear reply into a reminder.')
    add('ap','Accounts payable','hold','£48,000 blocked','The goods match the order. The bank details have changed.',
        'Compare purchase order, delivery and bill. Check the requested account against the supplier master.',
        [('PO-414','120 units at £400'),('Goods received','120 units'),('Bill PB-914',gbp(ap['bill']['amount'])),
         ('Known account',ap['order']['stored']),('Requested account',ap['bill']['requested'])], supplier_note)
    add('treasury','Treasury','done' if gap>=0 else 'hold',f"{gbp(low['value'])} low point",cash_note,
        'Start with £185,000 in the bank. Add matched receipts and forecast scheduled movements. Exclude the blocked bill.',
        [('Opening bank',gbp(OPENING))]+[(r['label']+' · '+r['item'],gbp(r['change'])) for r in forecast],action_note)
    add('commercial','Commercial finance','review','Margin fell from 31% to 27%',
        'June gross profit is £40,000 below budget on £1m of sales.',
        'Compare June costs at the same sales value. Separate the margin movement from outstanding invoice balances.',
        [('Budget gross profit',gbp(pnl['expected']))]+[(name+' over budget',gbp(actual-plan)) for name,plan,actual in pnl['lines']]+
        [('Actual gross profit',gbp(pnl['actual']))],'Check materials prices, quantities and labour hours before attributing a cause.')
    add('close','Month-end close','hold',f'{gbp(difference)} unmatched',
        'North recorded a service charge that East has yet to recognise.',
        'Match intercompany amounts by reference before consolidating. These charges are outside the customer ledger.',
        [(ref+' · North / East',gbp(a)+' / '+gbp(b)) for ref,a,b in intercompany],
        'Hold sign-off. Ask East to confirm service dates before posting any accrual.')
    add('assurance','Audit and assurance','done' if reconciled else 'hold',
        'CRM reconciled' if reconciled else 'Awaiting confirmation',crm_note,
        'Compare every approved reference, value and revision against the CRM. Equal totals alone cannot pass.',
        [('Batch version',str(1+s['late'])),('Proposed',str(count)),('Confirmed',str(len(posted))),
         ('Value confirmed',gbp(sum(v[0] for v in posted.values())))],
        'The board update can use the confirmed list.' if reconciled else 'Keep the report locked until all records agree.')
    add('board','Board reporting','done' if phase=='reported' else ('review' if reconciled else 'hold'),
        'Report prepared' if phase=='reported' else 'Board update',
        'The update separates cleared receipts, proposed work and unresolved risks.',
        'Build the paper from confirmed ledger and CRM balances. Flag unresolved month-end items.',
        [('Open invoices',gbp(outstanding)),('Thursday bank',gbp(low['value'])),('Gross margin',f"{pnl['margin']}%")],
        'This is a management update. The month-end close remains open.')
    report = []
    if phase=='reported':
        require(reconciled,'The CRM evidence for this report has changed.')
        report = [
            dict(title='Cash and collections',text=f'Of {gbp(issued)} invoiced, {gbp(cash)} has cleared. Of the {gbp(outstanding)} still open, {gbp(held)} is held and {gbp(review)} needs review. {crm_note} No reminders have been sent.'),
            dict(title='Liquidity decision',text=f'{cash_note} {action_note} Friday closes at {gbp(forecast[-1]["value"])} only if North A02 pays £135,000 as promised.'),
            dict(title='Supplier controls',text=f'Bill PB-914 for {gbp(ap["bill"]["amount"])} is excluded from the forecast. {supplier_note} Paying on Thursday would reduce cash to {gbp(low["value"]-ap["bill"]["amount"])}.'),
            dict(title='June margin',text=f'Gross profit is {gbp(pnl["actual"])} against a budget of {gbp(pnl["expected"])}. '
                 + ' '.join(f"Spending on {name.lower()} was {gbp(actual-plan)} over budget." for name,plan,actual in pnl['lines'] if actual>plan)
                 + ' Ask Commercial to verify prices and hours.' ),
            dict(title='Month-end decision',text=f'Keep consolidation open. East must confirm the {gbp(difference)} service charge IC-32 recorded by North. No balancing entry has been posted.')
        ]
    audit = [dict(time=(START+timedelta(minutes=r['seq'])).strftime('%H:%M'),actor=r['actor'],event=r['event'])
             for r in db.execute('SELECT * FROM finance_log WHERE sid=? ORDER BY seq',(s['sid'],))]
    return dict(revision=s['revision'],phase=phase,headline=headline,summary=summary,actions=actions(s),
                metrics=metrics,forecast=forecast,agents=agents,records=rows,audit=audit,report=report,
                checks=checks,source=dict(receipts=receipts,payables=ap,commercial=pnl,intercompany=intercompany),
                confirmed=[dict(key=k,amount=v[0],revision=v[1]) for k,v in posted.items()])
