import unittest

from verify import candidates, control, load, verify


class Reconciliation(unittest.TestCase):
    def test_two_combinations(self):
        case = load()
        self.assertEqual(candidates(case["receipt"], case["items"]), [
            ("INV-1042", "INV-1051"), ("INV-1042", "INV-1057", "CN-218")])

    def test_wrong_customer_and_currency(self):
        case = load()
        for key, value in (("currency", "EUR"), ("account", "C-205")):
            rows = [case["receipt"] | {key: value}]
            self.assertEqual(candidates(case["receipt"], rows), [])

    def test_duplicate_item(self):
        case = load()
        with self.assertRaises(ValueError):
            candidates(case["receipt"], case["items"] * 2)

    def test_balance_by_scenario(self):
        for route, entries, amount in (("standard", 1, 880000), ("stale", 0, 915000),
                                       ("negation", 0, 880000)):
            result = control(route)
            self.assertEqual(len(result["ledger"]), entries)
            self.assertEqual(result["netReceivablePence"], amount)

    def test_wrong_allocation_balances(self):
        report = control("standard")
        report["ledger"][0]["documents"] = ["INV-1042", "INV-1051"]
        with self.assertRaisesRegex(ValueError, "ledger"):
            verify(report, "standard")

    def test_double_post(self):
        report = control("standard")
        report["ledger"] *= 2
        with self.assertRaisesRegex(ValueError, "ledger"):
            verify(report, "standard")

    def test_invalid_approval(self):
        report = control("standard")
        report["ledger"][0]["approved"] = 1
        with self.assertRaisesRegex(ValueError, "ledger"):
            verify(report, "standard")

    def test_changed_terms(self):
        report = control("standard")
        report["advice"]["apply"].pop()
        with self.assertRaisesRegex(ValueError, "advice"):
            verify(report, "standard")

    def test_penny_difference(self):
        report = control("stale")
        report["netReceivablePence"] -= 1
        with self.assertRaisesRegex(ValueError, "netReceivablePence"):
            verify(report, "stale")
