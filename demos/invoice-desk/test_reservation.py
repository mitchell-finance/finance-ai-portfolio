import sqlite3
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from reservation import Invoice, initialise, review, post, accept_final_pair


class ReservationTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name)/"ledger.db"
        initialise(self.path)

    def totals(self):
        with closing(sqlite3.connect(self.path)) as db:
            return db.execute("SELECT COUNT(*),SUM(units),SUM(units*unit_pence) FROM postings").fetchone()

    def test_two_references_compete_for_the_same_ten_units(self):
        start = threading.Barrier(2, timeout=10)

        def worker(invoice):
            evidence = review(self.path, invoice)
            start.wait()
            return post(self.path, invoice, evidence), evidence

        with ThreadPoolExecutor(max_workers=2) as pool:
            attempts = list(pool.map(worker, [Invoice('INV-71'), Invoice('INV-171')]))
        self.assertEqual([approval[1] for _,approval in attempts], [1,1])
        self.assertCountEqual([outcome for outcome,_ in attempts],
                              ['Posted','Hold: insufficient unbilled units'])
        self.assertEqual(self.totals(), (1,10,45000))
        winner = next(approval for outcome,approval in attempts if outcome=='Posted')
        initialise(self.path)
        self.assertEqual(post(self.path,winner[0],winner),'Already posted')
        changed = Invoice(winner[0].ref,2)
        self.assertEqual(post(self.path,changed,winner),'Hold: conflicting retry')
        self.assertEqual(self.totals(), (1,10,45000))

    def test_new_delivery_requires_new_decision_and_limits_charge_to_two(self):
        first, second = Invoice('INV-71'), Invoice('INV-172',2)
        self.assertEqual(post(self.path,first,review(self.path,first)),'Posted')
        previous = review(self.path,second)
        accept_final_pair(self.path)
        accept_final_pair(self.path)
        self.assertEqual(post(self.path,second,previous),'Hold: obtain fresh approval')
        alias = Invoice('INV-171')
        self.assertEqual(post(self.path,alias,review(self.path,alias)),'Hold: insufficient unbilled units')
        self.assertEqual(post(self.path,second,review(self.path,second)),'Posted')
        self.assertEqual(self.totals(),(2,12,54000))

    def test_review_does_not_override_bank_mismatch(self):
        doc = Invoice('INV-73',bank='B')
        self.assertEqual(post(self.path,doc,review(self.path,doc)),'Hold: verify bank independently')
        self.assertEqual(self.totals()[0],0)
