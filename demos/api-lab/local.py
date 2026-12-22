"""Two local views over separate SQLite stores. Fictional fixtures only."""
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import json
import sqlite3
import sys
import threading

HERE = Path(__file__).resolve().parent
SOURCE = json.loads((HERE/"batch.json").read_text(encoding="utf8"))
LOCK = threading.Lock()

class Store:
    def __init__(self, folder):
        folder = Path(folder)
        folder.mkdir(exist_ok=True, parents=True)
        self.sales = folder/"commercial.sqlite"
        self.books = folder/"accounts.sqlite"
        for path in (self.sales,self.books):
            with closing(sqlite3.connect(path)) as db, db:
                db.execute("CREATE TABLE IF NOT EXISTS invoices (id TEXT PRIMARY KEY, customer TEXT, version INTEGER, pence INTEGER)")
                if path == self.sales:
                    db.execute("CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, detail TEXT)")
                    db.executemany("INSERT OR IGNORE INTO invoices VALUES (:id,:customer,:version,:pence)", SOURCE)

    def rows(self,path):
        with closing(sqlite3.connect(path)) as db:
            db.row_factory=sqlite3.Row
            return [dict(row) for row in db.execute("SELECT * FROM invoices ORDER BY id")]

    def log(self,text):
        with closing(sqlite3.connect(self.sales)) as db,db:
            db.execute("INSERT INTO events(detail) VALUES (?)",(text,))

    def put(self,r):
        if not isinstance(r,dict) or set(r)!={"id","customer","version","pence"}:
            return 422,"Invalid fields"
        if r["id"] not in [x["id"] for x in SOURCE] or r["customer"] not in ("North","South","East","West") or any(
            type(r[k]) is not int or not 0<r[k]<10**10 for k in ("version","pence")):
            return 422,"Invalid record"
        with closing(sqlite3.connect(self.books)) as db,db:
            db.execute("BEGIN IMMEDIATE")
            old=db.execute("SELECT version, customer, pence FROM invoices WHERE id=?",(r["id"],)).fetchone()
            if old and old[0]>=r["version"]:
                if old==(r["version"],r["customer"],r["pence"]):
                    return 200,"Already recorded"
                return 409,"Stale or conflicting request"
            db.execute("INSERT OR REPLACE INTO invoices VALUES (:id,:customer,:version,:pence)",r)
            return (200,"Updated") if old else (201,"Created")

    def state(self):
        sales=self.rows(self.sales)
        accounts=self.rows(self.books)
        unmatched=[r["id"] for r in sales if r not in accounts]
        with closing(sqlite3.connect(self.sales)) as db:
            events=[row[0] for row in db.execute("SELECT detail FROM events ORDER BY seq DESC LIMIT 30")]
        return dict(sales=sales,accounts=accounts,unmatched=unmatched,events=events)

    def send(self,origin,mode):
        for row in self.rows(self.sales):
            fault=mode if row["id"]=="S102" else "normal"
            if fault in ("missing","unavailable"):
                self.log("S102 omitted" if fault=="missing" else "S102 → simulated 503 before write")
                continue
            if fault=="mapping":
                row={**row,"customer":"East"}
            if fault=="repair":
                prior=next((r for r in self.rows(self.books) if r["id"]==row["id"]),None)
                if prior and prior!=row and prior["version"]>=row["version"]:
                    row["version"]=prior["version"]+1
                    with closing(sqlite3.connect(self.sales)) as db,db:
                        db.execute("UPDATE invoices SET version=? WHERE id=?", (row["version"],row["id"]))
            attempts=[row]
            if fault=="duplicate":attempts.append(row)
            if fault=="old":attempts.append({**row,"version":1,"pence":80000})
            for item in attempts:
                request=Request(origin+"/invoices/"+item["id"],method="PUT",data=json.dumps(item).encode(),headers={"Content-Type":"application/json"})
                try:
                    with urlopen(request,timeout=4) as result:
                        reply=str(result.status)+" "+json.load(result)
                    if fault=="lost":reply="response discarded after commit"
                except HTTPError as e:
                    reply=str(e.code)+" "+json.load(e)
                except OSError:
                    reply="transport failure, verify before retry"
                self.log("PUT "+json.dumps(item)+" → "+reply)

def serve(folder,port=8788):
    store=Store(folder)
    class Handler(BaseHTTPRequestHandler):
        def answer(self,status,data,html=False):
            blob=data if html else json.dumps(data).encode()
            self.send_response(status)
            self.send_header("Content-Type","text/html; charset=utf-8" if html else "application/json")
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Length",str(len(blob)))
            self.end_headers()
            self.wfile.write(blob)
        def valid(self):
            return self.headers.get("Host")==origin[7:] and self.headers.get("Origin",origin)==origin
        def do_GET(self):
            if not self.valid():return self.answer(403,"Use the printed loopback URL")
            route=urlsplit(self.path).path
            if route in ("/","/accounts"):return self.answer(200,(HERE/"local.html").read_bytes(),True)
            if route=="/state":return self.answer(200,store.state())
            if route=="/invoices":return self.answer(200,store.rows(store.books))
            self.answer(404,"Unknown route")
        def do_PUT(self):
            if not self.valid():return self.answer(403,"Local requests only")
            try:
                length=int(self.headers.get("Content-Length","0"))
                if not 0<length<=2048 or self.headers.get_content_type()!="application/json":raise ValueError
                row=json.loads(self.rfile.read(length))
                if not isinstance(row,dict) or self.path!="/invoices/"+str(row.get("id")):raise ValueError
            except (ValueError,TypeError):return self.answer(400,"Invalid request")
            self.answer(*store.put(row))
        def do_POST(self):
            if not self.valid() or self.headers.get("X-Sample")!="1":return self.answer(403,"Local sample only")
            action=self.path.removeprefix("/send/")
            if action not in ("normal","missing","duplicate","lost","old","unavailable","mapping","repair"):
                return self.answer(404,"Unknown scenario")
            with LOCK:
                store.send(origin,action)
                self.answer(200,store.state())
    class LocalServer(ThreadingHTTPServer):
        daemon_threads=False
    server=LocalServer(("127.0.0.1",port),Handler)
    origin=f"http://127.0.0.1:{server.server_port}"
    return server

if __name__=="__main__":
    with serve(sys.argv[1] if len(sys.argv)>1 else "sample-state") as server:
        print("Open http://127.0.0.1:8788/ in your browser. Press Ctrl+C to stop.",flush=True)
        server.serve_forever()
