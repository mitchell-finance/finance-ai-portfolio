"""Follow one fictional account through mapping, invoice issue and credit replay."""
from decimal import Decimal
import sqlite3

from check import read_csv, reconcile


def map_trial(group_lines, mappings):
    lookup = {}
    services = set()
    for mapping in mappings:
        key = mapping["account"], mapping["group_subscription"]
        service = mapping["account"], mapping["service"]
        if key in lookup or service in services:
            raise ValueError("Ambiguous service mapping")
        lookup[key] = mapping
        services.add(service)

    trial = []
    for line in group_lines:
        key = line["account"], line["group_subscription"]
        if key not in lookup:
            raise ValueError(f'{line["line"]}: no UK service for {key[0]} / {key[1]}')
        trial.append(dict(line, service=lookup[key]["service"]))
    return trial


def create_ledger(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS invoice_line (
            account TEXT, invoice TEXT, line TEXT, pence INTEGER NOT NULL,
            PRIMARY KEY (account, invoice, line)
        );
        CREATE TABLE IF NOT EXISTS customer_credit (
            approval TEXT PRIMARY KEY, account TEXT, invoice TEXT, line TEXT,
            pence INTEGER NOT NULL
        );
    """)


def post_credit(db, approval, account, invoice, line, pence):
    """One approved UK instruction can create one Group customer credit."""
    with db:
        db.execute("BEGIN IMMEDIATE")
        existing = db.execute(
            "SELECT account, invoice, line, pence FROM customer_credit WHERE approval = ?",
            (approval,)).fetchone()
        if existing is not None:
            if existing != (account, invoice, line, pence):
                raise ValueError("Replayed approval has different details")
            return "REPLAY: already posted"
        original = db.execute(
            "SELECT pence FROM invoice_line WHERE account=? AND invoice=? AND line=?",
            (account, invoice, line)).fetchone()
        if original is None:
            raise ValueError("Original invoice line missing")
        credited, = db.execute(
            "SELECT COALESCE(SUM(pence),0) FROM customer_credit "
            "WHERE account=? AND invoice=? AND line=?", (account, invoice, line)).fetchone()
        if pence <= 0 or credited + pence > original[0]:
            raise ValueError("Amount outside remaining line value")
        db.execute("INSERT INTO customer_credit VALUES (?,?,?,?,?)",
                   (approval, account, invoice, line, pence))
        return "POSTED"


def main():
    group = read_csv("group-lines.csv")
    mappings = read_csv("service-map.csv")
    print("Group trial: GBP", sum(Decimal(row["gbp"]) for row in group))
    try:
        map_trial(group, [row for row in mappings if row["uk_order"] != "ORD-29"])
    except ValueError as error:
        print("HOLD |", error)
    trial = map_trial(group, mappings)
    result = reconcile(read_csv("contract.csv"), trial, read_csv("queue-after.csv"))
    if not result or any(row[-1] != "PASS" for row in result):
        raise ValueError("Hold invoice issue until reconciled")
    print("RELEASE | Both June lines mapped and matched. UK queue clear.")
    db = sqlite3.connect(":memory:")
    create_ledger(db)
    with db:
        for row in trial:
            db.execute("INSERT INTO invoice_line VALUES (?,?,?,?)",
                       (row["account"], "INV-JUN", row["line"], int(Decimal(row["gbp"]) * 100)))
    for delivery in ("first delivery", "retry after lost acknowledgement"):
        outcome = post_credit(db, "UK-CR-40", "FH01", "INV-JUN", "JUN-02", 4000)
        print(f"{delivery}: {outcome} | UK-CR-40 against INV-JUN / JUN-02")
    invoiced, = db.execute("SELECT SUM(pence) FROM invoice_line").fetchone()
    count, credited = db.execute("SELECT COUNT(*), SUM(pence) FROM customer_credit").fetchone()
    print(f"{count} customer credit | net billed GBP {Decimal(invoiced - credited)/100:.2f}")
    print("Internal settlement: pending UK and Group Finance review")
    db.close()


if __name__ == "__main__":
    main()
