"""Local finance simulation. Run with Python 3.11+."""
import argparse
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import time
from urllib.parse import urlsplit
import classifier
import crm
import engine
import treasury
import importlib
import traceback

ROOT=Path(__file__).resolve().parent
ASSETS={'/index.html':'text/html; charset=utf-8','/app.js':'text/javascript; charset=utf-8',
        '/treasury.html':'text/html; charset=utf-8','/treasury.js':'text/javascript; charset=utf-8',
        '/treasury.css':'text/css; charset=utf-8','/promises.csv':'text/csv; charset=utf-8',
        '/style.css':'text/css; charset=utf-8','/PublicSans.ttf':'font/ttf','/OFL.txt':'text/plain'}
DAYS=86400

def assistant_run(db,sid,body,snapshot,assess):
    import advisor
    if not assess:
        question=body.get('question')
        if not isinstance(question,str) or not question.strip() or len(question)>420:
            raise ValueError('Ask a fictional question of up to 420 characters.')
        policy=' Qualitative response. Each prose field MUST use only alphabetic words and spaces. NEVER include any quantities, amounts, percentages or identifiers even in words. Give one action, cause and check. Cite exact keys in refs.'
        if re.search('cash|liquid|thurs',question,re.I):
            policy+=' Payroll and tax precede promised cash.'
        elif 'board' in question.lower():
            policy+=' Focus on controls and actions only.'
        body=dict(body,question=question[:650-len(policy)]+policy)
    return advisor.respond(db,sid,body,snapshot,assess)

for name in ('home','enterprise','strategy','lab','assistant','handoff'):
    for ext,mime in [('html','text/html'),('css','text/css'),('js','text/javascript')]:
        ASSETS['/'+name+'.'+ext]=mime+'; charset=utf-8'

def connect(path):
    db=sqlite3.connect(path,timeout=10)
    db.row_factory=sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db

def review(db,sid,action=None,revision=None):
    db.execute('BEGIN IMMEDIATE')
    try:
        if action is None:
            snapshot=engine.snapshot(db,sid)
        else:
            snapshot=engine.act(db,sid,action,revision)
        cycle=db.execute('SELECT cycle FROM finance_session WHERE sid=?',(sid,)).fetchone()[0]
        db.execute('''CREATE TABLE IF NOT EXISTS trace(sid TEXT REFERENCES finance_session(sid)
                     ON DELETE CASCADE, revision INTEGER, action TEXT, count INTEGER, amount INTEGER,
                     PRIMARY KEY(sid,revision))''')
        if action in ('lose','recover','replay','send'):
            batch=[r for r in snapshot['records'] if r['status']=='Review']
            db.execute('INSERT INTO trace VALUES(?,?,?,?,?)',
                       (sid,snapshot['revision'],action,len(batch),sum(r['balance'] for r in batch)))
        attempts=[dict(id=f'TX-{i:02}',action={'lose':'Batch write','recover':'Recover','replay':'Replay','send':'Batch write'}[a],
                       outcome='No reply' if a=='lose' else 'Confirmed',count=n,amount=m)
                  for i,(a,n,m) in enumerate(db.execute('SELECT action,count,amount FROM trace WHERE sid=? ORDER BY revision',(sid,)),1)]
        acknowledged=sorted(tuple(row) for row in db.execute('SELECT ref,amount,version FROM finance_crm WHERE sid=?',(sid,)))
        try:
            tasks=crm.read(sid,cycle) if attempts else []
            available=True
        except ValueError:
            tasks=[]
            available=False
        if snapshot['phase']=='reported' and action=='report' and (
            not available or sorted((r['key'],r['amount'],r['revision']) for r in tasks)!=acknowledged):
            raise ValueError('Board update paused. Check the CRM connection and reconcile the references again.')
        db.commit()
    except Exception:
        db.rollback()
        raise
    snapshot['ai']=classifier.panel(snapshot['records'])
    expected=sorted((r['id'],r['balance']) for r in snapshot['records'] if r['status']=='Review')
    confirmed=(snapshot['phase'] in ('confirmed','reported') and available and
               sorted((r['key'],r['amount']) for r in tasks)==expected and
               sorted((r['key'],r['amount'],r['revision']) for r in tasks)==acknowledged)
    snapshot['integration']=dict(attempts=attempts,tasks=tasks,confirmed=confirmed,available=available)
    return snapshot

class Handler(BaseHTTPRequestHandler):
    server_version='FinancePreview'
    def log_message(self,*args): pass
    def reply(self,status,data,mime='application/json; charset=utf-8',download=None):
        body=data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False,indent=2).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
        if download: self.send_header('Content-Disposition',f'attachment; filename="{download}.json"')
        if getattr(self,'new_sid',None):
            self.send_header('Set-Cookie',f'mfdesk={self.new_sid}; Max-Age={DAYS}; Path=/; HttpOnly; SameSite=Strict')
        self.end_headers()
        self.wfile.write(body)
    def do_POST(self): self.handle_request(True)
    def do_GET(self): self.handle_request(False)
    def handle_request(self,post):
        host=self.headers.get('Host')
        if host not in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'):
            return self.reply(403,dict(error='Use the local preview address.'))
        if post and self.headers.get('Origin',f'http://{host}')!=f'http://{host}':
            return self.reply(403,dict(error='Open the preview directly.'))
        path=urlsplit(self.path).path
        if path in ('/','/index.html'): path='/home.html'
        elif path=='/desk.html': path='/index.html'
        if not post and path in ASSETS and (ROOT/path[1:]).is_file():
            return self.reply(200,(ROOT/path[1:]).read_bytes(),ASSETS[path])
        if path=='/favicon.ico': return self.reply(204,b'')
        if not post and path=='/api/evaluation':
            return self.reply(200,classifier.evaluation(),download='message-challenge')
        if path not in (('/api/action','/api/classify','/api/enterprise','/api/strategy','/api/ask','/api/assess','/api/handoff') if post else ('/api/state','/api/export','/api/treasury','/api/status','/api/assurance')):
            return self.reply(404,dict(error='Unknown page'))
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        sid=cookie['mfdesk'].value if 'mfdesk' in cookie else ''
        if not re.fullmatch('[a-f0-9]{48}',sid):
            sid=self.new_sid=secrets.token_hex(24)
        args={}
        if post:
            try:
                n=int(self.headers.get('Content-Length',0))
                if not 0<n<=4096 or self.headers.get_content_type()!='application/json': raise ValueError()
                body=json.loads(self.rfile.read(n))
                if not isinstance(body,dict): raise ValueError()
                if path=='/api/classify':
                    message=body.get('text')
                    if not isinstance(message,str) or not 1<=len(message.strip())<=500:
                        return self.reply(400,dict(error='Enter a fictional message of 1 to 500 characters.'))
                    return self.reply(200,classifier.classify(message.strip()))
                if path=='/api/action':
                    if not isinstance(body.get('action'),str) or type(body.get('revision'))!=int: raise ValueError()
                    args=dict(action=body['action'],revision=body['revision'])
            except (ValueError,RecursionError):
                return self.reply(400,dict(error='Check the request and try again.'))
        try:
            with closing(connect(self.server.path)) as db:
                if path=='/api/status':
                    return self.reply(200,dict(connected=bool(os.getenv('OPENAI_API_KEY')),model='gpt-4.1-mini'))
                if path=='/api/enterprise':
                    result=importlib.import_module('enterprise').handle(db,sid,body)
                    db.commit()
                    return self.reply(200,result)
                if path=='/api/assurance':
                    data=importlib.import_module('advisor').results(db,sid)
                    return self.reply(200,data)
                result=review(db,sid,**args)
                if path=='/api/handoff':
                    def ask(question):
                        out=assistant_run(db,sid,dict(question=question),result,False)
                        if any(re.search(r'\b(hundred|thousand|million|percent|pounds?)\b',out.get(k,''),re.I) for k in ('decision','reason','nextStep')):
                            return dict(guard='Use manual review. The draft contained unsupported figures.')
                        return {k:v for k,v in out.items() if k in ('error','guard','decision','reason','nextStep')}
                    response=importlib.import_module('handoff').handle(db,sid,body,ask)
                    db.commit()
                    return self.reply(200,response)
                if path=='/api/strategy':
                    result=importlib.import_module('strategy').handle(db,sid,body,result)
                    db.commit()
                    return self.reply(200,result)
                if path in ('/api/ask','/api/assess'):
                    outcome=assistant_run(db,sid,body,result,path.endswith('assess'))
                    if path=='/api/ask' and not body.get('offline'):
                        import strategy,enterprise
                        current=review(db,sid)
                        if current['revision']!=result['revision']:
                            raise ValueError('Records changed. Ask again using the new balances.')
                        m=result['metrics']
                        case=strategy.context(db,sid,current)
                        db.commit()
                        question=body['question'].lower()
                        if outcome.get('error'):
                            import advisor
                            docs=advisor.evidence(db,sid,current)
                            topics={'board':['board','scenario','profit','collections'],'supplier':['supplier'],'914':['supplier'],'915':['group'],'group':['group'],'margin':['profit'],'profit':['profit'],'cash':['cash'],'thurs':['cash'],'automation':['pilot'],'payment':['supplier'],'close':['close']}
                            ids=list(dict.fromkeys(x for k,keys in topics.items() if k in question for x in keys))[:5] or ['collections']
                            outcome.update(tools=ids,sources=[docs[k] for k in ids],guard=outcome.pop('error'))
                        checks=[]
                        if 'cash' in outcome['tools'] or 'board' in question:
                            checks.append(f"Thursday before borrowing: £{m['opening']:,} opening + £{m['cash']:,} cleared − £145,000 payroll − £95,000 suppliers − £100,000 tax = £{m['low']:,}. Friday’s promise arrives later.")
                        if 'scenario' in outcome['tools'] or 'board' in question:
                            checks.append('Scenario · '+case['cashScenario']['decision'])
                        if 'supplier' in outcome['tools'] or 'pb-914' in question:
                            checks.append('PB-914 remains blocked. No authority to pay.')
                        if 'profit' in outcome['tools'] or 'board' in question:
                            checks.append('£310,000 budget gross profit − £22,000 materials − £18,000 labour = £270,000 actual.')
                        if 'board' in question and not case['boardReady']:
                            checks.insert(0,'Draft only. Reconcile CRM tasks before issuing the board update.')
                        outcome['controls']=checks
                        prose=' '.join(outcome.get(k,'') for k in ('decision','reason','nextStep'))
                        if re.search(r'\b(hundred|thousand|million|pounds?|percent|go ahead|payment approved|approve payment|release the payment)\b',prose,re.I):
                            outcome['guard']='Commentary withheld by Finance. Check the records below before deciding.'
                            for k in ('decision','reason','nextStep'):outcome.pop(k,None)
                            db.execute("UPDATE ai_runs SET details=json_set(details,'$.status','Held','$.error',?) WHERE rowid=(SELECT max(rowid) FROM ai_runs WHERE sid=? AND kind='Finance question')",(outcome['guard'],sid))
                            db.commit()
                    return self.reply(200,outcome)
            if path=='/api/treasury':
                match=re.fullmatch('kept=([0-5])',urlsplit(self.path).query)
                return self.reply(200,treasury.scenario(result,int(match[1]) if match else 3))
            if path=='/api/export':
                result['treasuryIllustration']=treasury.scenario(result,3)
            self.reply(200,result,download='finance-evidence' if path=='/api/export' else None)
        except ValueError as err:
            self.reply(409,dict(error=str(err)))
        except sqlite3.Error:
            traceback.print_exc()
            self.reply(503,dict(error='Unable to read the finance records. Refresh to check before retrying.'))
        except ImportError:
            self.reply(503,dict(error='This workspace is starting up. Try again shortly.'))

def start(folder,port):
    folder.mkdir(parents=True,exist_ok=True)
    app=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    app.path=folder/'finance.sqlite'
    adapter=crm.start(folder/'crm.sqlite')
    with closing(connect(app.path)) as db:
        engine.purge(db,int(time.time())-DAYS)
        crm.purge(int(time.time())-7*DAYS)
    return app,adapter

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--port',type=int,default=8876)
    cli.add_argument('--data',type=Path,default=Path(os.getenv('LOCALAPPDATA',Path.home()))/'MitchellFinance'/'FunctionPreview')
    options=cli.parse_args()
    app,adapter=start(options.data,options.port)
    print(f'Local finance simulation http://127.0.0.1:{app.server_port}/',flush=True)
    try:
        app.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        app.server_close()
        crm.stop(adapter)
