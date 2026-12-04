import unittest
from review import assess, load


class WorkflowEvidenceTests(unittest.TestCase):
    def test_browser_valuations_reconcile_to_source_pack(self):
        valuations = load("valuations.json")
        self.assertEqual(set(valuations), {"2026-10-31", "2026-11-03"})
        for day, published in valuations.items():
            amount, pending, _ = assess(load("evidence.json"), load("interpretation.json"), day)
            self.assertEqual(published, {"available": amount, "uncertified": pending})
