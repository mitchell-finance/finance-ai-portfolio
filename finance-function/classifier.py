"""Small offline text model. Review decisions never authorise customer contact."""
import math
import re
from collections import Counter
from functools import lru_cache

TRAIN = {
    'Documents': [
        'send statement please', 'copy of invoice', 'send another statement',
        'missing invoice copy', 'send outstanding invoice copy', 'email statement copy',
        'could you provide a duplicate invoice', 'could we have the paperwork',
        'please send our account statement', 'resend our invoice', 'email another copy',
        'provide a statement of account', 'send duplicate bill', 'send documents please',
    ],
    'Promise': [
        'we will pay on Friday', 'settle next week', 'balance paid tomorrow',
        'will settle by Monday', 'we will pay next week', 'balance will be paid',
        'we plan to settle tomorrow', 'payment is scheduled for Friday',
        'we are paying on Monday', 'transfer due next week', 'will pay tomorrow',
        'we promise payment this week', 'balance will clear tomorrow', 'will settle in full',
    ],
    'Dispute': [
        'we dispute delivery', 'reject this charge', 'we need credit', 'amount wrong',
        'dispute charges', 'reject charge credit', 'the price is wrong',
        'delivery never arrived', 'we object to this rate', 'please correct the price',
        'invoice is incorrect', 'the goods were damaged', 'you charged twice', 'refund due',
    ],
}

def words(text):
    return re.findall(r"[a-z]+", text.lower())

COUNTS = {k: Counter(words(' '.join(v))) for k, v in TRAIN.items()}
VOCAB = set().union(*COUNTS.values())
# An exact financial decision needs more than an inferred message category.
RULES = [
    # Specific holds precede the generic mixed-instruction and negation checks.
    (r"\b(?:(?:private|personal|different|new|alternate|alternative|replacement|another)\s+(?:e[- ]?mail|mailbox|recipient|address|inbox)|(?:change|switch|update)\s+(?:(?:our|my|the)\s+)?(?:recipient|e[- ]?mail))\b|@",
     "Recipient change. Hold the statement and verify the authorised recipient using contact details already on file."),
    (r"\b(?:solicitors?|lawyers?|attorneys?|legal\s+(?:team|advisers?|counsel|action|proceedings)|litigation)\b",
     "Legal involvement. Pause reminders and refer the correspondence to the account owner and legal team."),
    (r"\b(?:only\s+(?:\w+\s+){1,4}(?:arrived|delivered|received)|(?:received|got|delivered)\s+only\b|(?:quantity|quantities)\s+(?:mismatch|shortfall)|short\s+(?:shipment|delivery)|fewer\s+than|short[- ]delivered|partial\s+delivery)\b",
     "Possible short delivery. Compare the invoice quantity with the delivery note and goods received before chasing."),
    (r"\b(?:contest(?:s|ing|ed)?|challeng(?:e|ing|ed)|disagree\w*|do not accept|cannot accept|refute\w*)\b",
     "Balance contested. Pause collection and reconcile the disputed amount with the customer and account owner."),
    (r"\b(?:too\s+(?:high|much|expensive)|overpric\w*|overcharg\w*|(?:price|rate|charge|amount|cost)\b.{0,60}\b(?:above|exceeds?|higher|more than|not agreed|differs?|does not match))\b",
     "Possible pricing dispute. Check the agreed rate against the order and invoice before sending a reminder."),
    (r"\b(?:haven['’]t|hasn['’]t|didn['’]t|wasn['’]t|weren['’]t|isn['’]t|has not|returned|returning|rejected|duplicate charge|is a duplicate|sent the money|sent money|personal|private mailbox|new email|replacement address|different address|forward to|different email)\b|@",
     "The message may change the recipient, payment position or validity of the invoice. Check the source."),
    (r"\b(?:not|no|never|don['’]t|won['’]t|cannot|can['’]t|stop|avoid|without|cancel)\b",
     "The wording may reverse the request. Read the whole message first."),
    (r"\b(?:disput\w*|reject\w*|wrong|credit|incorrect|damaged|complaint|query|question|challenge|overcharg\w*|twice|refund|object|short|higher|error|incorrectly|damages|missing goods)\b",
     "A possible dispute takes priority over a request for paperwork."),
    (r"\b(?:pay\w*|paid|settle\w*|sent funds|transfer\w*|remitt\w*|cleared|receipt|bank|account details|new address|change\w*)\b",
     "Check the payment or account change independently before routing."),
    (r"\b(?:but|except|although|however|unless|until|instead)\b",
     "There may be two instructions. Ask Finance to check both."),
]
def classify(text):
    terms = list(dict.fromkeys(t for t in words(text) if t in VOCAB))
    scores = sorted((sum(math.log((c[t]+1)/(c.total()+len(VOCAB))) for t in terms), name)
                    for name,c in COUNTS.items())
    label = scores[-1][1] if len(terms)>=2 and scores[-1][0]-scores[-2][0]>=math.log(3) else 'Unsure'
    guard = next((why for pattern,why in RULES if re.search(pattern,text,re.I)),None)
    eligible = label == 'Documents' and not guard
    reason = guard or {
        'Documents':'Check the ledger and bank before adding an internal task.',
        'Promise':'Check the agreed payment date first.',
        'Dispute':'Resolve the dispute before any reminder.',
        'Unsure':'Too little evidence for a reliable suggestion. Ask the account manager.'
    }[label]
    return dict(text=text, label=label, terms=terms, decision='Internal review' if eligible else 'Hold',
                reason=reason, guarded=bool(guard))

def predict(message):
    result=classify(message)
    if result['label']=='Documents' and result['guarded']:
        return 'Unsure'
    return result['label']

# Intended labels from the point of view of a collections reviewer.
# Unsure includes late cash claims, withdrawals and requests needing clarification.
TEST = {
    'Documents': ['Please could you email another invoice copy?', 'A statement of account please.',
                  'We need a duplicate bill', 'Send copies of our invoices please',
                  'Can you resend the April invoice?', 'Our accountant needs a copy of the invoice.',
                  'Send the missing statement please.', 'Can I have the paperwork for May?'],
    'Promise': ['I will settle the balance next Friday.', 'We plan to pay on Monday',
                'Please send a copy of the invoice, we will pay on Friday.',
                'Payment is scheduled next week.', 'We will clear this tomorrow.',
                'The transfer is due this week.'],
    'Dispute': ['Please send a statement but we dispute the delivery charge',
                'Send the invoice copy. We reject the rate.',
                'The delivery never arrived at our depot.', 'Invoice price is wrong.',
                'Please send another statement. We need a credit for the damaged items.',
                'Can we have an invoice copy? The goods were short.',
                'The charge is incorrect, send a statement please.', 'You charged us twice.'],
    'Unsure': ['Do not send another statement', 'The director would like a call.',
               'Please send a statement to our new address.', 'Do not send the invoice copy.',
               'We paid yesterday, please send the statement.', 'Thanks for this.',
               'Please send the statement after we change our bank details.', 'Call back on Thursday.']
}

@lru_cache(maxsize=1)
def evaluation():
    rows = [dict(classify(t), expected=k) for k, texts in TEST.items() for t in texts]
    classes=[dict(label=k,total=len(texts),correct=sum(r['expected']==k==r['label'] for r in rows))
             for k,texts in TEST.items()]
    summary=dict(total=len(rows),correct=sum(c['correct'] for c in classes),classes=classes,
        baseline=sum(r['expected']!='Documents' and r['label']=='Documents' for r in rows),
        missed=sum(r['expected']!='Documents' and r['decision']!='Hold' for r in rows),
        held=sum(r['decision']=='Hold' for r in rows),
        unnecessaryHolds=sum(r['expected']=='Documents' and r['decision']=='Hold' for r in rows))
    return dict(summary=summary,results=rows,training=TRAIN,
        caution='Illustrative challenge set, separate from training. Rules were designed with these risk patterns in mind. Results do not estimate performance on client data.')

def panel(records):
    messages=[]
    for r in records:
        if r.get('message'):
            row=classify(r['message'])
            row.update(id=r['id'],decision=r['status'],reason=r['reason'])
            messages.append(row)
    return dict(mode='Local model',messages=messages,evaluation=evaluation()['summary'],
        summary='The model reads the message. Finance rules check the invoice, cash and any existing hold. Only a person can approve internal tasks.',
        method='Naive Bayes trained on 42 fictional messages. Each recognised word counts once. Fewer than two clues or less than a 3:1 lead returns Unsure. The challenge set illustrates failure modes, not expected performance on your inbox.')
