"""A dated GBP forecast. The opening cleared balance already includes factor advances."""
import argparse
from itertools import groupby
from datetime import date


def forecast(opening, events, through, *, receipts_cleared_first=False):
    balance = opening
    seen = set()
    timeline = []
    movements = []
    for day, ref, kind, amount, retained in events:
        if ref in seen:
            raise ValueError("Duplicate cash event")
        seen.add(ref)
        if kind not in {"receipt", "factored settlement", "payment"} or not 0 <= retained <= amount:
            raise ValueError("Review cash input")
        if kind != "factored settlement" and retained:
            raise ValueError("Retention only applies to factor settlements")
        if date.fromisoformat(day) <= date.fromisoformat(through):
            movement = -amount if kind == "payment" else amount - retained
            movements.append((day, ref, movement))
    for day, group in groupby(sorted(movements), key=lambda row: row[0]):
        rows = list(group)
        if len(rows) == 1:
            _, ref, movement = rows[0]
            balance += movement
            timeline.append((day, ref, movement, balance))
            continue
        outgoing = sum(min(value, 0) for _, _, value in rows)
        incoming = sum(max(value, 0) for _, _, value in rows)
        batches = [("Payments first (funding stress)", outgoing), ("Receipts", incoming)]
        if receipts_cleared_first:
            batches = [("Receipts confirmed cleared", incoming), ("Payments", outgoing)]
        for label, movement in batches:
            if movement:
                balance += movement
                timeline.append((day, label, movement, balance))
    return timeline


EVENTS = [("2026-11-26","Factor remittance","factored settlement",10000,8500),
          ("2026-11-27","Supplier run","payment",14000,0),
          ("2026-11-30","Customer receipt","receipt",5000,0)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--delay-remittance", action="store_true",
                        help="Move the factor remittance from Thursday to the following Tuesday")
    parser.add_argument("--same-day", choices=["unconfirmed", "cleared"],
                        help="Test the supplier run before or after a same-day receipt clears")
    args = parser.parse_args()
    if args.same_day:
        day = "2026-12-01"
        rows = forecast(1000, [(day, "R1", "receipt", 1000, 0), (day, "P1", "payment", 1500, 0)],
                        day, receipts_cleared_first=args.same_day == "cleared")
        print("Additional funding required: GBP", max(0, -min(row[-1] for row in rows)))
        print("Closing cash: GBP", rows[-1][-1])
        return
    events = EVENTS
    through = "2026-11-30"
    if args.delay_remittance:
        through = "2026-12-01"
        events = [(through if kind == "factored settlement" else day, ref, kind, amount, retained)
                  for day, ref, kind, amount, retained in EVENTS]
    for line in forecast(12000, events, through):
        print(*line, sep=" | ")


if __name__ == "__main__":
    main()
