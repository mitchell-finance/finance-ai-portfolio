"""Check two synthetic bank-file extracts against the approved invoice schedule."""
import csv
from decimal import Decimal
from pathlib import Path

from review import load_case


def check_run(case, rows):
    expected = {ref: ("GBP", amount) for ref, amount in case["schedules"]["suppliers"].items()}
    foreign = case["contractor"]
    expected[foreign["invoice"]] = ("USD", foreign["usd"])
    issues = []
    seen = set()
    for row in rows:
        ref = row["invoice"]
        if ref in seen:
            issues.append(f"{ref}: duplicate instruction")
        seen.add(ref)
        if expected.get(ref) != (row["currency"], Decimal(row["native_amount"])):
            issues.append(f"{ref}: invoice, currency or amount differs")
        if not row["bank_file_payee"] or row["bank_file_payee"] != case["approved_payees"].get(ref):
            issues.append(f"{ref}: beneficiary differs")
    for ref in sorted(expected.keys() - seen):
        issues.append(f"{ref}: missing instruction")
    return issues


def extract(name):
    with Path(__file__).with_name(name).open(newline="", encoding="utf-8") as stream:
        return list(csv.DictReader(stream))


if __name__ == "__main__":
    for name in ["payment-trial.csv", "payment-corrected.csv"]:
        issues = check_run(load_case(), extract(name))
        print(name, "HOLD: " + ", ".join(issues) if issues else "MATCH: ready for authorisation")
