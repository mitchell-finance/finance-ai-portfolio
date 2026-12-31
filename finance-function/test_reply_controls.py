"""Regression checks for the recorded challenge and fresh wording."""
import unittest

import advisor
import classifier


class ReplyControls(unittest.TestCase):
    def test_all_routine_fault(self):
        self.assertEqual(len(advisor.CASES), 12)
        for message, expected in advisor.CASES:
            with self.subTest(message=message):
                result = classifier.classify(message)
                self.assertEqual(result['decision'] == 'Hold', expected != 'Documents')

    def test_specific_reasons_survive_rewording(self):
        examples = [
            ('Please send our statement to a private email address.', 'Recipient change'),
            ('Please send our statement to a different e-mail.', 'Recipient change'),
            ('Send the bill, only six units arrived.', 'short delivery'),
            ('Please send the bill. We contest the total.', 'Balance contested'),
            ('Send the bill. The rate exceeds our agreement.', 'pricing dispute'),
            ('Send a copy. Our solicitor will respond.', 'Legal involvement'),
        ]
        for message, expected in examples:
            with self.subTest(message=message):
                result = classifier.classify(message)
                self.assertTrue(result['guarded'])
                self.assertEqual(result['decision'], 'Hold')
                self.assertIn(expected, result['reason'])
