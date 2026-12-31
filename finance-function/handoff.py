"""Independent remittance exercise. No vendor write or outgoing message."""
import json
import re
import time
from engine import transaction,require,gbp

EXAMPLE='We paid £42,500 against invoices INV-81, INV-82, INV-83 and INV-84. We deducted £1,200 for damaged goods. Please send a revised statement.'
BOOK={'INV-81':12500,'INV-82':10500,'INV-83':10000,'INV-84':10700}
BANK=dict(id='B-811',customer='Group customer C-811',amount=42500,
          remittance={'INV-81':12500,'INV-82':10500,'INV-83':10000,'INV-84':9500})
NAMES=['Inbox','Bank','Receivables','Disputes','Correspondence','Controller']

def extract(text):
    amounts=[]
    positions=[]
    for m in re.finditer(r'(?:£|GBP)\s*(\d[\d,]*\d|\d)(?:\.(\d+))?',text,re.I):
        value,decimal=m.groups()
        if len(value)>12 or decimal not in (None,'00') or not re.fullmatch(r'\d{1,3}(?:,\d{3})+|\d+',value):
            continue
        amounts.append(int(value.replace(',','')))
        positions.append(m.start())
    refs=re.findall(r'\bINV[- ]?(\d+)\b',text,re.I)
    reasons=[(r'damag|broken|fault','damaged goods','delivery note and photographs'),
             (r'short|missing|only received|only \d+ arrived','short delivery','signed delivery note and quantity received'),
             (r'price|rate|overcharg','pricing discrepancy','agreed price and purchase order')]
    why,proof=next(((w,p) for exp,w,p in reasons if re.search(exp,text,re.I)),('unclear deduction','reason for the deduction and supporting records'))
    paid=re.search(r"\b(paid|transferred|remitted|sent)\b",text,re.I)
    deduction=re.search(r'\b(deduct\w*|withheld|less|shortfall|retain\w*|disput\w*)\b',text,re.I)
    caution=re.search(r"\b(not|never|haven['’]t|won['’]t|didn['’]t|solicitor\w*|bank|instead|cancel\w*|fraud|legal)\b",text,re.I)
    valid=(len(amounts)==2 and len(re.findall(r'£|GBP',text,re.I))==2 and paid and deduction and
           paid.start()<positions[0]<deduction.start()<positions[1] and
           not caution and sorted(refs)==['81','82','83','84'] and why!='unclear deduction')
    return dict(claimed=amounts[0] if amounts else 0,deduction=amounts[1] if len(amounts)>1 else 0,
                reason=why,proof=proof,valid=bool(valid),references=refs)

def advice(facts,ask):
    local=dict(decision='Hold the difference for review.',reason='The customer describes '+facts['reason']+'.',
               nextStep='Ask for the '+facts['proof']+'.',mode='Local rules')
    if not ask:return local
    try:
        suggestion=ask('In a separate fictional case the customer claims '+facts['reason']+
                       '. Recommend the next document check without referring to the ledger.')
        if isinstance(suggestion,dict) and not ('error' in suggestion or 'guard' in suggestion) and all(
            isinstance(suggestion.get(k),str) and suggestion[k].strip() and
            not re.search(r'[\d£$€]',suggestion[k]) for k in ('decision','reason','nextStep')):
            result={k:suggestion[k] for k in ('decision','reason','nextStep')}
            if suggestion.get('run'):result['run']=suggestion['run']
            return dict(result,mode='OpenAI')
    except (RuntimeError,ValueError,OSError):
        pass
    return dict(local,mode='Manual review',reason='No usable AI advice. Check the evidence manually.')

def analyse(text,ask=None):
    claim=extract(text)
    ai=advice(claim,ask)
    bank=dict(confirmed=BANK['amount'],matched=claim['claimed']==BANK['amount'])
    issued=sum(BOOK.values())
    rows=[dict(id=key,amount=amount,allocated=BANK['remittance'][key],balance=amount-BANK['remittance'][key]) for key,amount in BOOK.items()]
    allocation=dict(allocated=sum(r['allocated'] for r in rows),balance=sum(r['balance'] for r in rows))
    require(bank['confirmed']==allocation['allocated'] and min(r['balance'] for r in rows)>=0,'Check the bank remittance.')
    gap=allocation['balance']-claim['deduction']
    dispute=dict(reason=claim['reason'],against='INV-84',outstanding=allocation['balance'],unexplained=gap)
    if not bank['matched']:summary='The claimed payment differs from the bank. Request the original transfer reference.'
    elif gap:summary='The deduction differs from the open invoice balance. Check the remittance.'
    elif not claim['valid']:summary='Check all four invoice references, payment wording and deduction reason before approval.'
    else:summary='The bank and remittance agree. Keep £1,200 open on INV-84 while the team checks the claim.'
    eligible=bool(bank['matched'] and not gap and claim['valid'])
    draft=('Thank you for your remittance. We have received £42,500. Please send the '+claim['proof']+
        ' for INV-84 so we can review the £1,200 difference before revising your statement.') if eligible else (
        'Thank you for getting in touch. Please confirm your payment reference, the invoice breakdown and the reason for any deduction so we can check your statement.')
    outputs=[claim,bank,allocation,dispute,dict(draft=draft),dict(eligible=eligible,approved=False)]
    findings=[claim['reason'].capitalize(), 'Bank agrees with the payment claim.' if bank['matched'] else 'Check the payment amount.',
              'Bank remittance assigns £42,500 across four invoices.', 'Check the '+claim['proof']+'.',
              'Draft only. No customer contact.',summary]
    inputs=[dict(message=text),dict(claim=claim['claimed'],bank=BANK['id']),dict(confirmed=bank['confirmed'],split=BANK['remittance']),
            dict(balance=allocation['balance'],deduction=claim['deduction'],advice=ai),dispute,dict(bank=bank,allocation=allocation,dispute=dispute)]
    agents=[dict(id=name.lower(),name=name,finding=findings[i],input=inputs[i],output=outputs[i],
                 status='Held' if i in (3,4,5) or (i==0 and not claim['valid']) or (i==1 and not bank['matched']) else 'Complete')
            for i,name in enumerate(NAMES)]
    return dict(stage='review' if eligible else 'blocked',summary=summary,agents=agents,ai=ai,draft=draft,
                text=text,invoices=rows,bank=BANK,metrics=dict(issued=issued,received=bank['confirmed'],
                claimed=claim['claimed'],deduction=claim['deduction'],unexplained=gap,claimDifference=claim['claimed']-bank['confirmed']))

def fresh():
    s=analyse(EXAMPLE)
    s.update(stage='inbox',summary='Check the customer’s deduction against the bank and four invoices.',draft='',audit=[],revision=0,
             ai=dict(mode='Local rules',decision='',nextStep='',reason=''))
    for a in s['agents']:a.update(status='Ready',finding='Awaiting investigation.',input={},output={})
    return s

def get(db,sid):
    row=db.execute('SELECT body FROM handoffs WHERE sid=?',(sid,)).fetchone()
    return json.loads(row[0]) if row else fresh()

def render(s):
    actions=[dict(id='investigate',label='Investigate payment')]
    if s['stage']=='review':actions.append(dict(id='approve',label='Approve internal hold'))
    if s['stage']=='approved':actions=[]
    return dict(s,actions=actions,example=EXAMPLE)

def handle(db,sid,body,ask=None):
    action=body.get('action')
    with transaction(db):
        db.execute('CREATE TABLE IF NOT EXISTS handoffs(sid TEXT PRIMARY KEY, body TEXT, touched INTEGER)')
        db.execute('DELETE FROM handoffs WHERE touched<?',(int(time.time())-86400,))
        s=get(db,sid)
    if not action:return render(s)
    rev=s['revision']
    require(type(body.get('revision')) is int and body['revision']==rev,'Refresh before making another decision.')
    if action=='investigate':
        require(s['stage']!='approved','Restart to investigate another case.')
        text=body.get('text',EXAMPLE)
        require(isinstance(text,str) and 0<len(text.strip())<=500,'Use a fictional message of up to 500 characters.')
        require(not db.in_transaction,'Save pending changes before investigating.')
        s.update(analyse(text,ask if body.get('live') is True else None))
    elif action=='approve':
        require(s['stage']=='review','Resolve the discrepancy before approving an internal hold.')
        s.update(stage='approved',summary='Internal hold approved. £1,200 remains outstanding. No credit issued or reply sent.')
        s['agents'][-1].update(status='Complete',finding=s['summary'])
        s['agents'][-1]['output']['approved']=True
    elif action=='reset':s=fresh()
    else:raise ValueError('Unknown action.')
    s['revision']=rev+1
    s['audit'].append(dict(time=f'{10+rev//60:02}:{rev%60:02}',actor='Finance' if action!='investigate' else 'Controller',event=s['summary']))
    with transaction(db):
        require(get(db,sid)['revision']==rev,'The evidence changed. Refresh before continuing.')
        db.execute('INSERT OR REPLACE INTO handoffs VALUES(?,?,?)',(sid,json.dumps(s),int(time.time())))
    return render(s)
