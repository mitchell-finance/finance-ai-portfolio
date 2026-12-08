import unittest
from decimal import Decimal

from payments import check_run, extract
from review import close_month, forecast, load_case, profit, retention


class ControlTests(unittest.TestCase):
    def setUp(self):
        self.case = load_case()
        self.book, self.journals = close_month(self.case)

    def test_rebuild_close_without_changing_source(self):
        self.assertEqual(profit(self.case["ledger"]), 3000)
        self.assertEqual(profit(self.book), -12100)
        self.assertEqual(sum(self.book.values()), 0)
        self.assertEqual(close_month(self.case), (self.book, self.journals))

    def test_balanced_ledger_can_still_fail_bank_tie(self):
        self.case["bank_statement"]["closing"] -= 1
        with self.assertRaisesRegex(ValueError, "Hold close: bank"):
            close_month(self.case)

    def test_receivables_need_independent_support(self):
        self.case["schedules"]["unpaid_customer_invoices"]["INV-033"] -= 100
        with self.assertRaisesRegex(ValueError, "Hold close: receivables"):
            close_month(self.case)

    def test_mrr_flat_with_customer_loss(self):
        start, end, gross, net = retention(self.case["subscriptions"])
        self.assertEqual((start, end, gross), (12000, 12000, Decimal("0.875")))
        self.assertEqual(round(net * 100, 1), Decimal("91.7"))

    def test_forecast_and_intra_period_floor(self):
        base = forecast(self.case, self.book, 2)
        late = forecast(self.case, self.book, 9)
        purchase = forecast(self.case, self.book, 9, True)
        self.assertEqual(base[0], (1, 4500, 18420, 63980))
        self.assertEqual(base[-1][-1], late[-1][-1])
        self.assertEqual(base[-1][-1], 35180)
        self.assertEqual(late[7][-1], 30680)
        self.assertEqual(purchase[7][-1], 12680)
        self.assertEqual(next(w for w, _, _, c in purchase if c < 30000), 4)

    def test_unreceived_debt_is_not_cash(self):
        missed = forecast(self.case, self.book, None)
        self.assertEqual(missed[-1][-1], 17180)

    def test_beneficiary_error_survives_total_check(self):
        self.assertEqual(check_run(self.case, extract("payment-trial.csv")),
                         ["US-019: beneficiary differs"])
        self.assertEqual(check_run(self.case, extract("payment-corrected.csv")), [])

    def test_duplicate_and_missing_invoice_hold(self):
        rows = extract("payment-corrected.csv")
        issues = check_run(self.case, [rows[0], rows[0], rows[2]])
        self.assertIn("UK-071: duplicate instruction", issues)
        self.assertIn("UK-076: missing instruction", issues)

    def test_foreign_currency_error_holds(self):
        rows = extract("payment-corrected.csv")
        rows[-1]["currency"] = "GBP"
        self.assertTrue(check_run(self.case, rows))
