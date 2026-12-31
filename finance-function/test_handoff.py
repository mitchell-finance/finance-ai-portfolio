from unittest import TestCase
import sqlite3
import handoff as h

class TestHandoff(TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.row_factory=sqlite3.Row
    def investigate(self,text=h.EXAMPLE,ask=None):
        return h.handle(self.db,'a',dict(action='investigate',text=text,live=bool(ask),revision=0),ask)

    def test_journey(self):
        s=self.investigate()
        self.assertEqual(s['stage'],'review')
        self.assertEqual([r['balance'] for r in s['invoices']],[0,0,0,1200])
        self.assertEqual(len(s['agents']),6)
        s=h.handle(self.db,'a',dict(action='approve',revision=1))
        self.assertEqual(s['stage'],'approved')
        self.assertEqual(len(h.handle(self.db,'a',{})['audit']),2)
        self.assertEqual(h.handle(self.db,'b',{})['stage'],'inbox')
        with self.assertRaises(ValueError):h.handle(self.db,'a',dict(action='approve',revision=2))

    def test_mismatch(self):
        for i,(old,new) in enumerate([('£42,500','£42,600'),('£1,200','£1,100'),('INV-81','INV-85'),
                                      ('paid','have not paid'),('£1,200','£1,200.20')]):
            s=h.handle(self.db,'a',dict(action='investigate',text=h.EXAMPLE.replace(old,new),revision=i))
            self.assertEqual(s['stage'],'blocked')
            with self.assertRaises(ValueError):h.handle(self.db,'a',dict(action='approve',revision=i+1))

    def test_callback_isolated(self):
        def ask(prompt):
            self.assertFalse(self.db.in_transaction)
            self.assertNotIn('INV-81',prompt)
            self.assertIn('short delivery',prompt)
            return dict(decision='Keep on hold.',reason='Items missing.',nextStep='Check the signed delivery note.')
        s=self.investigate(h.EXAMPLE.replace('damaged goods','a short delivery'),ask)
        self.assertEqual(s['ai']['mode'],'OpenAI')
        self.assertIn('signed delivery',s['draft'])

    def test_reject_numeric_suggestion(self):
        s=self.investigate(ask=lambda q:dict(decision='Send £500',reason='Review',nextStep='Check'))
        self.assertEqual(s['ai']['mode'],'Manual review')

    def test_guarded_response(self):
        s=self.investigate(ask=lambda q:dict(guard='guarded'))
        self.assertEqual(s['ai']['mode'],'Manual review')

    def test_parallel_change_during_call(self):
        def ask(prompt):
            h.handle(self.db,'a',dict(action='reset',revision=0))
            return dict(error='No service')
        with self.assertRaises(ValueError):self.investigate(ask=ask)
        self.assertEqual(h.handle(self.db,'a',{})['stage'],'inbox')
