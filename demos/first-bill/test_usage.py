import unittest
from decimal import Decimal

from check import read_csv
from usage import rate_events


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
