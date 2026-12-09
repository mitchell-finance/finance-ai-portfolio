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
        rows.extend([dict(event, event="U-04", account="FH02"), dict(event, event="U-05", service="Main circuit"),
                     dict(event, event="U-06", date="2026-07-01")])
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

    def test_replaying_usage_export_does_not_double_the_charge(self):
        rows = read_csv("usage-events.csv")
        expected = (Decimal("0.02"), Decimal("0.03"))
        self.assertEqual(rate_events(rows + list(reversed(rows)))[("FH01", "Second circuit", "2026-06")], expected)

    def test_reused_id_with_changed_units_stops_rating(self):
        rows = read_csv("usage-events.csv")
        with self.assertRaisesRegex(ValueError, "Conflicting usage event U-01"):
            rate_events(rows + [dict(rows[0], units="2")])
