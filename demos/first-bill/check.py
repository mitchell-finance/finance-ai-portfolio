"""Reconcile the synthetic June bill before authorising release. All figures exclude VAT."""
import calendar
import csv
from collections import defaultdict
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

HERE = Path(__file__).resolve().parent
PERIOD = "2026-06"
PENNY = Decimal("0.01")


def read_csv(name):
    with (HERE / name).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def contract_charges(contracts, period):
    first = date.fromisoformat(period + "-01")
    days = calendar.monthrange(first.year, first.month)[1]
    last = first.replace(day=days)
    expected = {}
    for row in contracts:
        key = row["account"], row["service"], period
        if key in expected:
            raise ValueError(f"Repeated service in contract: {key}")
        activation = date.fromisoformat(row["activated"])
        chargeable_days = max(0, (last - max(activation, first)).days + 1)
        charge = Decimal(row["monthly_gbp"]) * chargeable_days / days
        expected[key] = charge.quantize(PENNY, rounding=ROUND_HALF_UP)
    return expected


def charges_by_service(rows, period):
    amounts = defaultdict(Decimal)
    for row in rows:
        if row["period"] == period:
            key = row["account"], row["service"], period
            amounts[key] += Decimal(row["gbp"])
    return amounts


def reconcile(contracts, trial_rows, queue_rows, period=PERIOD):
    expected = contract_charges(contracts, period)
    trial = charges_by_service(trial_rows, period)
    queue = defaultdict(Decimal)
    pending = defaultdict(int)
    for row in queue_rows:
        if row["period"] == period:
            key = row["account"], row["service"], period
            queue[key] += Decimal(row["gbp"])
            pending[key] += 1
    lines = []
    for key in sorted(expected.keys() | trial.keys() | queue.keys()):
        due = expected.get(key, Decimal(0))
        billed, queued = trial[key], queue[key]
        difference = billed + queued - due
        decision = "PASS" if billed == due and pending[key] == 0 and key in expected else "HOLD"
        lines.append((*key, due, billed, queued, pending[key], difference, decision))
    return lines


def main():
    contracts = read_csv("contract.csv")
    for title, trial, queue in [
        ("First check", "trial.csv", "queue-before.csv"),
        ("Offsetting UK instructions", "trial.csv", "queue-offsetting.csv"),
        ("Rerun after queue clearance", "trial.csv", "queue-after.csv"),
        ("Wrong service", "trial-wrong-service.csv", "queue-after.csv"),
    ]:
        lines = reconcile(contracts, read_csv(trial), read_csv(queue))
        print(f"\n{title} (GBP before VAT)")
        print("Account | Service | Period | Expected | Trial | Net queued | Pending items | Difference | Decision")
        for account, service, period, due, billed, queued, count, diff, decision in lines:
            print(f"{account} | {service} | {period} | {due:.2f} | {billed:.2f} | "
                  f"{queued:.2f} | {count} | {diff:+.2f} | {decision}")
        release = all(line[-1] == "PASS" for line in lines)
        print("Finance decision:", "RELEASE" if release and lines else "HOLD")


if __name__ == "__main__":
    main()
