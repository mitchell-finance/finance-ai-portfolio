"""Compare two rating configurations for the fictional usage tariff, GBP before VAT."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from check import PENNY, PERIOD, read_csv, reconcile

UNIT_RATE = Decimal("0.005")


def penny(amount):
    return amount.quantize(PENNY, rounding=ROUND_HALF_UP)


def rate_events(events):
    unrounded = defaultdict(Decimal)
    event_rounded = defaultdict(Decimal)
    seen = {}
    for event in events:
        event_id = event["event"].strip()
        if not event_id:
            raise ValueError("Missing usage event ID")
        details = (event["account"], event["service"], event["date"], Decimal(event["units"]))
        if event_id in seen:
            if seen[event_id] != details:
                raise ValueError(f"Conflicting usage event {event_id}: hold for review")
            continue
        seen[event_id] = details
        key = event["account"], event["service"], event["date"][:7]
        charge = details[3] * UNIT_RATE
        unrounded[key] += charge
        event_rounded[key] += penny(charge)
    return {key: (penny(total), event_rounded[key]) for key, total in unrounded.items()}


def check_bill(recurring_lines, expected_usage, trial_usage):
    usage_matches = trial_usage == expected_usage
    recurring_passes = bool(recurring_lines) and all(line[-1] == "PASS" for line in recurring_lines)
    return ("Usage matches" if usage_matches else "Usage difference",
            "RELEASE" if usage_matches and recurring_passes else "HOLD")


def main():
    contracts = read_csv("contract.csv")
    trial = read_csv("trial.csv")
    rates = rate_events(read_csv("usage-events.csv"))
    key = ("FH01", "Second circuit", PERIOD)
    print("FH01 | Second circuit | June usage | GBP before VAT")
    for row in read_csv("usage-trials.csv"):
        if (row["account"], row["service"], row["period"]) != key:
            raise ValueError(f"Unexpected trial line: {row}")
        expected, per_event = rates[key]
        actual = Decimal(row["gbp"])
        print(f"{row['run']}: contract rounding {expected:.2f} | per-event rounding {per_event:.2f}")
        for extract in ("queue-before.csv", "queue-after.csv"):
            lines = [line for line in reconcile(contracts, trial, read_csv(extract))
                     if line[0] == key[0]]
            usage_result, decision = check_bill(lines, expected, actual)
            pending = sum(line[6] for line in lines)
            queued = sum(line[5] for line in lines)
            bill = sum(line[4] for line in lines) + actual
            print(f"{usage_result} | trial usage {actual:.2f} | difference {actual - expected:+.2f} | "
                  f"trial bill {bill:.2f} | UK queue {pending} pending ({queued:.2f}) | "
                  f"UK Finance: {decision}")


if __name__ == "__main__":
    main()
