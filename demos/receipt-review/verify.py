"""Reconcile an exported final decision against the original fictional fixture."""
import argparse
import json
from itertools import combinations
from pathlib import Path

CASE = Path(__file__).with_name("case.json")


def load():
    return json.loads(CASE.read_text(encoding="utf-8"))


def candidates(receipt, items):
    rows = [x for x in items if x["account"] == receipt["account"]
            and x["currency"] == receipt["currency"] and not x.get("closed")]
    if len(rows) > 16 or len({x["id"] for x in rows}) != len(rows):
        raise ValueError("Expected at most 16 unique open documents")
    return [tuple(x["id"] for x in group)
            for n in range(1, len(rows) + 1)
            for group in combinations(rows, n)
            if sum(x["pence"] for x in group) == receipt["pence"]]


def control(route):
    case = load()
    bank, advice, items = case["receipt"], case["advice"], case["items"]
    if route not in ("standard", "stale", "negation"):
        raise ValueError("Unknown scenario")
    if route == "negation":
        case["notes"][0] = "We never settled INV-1042 and INV-1057."
    closed = ["CN-218"] if route == "stale" else []
    current = [x for x in items if x["id"] not in closed]
    allowed = candidates(bank, current)
    request = tuple(advice["apply"])
    matches_bank = (bank["id"] == advice["receipt"] and
                    all(bank[k] == advice[k] for k in ("account", "pence", "currency")))
    # Independently specified outcome for the contradictory customer message.
    denied = route == "negation"
    permitted = (matches_bank and not denied and request in allowed and
                 not set(request).intersection(advice["hold"]))
    postings = []
    if permitted:
        postings.append(dict(receipt=bank["id"], account=bank["account"],
                             currency=bank["currency"], advice=advice["id"],
                             documents=list(request), pence=bank["pence"], approved=True))
    balance = sum(x["pence"] for x in current) - bank["pence"]
    return {k: case[k] for k in ("receipt", "items", "advice", "notes")} | {
        "closed": closed, "ledger": postings, "netReceivablePence": balance,
        "route": route, "stage": 4,
    }


def verify(report, route):
    expected = control(route)
    if "resolution" in report or "reminders" in report:
        if route != "negation":
            raise ValueError("Unexpected dispute")
        note = "Credit controller · Call note CN-8041 confirms the denial. Keep the £18,450 unallocated and reminders paused until revised signed instructions agree with the bank record."
        if report.get("events", []).count(note) != 1:
            raise ValueError("Expected one credit controller handover")
        expected.update(resolution=note, reminders="paused")
    for key, value in expected.items():
        # Compare JSON types as well as values. A numeric 1 is not an approval.
        if json.dumps(report.get(key), sort_keys=True) != json.dumps(value, sort_keys=True):
            raise ValueError(f"Unexpected {key}")
    return expected["netReceivablePence"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("route", choices=["standard", "stale", "negation"])
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    try:
        amount = verify(json.loads(args.report.read_text(encoding="utf-8")), args.route)
    except (ValueError, OSError, AttributeError) as error:
        parser.exit(1, f"Check failed. {error}\n")
    print(f"Agrees with the sample. Net receivable Â£{amount / 100:,.2f}.")
