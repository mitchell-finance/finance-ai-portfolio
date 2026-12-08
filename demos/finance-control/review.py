"""Rebuild the fictional November close and the next thirteen weekly cash balances."""
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path


def load_case():
    return json.loads(Path(__file__).with_name("november.json").read_text(encoding="utf-8"),
                      parse_int=Decimal)


def close_month(case):
    ledger = case["ledger"].copy()
    if sum(ledger.values()) != 0:
        raise ValueError("Opening trial balance does not balance")
    contract = case["annual_subscription"]
    earned = contract["value"] * contract["months_delivered"] / contract["months"]
    unearned = contract["value"] - earned
    supplier = case["contractor"]
    bill = (supplier["usd"] * Decimal(supplier["gbp_per_usd"])).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP)
    fee = case["bank_statement"]["unposted_fee"]
    journals = [("Annual invoice deferral", "revenue", "deferred", unearned),
                ("Unrecorded contractor invoice", "operating_cost", "payables", bill),
                ("November bank fee", "operating_cost", "bank", fee)]
    for _, debit, credit, amount in journals:
        ledger[debit] += amount
        ledger[credit] -= amount
    support = case["schedules"]
    expected = {"bank": case["bank_statement"]["closing"],
                "receivables": sum(support["unpaid_customer_invoices"].values()),
                "prepayments": support["prepaid_hosting_remaining"],
                "payables": -sum(support["suppliers"].values()) - bill,
                "deferred": -support["other_unearned_contracts"] - unearned,
                "revenue": -sum(end for _, _, end in case["subscriptions"])
                           - support["one_off_services_delivered"]}
    for account, amount in expected.items():
        if ledger[account] != amount:
            raise ValueError(f"Hold close: {account} ledger {ledger[account]} vs schedule {amount}")
    return ledger, journals


def profit(book):
    return -(book["revenue"] + book["payroll"] + book["operating_cost"])


def retention(customers):
    opening = sum(start for _, start, _ in customers)
    retained = sum(min(start, end) for _, start, end in customers)
    existing_end = sum(end for _, start, end in customers if start > 0)
    closing = sum(end for _, _, end in customers)
    return opening, closing, retained / opening, existing_end / opening


def forecast(case, ledger, collection_week, buy=False):
    plan = case["forecast"]
    balance = ledger["bank"]
    rows = []
    for week in range(1, 14):
        receipts = plan["weekly_new_collections"]
        payments = plan["weekly_overheads"]
        if week == collection_week:
            receipts += ledger["receivables"]
        if week == 1:
            payments += -ledger["payables"] + case["contractor"]["transfer_fee_gbp"]
            if buy:
                payments += plan["annual_tool_offer"]
        if week in plan["payroll_weeks"]:
            payments += ledger["payroll"]
        balance += receipts - payments
        rows.append((week, receipts, payments, balance))
    return rows


def main():
    case = load_case()
    ledger, journals = close_month(case)
    for name, debit, credit, amount in journals:
        print(f"{name}: DR {debit}, CR {credit}, GBP {amount:,.2f}")
    print(f"Operating result: draft {profit(case['ledger']):,.2f}, corrected {profit(ledger):,.2f}")
    for account, value in ledger.items():
        print(f"{account:16} {value:12,.2f}")
    opening, closing, gross, net = retention(case["subscriptions"])
    print(f"MRR {opening:,.0f} to {closing:,.0f}; GRR {gross:.1%}; NRR {net:.1%}")
    plan = case["forecast"]
    for label, timing, buy in [("Base", plan["collection_week"], False),
                               ("Late collection", plan["late_week"], False),
                               ("Late + purchase", plan["late_week"], True),
                               ("Opening debt uncollected", None, False)]:
        rows = forecast(case, ledger, timing, buy)
        print(f"\n{label}: week | receipts | payments | closing GBP")
        for week, receipts, payments, balance in rows:
            print(f"{week:2} | {receipts:9,.2f} | {payments:9,.2f} | {balance:9,.2f}")
        breaches = [week for week, _, _, cash in rows if cash < plan["floor"]]
        print("First week below floor:", breaches[0] if breaches else "none")


if __name__ == "__main__":
    main()
