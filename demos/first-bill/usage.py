"""Compare two rating configurations for the fictional usage tariff, GBP before VAT."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from check import PENNY, PERIOD, contract_charges, read_csv

UNIT_RATE = Decimal("0.005")


def penny(amount):
    return amount.quantize(PENNY, rounding=ROUND_HALF_UP)


def rate_events(events):
    unrounded = defaultdict(Decimal)
    event_rounded = defaultdict(Decimal)
    for event in events:
        key = event["account"], event["service"], event["date"][:7]
        charge = Decimal(event["units"]) * UNIT_RATE
        unrounded[key] += charge
        event_rounded[key] += penny(charge)
    return {key: (penny(total), event_rounded[key]) for key, total in unrounded.items()}


def main():
    recurring = contract_charges(read_csv("contract.csv"), PERIOD)
    key = ("FH01", "Second circuit", PERIOD)
    rates = rate_events(read_csv("usage-events.csv"))
    base = sum(amount for (account, _, month), amount in recurring.items()
               if (account, month) == (key[0], key[2]))
    print("FH01 | Second circuit | June usage | GBP before VAT | UK queue cleared")
    for row in read_csv("usage-trials.csv"):
        trial_key = row["account"], row["service"], row["period"]
        if trial_key != key:
            raise ValueError(f"Unexpected trial line: {trial_key}")
        expected, per_event = rates[trial_key]
        actual = Decimal(row["gbp"])
        label = row["run"]
        print(f"Contract rounding {expected:.2f} | per-event rounding {per_event:.2f}")
        decision = "RELEASE" if actual == expected else "HOLD"
        print(f"{label}: expected {expected:.2f} | usage billed {actual:.2f} | "
              f"difference {actual - expected:+.2f} | bill {base + actual:.2f} | {decision}")


if __name__ == "__main__":
    main()
