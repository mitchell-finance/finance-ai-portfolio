import unittest
from decimal import Decimal

from check import PERIOD, contract_charges, read_csv, reconcile


class FirstBillTests(unittest.TestCase):
    def check_case(self, trial, queue):
        return reconcile(read_csv("contract.csv"), read_csv(trial), read_csv(queue))

    def test_activation_starts_the_charge(self):
        expected = contract_charges(read_csv("contract.csv"), PERIOD)
        self.assertEqual(expected[("FH01", "Second circuit", PERIOD)], Decimal("150.00"))
        self.assertEqual(sum(expected.values()), Decimal("450.00"))

    def test_correct_trial_with_queued_duplicate(self):
        first, second = self.check_case("trial.csv", "queue-before.csv")
        self.assertEqual(first[-1], "PASS")
        self.assertEqual(second[3:], (150, 150, 150, 1, 150, "HOLD"))

    def test_offsetting_instructions_hold_until_both_are_cleared(self):
        first, second = self.check_case("trial.csv", "queue-offsetting.csv")
        self.assertEqual(first[-1], "PASS")
        self.assertEqual(second[3:], (150, 150, 0, 2, 0, "HOLD"))
        cleared = self.check_case("trial.csv", "queue-after.csv")
        self.assertEqual(cleared[1][3:], (150, 150, 0, 0, 0, "PASS"))

    def test_clearance_rerun(self):
        rows = self.check_case("trial.csv", "queue-after.csv")
        self.assertEqual([row[-2:] for row in rows], [(0, "PASS"), (0, "PASS")])

    def test_correct_total_wrong_service(self):
        rows = self.check_case("trial-wrong-service.csv", "queue-after.csv")
        self.assertEqual(sum(row[4] for row in rows), 450)
        self.assertEqual([row[-2:] for row in rows], [(150, "HOLD"), (-150, "HOLD")])

    def test_queue_for_another_account_or_period_is_separate(self):
        charge, = read_csv("queue-before.csv")
        rows = reconcile(read_csv("contract.csv"), read_csv("trial.csv"),
                         [dict(charge, account="FH02"), dict(charge, period="2026-07")])
        self.assertEqual([(row[0], row[-1]) for row in rows],
                         [("FH01", "PASS"), ("FH01", "PASS"), ("FH02", "HOLD")])
