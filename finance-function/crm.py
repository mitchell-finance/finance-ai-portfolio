"""Local demonstration CRM. Service boundary via HTTP, separate store.
Runs in a server thread. Only loopback requests from the finance adapter are accepted.
"""
import http.client
import json
import secrets
import sqlite3
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

class Store:
    def __init__(self, path):
        self.lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute("""CREATE TABLE IF NOT EXISTS tasks(
          sid TEXT,cycle TEXT,task TEXT,amount INTEGER,revision INTEGER,created INTEGER,
          PRIMARY KEY(sid, cycle, task))""")
    def handle(self, op, sid='', cycle='', tasks=None, before=0, lost=False):
        with self.lock, self.db as db:
            if op=='purge':
                db.execute('DELETE FROM tasks WHERE created < ?', (before,))
                return []
            if op not in ('write','read') or not sid or not cycle:
                raise ValueError('Missing CRM reference')
            if op=='write':
                if not tasks or len(set(t['key'] for t in tasks)) != len(tasks):
                    raise ValueError('Empty batch or duplicate task')
                for t in tasks:
                    if not isinstance(t['key'],str) or not t['key'] or not all(
                        type(t[k]) is int and t[k]>0 for k in ('amount','revision')):
                        raise ValueError('Invalid CRM task')
                    args=(sid,cycle,t['key'],t['amount'],t['revision'])
                    db.execute('INSERT OR IGNORE INTO tasks VALUES(?,?,?,?,?,?)',(*args,int(time.time())))
                    if not db.execute('SELECT 1 FROM tasks WHERE sid=? AND cycle=? AND task=? AND amount=? AND revision=?',args).fetchone():
                        raise ValueError('Existing task has a different amount or approval revision')
            rows=db.execute('SELECT task,amount,revision FROM tasks WHERE sid=? AND cycle=? ORDER BY rowid',(sid,cycle))
            result=[dict(key=k,amount=a,revision=r) for k,a,r in rows]
            if op=='write' and {t['key'] for t in result}!={t['key'] for t in tasks}:
                raise ValueError('Batch differs from the saved CRM tasks')
            return result

_local=Store(':memory:')
_remote=None
class CRMHandler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        if self.path!='/tasks' or self.headers.get('Authorization')!='Bearer '+self.server.token:
            return self.send_error(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=65536: raise ValueError('Bad length')
            data=json.loads(self.rfile.read(n))
            result=self.server.store.handle(**data)
            if data.get('lost'):
                # Commit above, then genuinely disconnect without a response.
                self.close_connection=True
                return
            body=json.dumps(result).encode()
            self.send_response(200)
        except (TypeError,KeyError,ValueError):
            body=b'{"error":"CRM batch rejected"}'
            self.send_response(409)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

def start(path):
    global _remote
    httpd=ThreadingHTTPServer(('127.0.0.1',0),CRMHandler)
    httpd.store=Store(path)
    httpd.token=secrets.token_urlsafe(32)
    _remote=(httpd.server_port,httpd.token)
    threading.Thread(target=httpd.serve_forever,daemon=True).start()
    return httpd

def stop(server):
    global _remote
    server.shutdown()
    server.server_close()
    server.store.db.close()
    _remote=None

def call(op,**payload):
    if not _remote:
        result=_local.handle(op,**payload)
        return None if payload.get('lost') else result
    port,token=_remote
    conn=http.client.HTTPConnection('127.0.0.1',port,timeout=4)
    try:
        conn.request('POST','/tasks',json.dumps(dict(op=op,**payload)),
                     {'Content-Type':'application/json','Authorization':'Bearer '+token})
        response=conn.getresponse()
        if response.status!=200: raise ValueError('CRM rejected the batch. Check the saved task references.')
        return json.loads(response.read())
    except http.client.RemoteDisconnected:
        if payload.get('lost'): return None
        raise ValueError('No confirmation from the CRM. Retry with the original references.')
    except (OSError,http.client.HTTPException):
        raise ValueError('CRM unavailable. Keep the original approval and retry.')
    finally:
        conn.close()

def write(sid,cycle,tasks,lost=False):
    return call('write',sid=sid,cycle=cycle,tasks=tasks,lost=lost)
def read(sid,cycle):
    return call('read',sid=sid,cycle=cycle)
def purge(before):
    return call('purge',before=before)
