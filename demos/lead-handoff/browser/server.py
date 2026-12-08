"""Local, fictional handoff desk. Each browser session has its own task register."""
import csv
import json
import secrets
import sqlite3
import sys
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from run import load, review, screen_drafts

db = load()
rows = review(db)
with (HERE.parent / "handover-drafts.csv").open(newline="", encoding="utf-8") as source:
    drafts = {lead: wording for lead, status, wording in screen_drafts(rows, csv.DictReader(source))
              if status == "HUMAN REVIEW"}
owners = json.loads((HERE / "ownership.json").read_text())
records = {}
for row in rows:
    lead = row["lead_id"]
    if lead in ("L12", "L09"):
        person = db.execute("SELECT * FROM qualification WHERE lead_id=?", (lead,)).fetchone()
        activity = db.execute("SELECT kind, actor, occurred_at FROM activity WHERE lead_id=? ORDER BY occurred_at",
                              (lead,)).fetchall()
        records[lead] = dict(person) | dict(row) | {"draft": drafts.get(lead),
                                                  "activity": [dict(event) for event in activity]}

db.execute("""CREATE TABLE tasks (
    session TEXT, lead TEXT, owner TEXT, subject TEXT, status TEXT,
    PRIMARY KEY (session, lead))""")
sessions = set()


class Desk(BaseHTTPRequestHandler):
    def reply(self, data, kind="application/json", status=200):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        if self.new_session:
            self.send_header("Set-Cookie", f"desk={self.session}; HttpOnly; SameSite=Strict; Path=/")
        self.end_headers()
        self.wfile.write(data if isinstance(data, bytes) else json.dumps(data).encode())

    def identify(self):
        cookie = SimpleCookie(self.headers.get("Cookie", ""))
        self.session = cookie["desk"].value if "desk" in cookie else None
        self.new_session = self.session not in sessions
        if self.new_session:
            self.session = secrets.token_hex(16)
            sessions.add(self.session)

    def do_GET(self):
        self.identify()
        if self.path == "/":
            self.reply((HERE / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif self.path == "/desk":
            tasks = db.execute("SELECT lead, owner, subject, status FROM tasks WHERE session=?",
                               (self.session,)).fetchall()
            self.reply({"records": records, "tasks": [dict(task) for task in tasks]})
        else:
            self.send_error(404)

    def do_POST(self):
        self.identify()
        lead = self.path.removeprefix("/approve/")
        record = records.get(lead)
        if not self.path.startswith("/approve/") or not record:
            self.send_error(404)
            return
        if not record["draft"]:
            self.reply({"reason": record["outcome"]}, status=HTTPStatus.CONFLICT)
            return
        owner = owners[record["expected_owner"]]
        with db:
            db.execute("""INSERT INTO tasks VALUES (?, ?, ?, ?, 'Open')
                          ON CONFLICT(session, lead) DO NOTHING""",
                       (self.session, lead, owner, "Review contact history"))
        self.reply({"message": "Handoff approved."})


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 4175), Desk).serve_forever()
