"""Check the API source against the related batch fixture using a separate reader."""
from pathlib import Path
from unittest import TestCase
import ast
import json

class LabTests(TestCase):
    def test_opening_batch(self):
        module = ast.parse(Path('../import-recovery/recover.py').read_text(encoding='utf8'))
        rows = next(ast.literal_eval(stmt.value) for stmt in module.body
                    if isinstance(stmt, ast.Assign) and stmt.targets[0].id == "ROWS")
        fixture = json.loads(Path("batch.json").read_text(encoding="utf8"))
        self.assertEqual(rows, [(r["id"], r["customer"], r["pence"]) for r in fixture])
        self.assertEqual(sum(row[2] for row in rows), 362500)
