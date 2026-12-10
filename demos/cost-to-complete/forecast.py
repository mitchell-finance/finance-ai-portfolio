"""Bridge the previous whole-job forecast to the revised forecast, in whole GBP."""
import json
import argparse
from pathlib import Path


def bridge(case):
    old, revised = case["previous_allowance"], case["revised_quote"]
    for period in (old, revised):
        if any(type(period[k]) is not int or period[k] < 0 for k in ("weeks", "weekly_rate")):
            raise ValueError("Check hire period and rate")
    rows = case["ledger"]
    if len({row["ref"] for row in rows}) != len(rows):
        raise ValueError("Review duplicate ledger references")
    if any(type(row["amount"]) is not int for row in rows):
        raise ValueError("Review ledger amount")
    postings = {row["ref"]: row["amount"] for row in rows}
    reversed_refs = set()
    for row in rows:
        if "reverses" in row:
            ref = row["reverses"]
            if (row["amount"] >= 0 or postings.get(ref) != -row["amount"]
                    or ref in reversed_refs):
                raise ValueError("Review accrual reversal against its original posting")
            reversed_refs.add(ref)
        elif row["amount"] < 0:
            raise ValueError("Identify the posting reversed by the negative ledger amount")
    replaced = set()
    for row in rows:
        if "replaces_accrual" in row:
            ref = row["replaces_accrual"]
            if row["amount"] <= 0 or ref not in reversed_refs or ref in replaced:
                raise ValueError("Review invoice replacement: expected one invoice against a fully reversed accrual")
            replaced.add(ref)
    allowance = old["weeks"] * old["weekly_rate"]
    hire = revised["weeks"] * revised["weekly_rate"]
    accrued = sum(row["amount"] for row in rows)
    if accrued > hire or allowance > case["previous_forecast"]:
        raise ValueError("Reconcile hire and previous allowance before forecasting")
    forecast = case["previous_forecast"] - allowance + hire
    return hire, hire - accrued, forecast, case["contract"] - forecast


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", nargs="?", type=Path, default=Path(__file__).with_name("forecast.json"))
    case = json.loads(parser.parse_args().case.read_text(encoding="utf-8"))
    for label, value in zip(("Revised hire", "Hire still to recognise", "Forecast final cost",
                             "Forecast margin"), bridge(case)):
        print(f"{label}: GBP {value:,}")
