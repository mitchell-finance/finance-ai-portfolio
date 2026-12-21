"""Independent control totals calculated from the fictional register."""
import json
from fractions import Fraction
from pathlib import Path
import unittest

DATA = json.loads(Path(__file__).with_name("records.json").read_text(encoding="utf8"))
OCT, NOV = DATA["months"]


def gross(r):
    return sum(r[k] * (r["price"] - r[k + "Cost"]) for k in ("standard", "express")) - (
        r["accrual"] + r["hours"] * r["premium"]
    )


class MarginTests(unittest.TestCase):
    def test_ledger(self):
        for r in DATA["months"]:
            self.assertEqual(gross(r), r["control"])

    def test_margins(self):
        for r, rate in [(OCT, Fraction(3, 10)), (NOV, Fraction(1, 5))]:
            sales = (r["standard"] + r["express"]) * r["price"]
            self.assertEqual(Fraction(gross(r), sales), rate)

    def test_bridge(self):
        volume = gross(OCT) * 11 // 10
        mix = gross(OCT | {k: NOV[k] for k in ("standard", "express")})
        rate = gross(NOV | {"hours": 0, "accrual": 0})
        overtime = gross(NOV | {"accrual": 0})
        steps = [gross(OCT), volume, mix, rate, overtime, gross(NOV)]
        self.assertEqual([b-a for a, b in zip(steps, steps[1:])],
                         [1500000, -500000, -1950000, -1850000, -1200000])

    def test_release(self):
        self.assertTrue(DATA["invoice"]["inUnitCost"])
        self.assertEqual(gross(NOV) + DATA["costs"]["pence"], 12200000)
        self.assertEqual(16500000 - gross(NOV) - NOV["accrual"], 4300000)

    def test_history(self):
        self.assertEqual(len(DATA["history"]), 12)
        self.assertTrue(all(len(x) == 3 for x in DATA["history"]))

    def test_references(self):
        ids = [x[0] for x in DATA["documents"]]
        self.assertEqual(len(set(ids)), 8)
        self.assertEqual(len(ids), 8)
