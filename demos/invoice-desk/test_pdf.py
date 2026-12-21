from pathlib import Path
import unittest
from create_pdf import fixture

class FixtureTests(unittest.TestCase):
    def test_source_files(self):
        for ref, units, bank in [("INV-71",10,"A"),("INV-72",12,"A"),("INV-73",10,"B"),("INV-70",10,"A")]:
            self.assertEqual(Path(__file__).with_name(ref+".pdf").read_bytes(), fixture(ref, units, bank))
