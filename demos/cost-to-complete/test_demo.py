import json
import unittest
from pathlib import Path
from forecast import bridge


class ForecastChecks(unittest.TestCase):
    def setUp(self):
        self.case = json.loads(Path(__file__).with_name("forecast.json").read_text(encoding="utf-8"))

    def test_allowance_replaced(self):
        self.assertEqual(bridge(self.case), (6600, 5500, 52600, 7400))

    def test_later_accrual_moves_remaining_cost_only(self):
        self.case["ledger"].append({"ref":"AC-32","amount":1100})
        self.assertEqual(bridge(self.case), (6600, 4400, 52600, 7400))

    def test_duplicate_accrual_requires_review(self):
        self.case["ledger"] *= 2
        with self.assertRaises(ValueError):
            bridge(self.case)

    def test_invoice_replaces_reversed_accrual_in_any_export_order(self):
        case = json.loads(Path(__file__).with_name("accrual-reversal.json").read_text())
        case["ledger"].reverse()
        self.assertEqual(bridge(case), (6600, 5500, 52600, 7400))

    def test_unmatched_partial_or_repeated_reversal_requires_review(self):
        for entries in [ [{"ref":"RV","amount":-1100}],
                         [{"ref":"RV","amount":-1100,"reverses":"AC-99"}],
                         [{"ref":"RV","amount":-550,"reverses":"AC-31"}],
                         [{"ref":ref,"amount":-1100,"reverses":"AC-31"} for ref in ("RV1","RV2")] ]:
            with self.subTest(entries=entries), self.assertRaises(ValueError):
                bridge({**self.case, "ledger": self.case["ledger"] + entries})

    def test_invoice_cannot_replace_an_open_accrual(self):
        invoice = {"ref": "PI-92", "amount": 1100, "replaces_accrual": "AC-31"}
        self.case["ledger"].append(invoice)
        with self.assertRaisesRegex(ValueError, "Review invoice replacement"):
            bridge(self.case)

    def test_two_invoices_cannot_replace_the_same_accrual(self):
        case = json.loads(Path(__file__).with_name("accrual-reversal.json").read_text())
        case["ledger"].append(dict(case["ledger"][-1], ref="PI-93"))
        with self.assertRaisesRegex(ValueError, "Review invoice replacement"):
            bridge(case)
