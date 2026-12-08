import unittest
from decimal import Decimal

from check import read_csv, reconcile
from usage import check_bill, rate_events


class UsageTests(unittest.TestCase):
    def test_trial_rounds_three_half_pennies_too_early(self):
        rates = rate_events(read_csv("usage-events.csv"))
        self.assertEqual(rates[("FH01", "Second circuit", "2026-06")],
                         (Decimal("0.02"), Decimal("0.03")))

    def test_rounding_groups_are_independent(self):
        rows = read_csv("usage-events.csv")
        event = rows[0]
        rows.extend([dict(event, account="FH02"), dict(event, service="Main circuit"),
                     dict(event, date="2026-07-01")])
        result = rate_events(rows)
        self.assertEqual(len(result), 4)
        self.assertEqual(sum(due for due, _ in result.values()), Decimal("0.05"))

    def test_usage_and_recurring_lines_must_both_pass(self):
        expected, _ = rate_events(read_csv("usage-events.csv"))[("FH01", "Second circuit", "2026-06")]
        original, corrected = [Decimal(row["gbp"]) for row in read_csv("usage-trials.csv")]
        for trial, queue, actual, result in [
            ("trial.csv", "queue-before.csv", corrected, ("Usage matches", "HOLD")),
            ("trial.csv", "queue-offsetting.csv", corrected, ("Usage matches", "HOLD")),
            ("trial-wrong-service.csv", "queue-after.csv", corrected, ("Usage matches", "HOLD")),
            ("trial.csv", "queue-after.csv", original, ("Usage difference", "HOLD")),
            ("trial.csv", "queue-after.csv", corrected, ("Usage matches", "RELEASE")),
        ]:
            with self.subTest(trial=trial, queue=queue, actual=actual):
                lines = reconcile(read_csv("contract.csv"), read_csv(trial), read_csv(queue))
                self.assertEqual(check_bill(lines, expected, actual), result)
