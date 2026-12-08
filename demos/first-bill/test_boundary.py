from decimal import Decimal
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest

from boundary import create_ledger, map_trial, post_credit
from check import read_csv, reconcile


class MappingTests(unittest.TestCase):
    def test_missing_mapping_holds_correct_total(self):
        group = read_csv("group-lines.csv")
        self.assertEqual(sum(Decimal(row["gbp"]) for row in group), 450)
        with self.assertRaisesRegex(ValueError, "JUN-02: no UK service"):
            map_trial(group, read_csv("service-map.csv")[:1])

    def test_restored_mapping_passes_both_services(self):
        trial = map_trial(read_csv("group-lines.csv"), reversed(read_csv("service-map.csv")))
        result = reconcile(read_csv("contract.csv"), trial, read_csv("queue-after.csv"))
        self.assertEqual([row[-1] for row in result], ["PASS", "PASS"])

    def test_ambiguous_mapping_holds(self):
        mappings = read_csv("service-map.csv")
        with self.assertRaisesRegex(ValueError, "Ambiguous"):
            map_trial(read_csv("group-lines.csv"), mappings + mappings[:1])


class CreditTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "ledger.db"
        self.db = sqlite3.connect(self.path)
        self.addCleanup(self.db.close)
        create_ledger(self.db)
        with self.db:
            self.db.execute("INSERT INTO invoice_line VALUES ('FH01','INV-JUN','JUN-02',15000)")
        self.instruction = ("UK-CR-40", "FH01", "INV-JUN", "JUN-02", 4000)

    def test_retry_from_new_connection(self):
        self.assertEqual(post_credit(self.db, *self.instruction), "POSTED")
        retry = sqlite3.connect(self.path)
        self.addCleanup(retry.close)
        self.assertIn("REPLAY", post_credit(retry, *self.instruction))
        self.assertEqual(retry.execute("SELECT COUNT(*), SUM(pence) FROM customer_credit").fetchone(),
                         (1, 4000))

    def test_changed_replay_held(self):
        post_credit(self.db, *self.instruction)
        with self.assertRaisesRegex(ValueError, "different details"):
            post_credit(self.db, *self.instruction[:-1], 5000)

    def test_missing_original_held(self):
        with self.assertRaisesRegex(ValueError, "invoice line missing"):
            post_credit(self.db, "CR-2", "FH02", "INV-JUN", "JUN-02", 4000)

    def test_cumulative_credits_cannot_exceed_line(self):
        post_credit(self.db, *self.instruction)
        with self.assertRaisesRegex(ValueError, "remaining line value"):
            post_credit(self.db, "CR-2", "FH01", "INV-JUN", "JUN-02", 12000)
