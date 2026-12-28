"""One fictional PO-804 line. The approval is a simulated review, not authentication."""
import sqlite3
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory


@dataclass(frozen=True)
class Invoice:
    ref: str
    units: int = 10
    bank: str = "A"
    unit_pence: int = 4500


def initialise(path):
    with closing(sqlite3.connect(path)) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS receipt (
                po TEXT PRIMARY KEY, accepted INTEGER CHECK(accepted BETWEEN 0 AND 12),
                revision INTEGER NOT NULL);
            INSERT OR IGNORE INTO receipt VALUES ('PO-804', 10, 1);
            CREATE TABLE IF NOT EXISTS postings (
                ref TEXT PRIMARY KEY, units INTEGER, bank TEXT, unit_pence INTEGER,
                approval_revision INTEGER);
        """)


def review(path, invoice):
    with closing(sqlite3.connect(path)) as db:
        revision, = db.execute("SELECT revision FROM receipt WHERE po='PO-804'").fetchone()
    return invoice, revision


def accept_final_pair(path):
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""UPDATE receipt SET accepted=12, revision=revision+1
                      WHERE po='PO-804' AND accepted=10""")


def post(path, invoice, approval):
    # Take the write lock before reading the current evidence, even on a retry.
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        prior = db.execute("SELECT units, bank, unit_pence FROM postings WHERE ref=?",
                           (invoice.ref,)).fetchone()
        payload = (invoice.units, invoice.bank, invoice.unit_pence)
        if type(invoice.units) is not int or invoice.units < 1 or type(invoice.unit_pence) is not int:
            return "Hold: invalid units or price"
        if prior:
            return "Already posted" if prior == payload else "Hold: conflicting retry"
        if invoice.bank != "A":
            return "Hold: verify bank independently"
        if invoice.ref == "INV-70" or invoice.unit_pence != 4500:
            return "Hold: check register and price"
        accepted, revision = db.execute(
            "SELECT accepted, revision FROM receipt WHERE po='PO-804'").fetchone()
        used, = db.execute("SELECT COALESCE(SUM(units),0) FROM postings").fetchone()
        if invoice.units > accepted - used:
            return "Hold: insufficient unbilled units"
        if approval != (invoice, revision):
            return "Hold: obtain fresh approval"
        db.execute("INSERT INTO postings VALUES (?, ?, ?, ?, ?)", (invoice.ref, *payload, revision))
        db.execute("UPDATE receipt SET revision=revision+1 WHERE po='PO-804'")
        return "Posted"


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        path = Path(folder)/"ledger.db"
        initialise(path)
        first, alias, pair = Invoice("INV-71"), Invoice("INV-171"), Invoice("INV-172", 2)
        initial = review(path, first)
        competing = review(path, alias)
        print("INV-71 · £450", post(path, first, initial))
        print("Same request", post(path, first, initial))
        print("INV-171 · £450", post(path, alias, competing))
        before = review(path, pair)
        accept_final_pair(path)
        print("New receipt, old review", post(path, pair, before))
        print("INV-172 · £90", post(path, pair, review(path, pair)))
        bank_change = Invoice("INV-73", bank="B")
        print("Bank B", post(path, bank_change, review(path, bank_change)))
