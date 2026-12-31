"""Run with python -m unittest test_engine. No network or paid services required."""
import json
import sqlite3
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

import crm
import engine


def connect(path=':memory:'):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db


class FinanceTests(unittest.TestCase):
    def setUp(self):
        self.db = connect()
        self.addCleanup(self.db.close)
        self.sid = 'demo'
        self.s = engine.snapshot(self.db,self.sid)

    def apply(self, steps):
        for step in steps.split():
            self.s = engine.act(self.db,self.sid,step,self.s['revision'])
            m = self.s['metrics']
            self.assertEqual(m['cash'] + m['review'] + m['held'], 1_200_000)
            self.assertEqual(sum(r['balance'] for r in self.s['records']),m['receivables'])
        return self.s['metrics']

    def persisted(self):
        return engine.snapshot(self.db,self.sid)

    def remote(self):
        cycle = self.db.execute('SELECT cycle FROM finance_session WHERE sid=?',(self.sid,)).fetchone()[0]
        return crm.read(self.sid,cycle)

    def test_input_keys_and_totals(self):
        self.assertEqual(len(self.s['agents']),9)
        rows = self.s['records']
        self.assertEqual(len({r['company'] for r in rows}),6)
        self.assertEqual(len(rows),12)
        self.assertEqual(sum(r['amount'] for r in rows),1_200_000)
        same_reference = {r['company']:r['balance'] for r in rows if r['invoice']=='1068'}
        self.assertEqual(same_reference,{'North':0,'Midlands':120_000})
        self.assertEqual({r['id'] for r in rows if r['status']=='Review'},
                         {'Midlands/A01/1068','South/A08/1075','Wales/A09/1076','West/A11/1078'})
        self.assertEqual(json.loads(json.dumps(self.s))['metrics'],self.s['metrics'])

    def test_part_payment_does_not_clear_invoice(self):
        part = next(r for r in self.s['records'] if r['bank']=='B11')
        self.assertEqual((part['amount'],part['balance'],part['status']), (85000,60000,'Held'))

    def test_bank_rejects_invalid_allocations(self):
        for extra in [('B10','West/A11/1078',1),('B13','West/A11/1078',60001),
                      ('B13','West/A11/1078',-1),('B13','West/A11/1078',True),
                      ('B13','West/A11/1078',1.2),('B13','West/A01/1068',1)]:
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                engine.reconcile(engine.BOOK,engine.BANK+(extra,))
        with self.assertRaises(ValueError):
            engine.reconcile(engine.BOOK+engine.BOOK[:1],engine.BANK)

    def test_ledger_controls_override_optimistic_predictions(self):
        with patch.object(engine,'predict',return_value='Documents'):
            rows = engine.reconcile(engine.BOOK,engine.BANK)
            for row in rows:
                if row['flag']!='Open' or not row['balance'] or not row['days']:
                    self.assertNotEqual(row['status'],'Review')

    def test_receipt_cancels_approval_and_changes_liquidity(self):
        before = self.apply('run approve')
        self.assertEqual((before['approved'],before['cash'],before['low']), (300000,235000,80000))
        after = self.apply('late')
        self.assertEqual((after['approved'],after['cash'],after['low']), (0,295000,140000))
        self.assertEqual(after['held'],665000)
        self.assertEqual(after['review'],240000)
        for action in ('report','send','lose','late'):
            with self.assertRaises(ValueError):
                self.apply(action)
        self.assertFalse(self.remote())
        self.assertEqual(self.persisted(),self.s)
        self.apply('approve send report')
        self.assertTrue(all(r['revision']==2 and not r['key'].startswith('West/') for r in self.remote()))
        self.assertIn('£92,000',self.s['report'][2]['text'])
        self.assertIn('Spending on materials was £22,000 over budget. Spending on labour was £18,000 over budget.', self.s['report'][3]['text'])

    def test_supplier_change_never_treated_as_authorised_cash(self):
        self.apply('run approve')
        before = self.s['forecast']
        self.apply('hold')
        ap = self.s['source']['payables']
        self.assertTrue(ap['matched'] and ap['blocked'] and ap['quarantined'])
        self.assertEqual(self.s['forecast'],before)
        self.assertEqual(self.s['metrics']['approved'],300000)
        with self.assertRaises(ValueError):
            self.apply('hold')
        self.apply('send report')
        self.assertIn('£32,000',self.s['report'][2]['text'])

    def test_distinct_reporting_populations(self):
        source = self.s['source']
        margin = source['commercial']
        self.assertEqual(sum(planned-actual for _,planned,actual in margin['lines']),-40000)
        self.assertEqual(margin['actual'],270000)
        self.assertEqual(self.s['metrics']['margin'],27)
        self.assertEqual(sum(a-b for _,a,b in source['intercompany']),18000)
        self.assertEqual(self.s['metrics']['receivables'],965000)

    def test_dropped_acknowledgement_and_repeat_run(self):
        m = self.apply('run approve late approve lose')
        self.assertEqual(m['tasks'],0)
        stored = self.remote()
        self.assertEqual(len(stored),3)
        self.assertEqual(sum(t['amount'] for t in stored),240000)
        self.assertFalse(self.persisted()['report'])
        with self.assertRaises(ValueError):
            self.apply('report')
        self.apply('recover replay replay report')
        self.assertEqual(self.remote(),stored)
        self.assertEqual(self.s['metrics']['tasks'],3)
        self.assertTrue(all(c['passed'] for c in self.s['checks']))
        self.assertTrue(self.s['report'])

    def test_normal_route_no_extra_receipt(self):
        m = self.apply('run approve send report')
        self.assertEqual((m['tasks'],m['approved']), (4,300000))
        self.assertEqual(self.s['phase'],'reported')
        self.assertEqual(self.s,self.persisted())

    def test_communication_error_after_commit_freezes_prior_batch(self):
        self.apply('run approve')
        write = crm.write
        def disconnect(*args,**kwargs):
            write(*args,**kwargs)
            raise ValueError('Connection interrupted')
        with patch.object(crm,'write',side_effect=disconnect),self.assertRaises(ValueError):
            self.apply('send')
        self.assertEqual(len(self.remote()),4)
        self.assertEqual(self.persisted(),self.s)
        with self.assertRaisesRegex(ValueError,'already has tasks'):
            self.apply('late')
        self.apply('send report')
        self.assertEqual(len(self.remote()),4)
        self.assertEqual(self.s['metrics']['approved'],300000)

    def test_mismatched_confirmation_blocks_release(self):
        self.apply('run approve')
        with patch.object(crm,'write',return_value=[]), self.assertRaises(ValueError):
            self.apply('send')
        self.assertEqual(self.s,self.persisted())
        self.assertEqual(self.s['metrics']['tasks'],0)

    def test_report_rereads_external_book_line_by_line(self):
        self.apply('run approve send')
        for fault in ['offset','key','duplicate','revision','missing']:
            changed = self.remote()
            if fault=='offset':
                changed[0]['amount'] += 1000
                changed[1]['amount'] -= 1000
            elif fault=='key':
                changed[0]['key'] = 'North/A01/1068'
            elif fault=='duplicate':
                changed[0] = changed[1]
            elif fault=='revision':
                changed[0]['revision'] += 1
            else:
                changed.pop()
            with self.subTest(fault=fault),patch.object(crm,'read',return_value=changed),self.assertRaises(ValueError):
                self.apply('report')
            self.assertEqual(self.persisted(),self.s)

    def test_old_approval_cannot_be_reused(self):
        self.apply('run approve')
        with self.db:
            self.db.execute("UPDATE finance_session SET approval='{}'")
        with self.assertRaises(ValueError):
            self.apply('send')
        self.assertFalse(self.remote())

    def test_stale_revision_and_unavailable_actions_do_not_change_state(self):
        self.apply('run')
        for rev,action in [(0,'approve'),(True,'approve'),(1.0,'approve'),(1,'report'),(1,'other')]:
            with self.assertRaises(ValueError):
                engine.act(self.db,self.sid,action,rev)
            self.assertEqual(self.persisted(),self.s)

    def test_sessions_and_reset_are_isolated(self):
        other = engine.snapshot(self.db,'other')
        self.apply('run approve send')
        self.assertEqual(engine.snapshot(self.db,'other'),other)
        rev = self.s['revision']
        self.apply('reset')
        self.assertEqual(self.s['revision'],rev+1)
        self.assertEqual(self.s['phase'],'morning')
        self.assertEqual(len(self.s['audit']),1)
        self.assertFalse(self.remote())
        self.apply('run approve late approve send')
        self.assertEqual(len(self.remote()),3)

    def test_session_expiry_clears_local_records(self):
        self.apply('run approve send')
        other = engine.snapshot(self.db,'other')
        with self.db:
            self.db.execute('UPDATE finance_session SET touched=1 WHERE sid=?',(self.sid,))
        self.assertEqual(engine.purge(self.db,2),1)
        self.assertEqual(other,engine.snapshot(self.db,'other'))
        self.assertEqual(self.persisted()['phase'],'morning')
        self.assertFalse(self.persisted()['confirmed'])

    def test_two_tabs_cannot_approve_the_same_version(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/'book.db'
            db = connect(path)
            engine.act(db,self.sid,'run',0)
            db.close()
            sync = threading.Barrier(2)
            def approve():
                conn = connect(path)
                try:
                    sync.wait(timeout=3)
                    return engine.act(conn,self.sid,'approve',1)['phase']
                except ValueError:
                    return 'stale'
                finally:
                    conn.close()
            with ThreadPoolExecutor(2) as pool:
                self.assertCountEqual([f.result() for f in [pool.submit(approve),pool.submit(approve)]],
                                      ['approved','stale'])
            db = connect(path)
            try:
                self.assertEqual(engine.snapshot(db,self.sid)['revision'],2)
            finally:
                db.close()


if __name__=='__main__':
    unittest.main()
