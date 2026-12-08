"""Read-only handoff review over three fictional exports; no external services."""
import csv
import sqlite3
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
CUTOFF = "2026-11-18 15:00:00"
SCHEMAS = {
    "qualification": "lead_id TEXT PRIMARY KEY, person_id TEXT, account_id TEXT, qualified_at TEXT",
    "accounts": "account_id TEXT PRIMARY KEY, account_owner TEXT",
    "activity": "lead_id TEXT, kind TEXT, actor TEXT, occurred_at TEXT",
}


def load():
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    for table, schema in SCHEMAS.items():
        db.execute(f"CREATE TABLE {table} ({schema})")
        with (HERE / f"{table}.csv").open(newline="", encoding="utf-8") as stream:
            reader = csv.DictReader(stream)
            columns = [r[1] for r in db.execute(f"PRAGMA table_info({table})")]
            if columns != reader.fieldnames:
                raise ValueError(f"Unexpected columns in {table}")
            slots = ",".join("?" for _ in columns)
            db.executemany(f"INSERT INTO {table} VALUES ({slots})",
                           ([row[c] for c in columns] for row in reader))
    return db


def review(db, cutoff=CUTOFF):
    return db.execute((HERE / "handoff.sql").read_text(encoding="utf-8"),
                      {"cutoff": cutoff}).fetchall()


def screen_drafts(rows, drafts):
    """Use current evidence to screen proposed tasks before a person reviews the text."""
    outcomes = {r["lead_id"]: r["outcome"] for r in rows}
    reviewers = {"Routing overdue": "Marketing Operations", "Follow-up overdue": "SDR lead"}
    seen = set()
    for draft in drafts:
        lead = draft["lead_id"]
        outcome = outcomes.get(lead)
        if (outcome not in reviewers or draft["basis"] != outcome
                or draft["reviewer"] != reviewers[outcome] or lead in seen):
            yield lead, "WITHHOLD", "Check current evidence, ownership or duplicate draft."
        else:
            seen.add(lead)
            yield lead, "HUMAN REVIEW", draft["draft"]


def main():
    db = load()
    rows = review(db)
    for row in rows:
        print(row["lead_id"], row["expected_owner"], row["outcome"], sep=" | ")
    for outcome, count in Counter(r["outcome"] for r in rows).items():
        print(f"{outcome}: {count}")
    print("Human review queue:")
    with (HERE / "handover-drafts.csv").open(newline="", encoding="utf-8") as stream:
        for item in screen_drafts(rows, csv.DictReader(stream)):
            print(*item, sep=" | ")
    db.close()


if __name__ == "__main__":
    main()
