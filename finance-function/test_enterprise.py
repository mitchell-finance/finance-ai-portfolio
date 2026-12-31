"""Enterprise rehearsal tests. Run from FinanceFunction with python -m unittest test_enterprise."""
from pathlib import Path
import sqlite3
import tempfile
import unittest
import engine
import enterprise


class EnterpriseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.path=Path(cls.temp.name)/'example.db'
        cls.db=cls.connection()
        cls.addClassCleanup(cls.db.close)
        enterprise.handle(cls.db,'initial',{})

    @classmethod
    def connection(cls):
        db=sqlite3.connect(cls.path)
        db.row_factory=sqlite3.Row
        return db

    def setUp(self):
        self.sid=self.id()
        self.rev=0

    def call(self,action=None,**params):
        if action:params.update(action=action,revision=self.rev)
        response=enterprise.handle(self.db,self.sid,params)
        self.rev=response['revision']
        return response

    def switch(self,role):
        return self.call('switch',role=role)

    def approve(self):
        self.call('prepare')
        self.switch('controller')
        for action in ('correct','verify','check'):
            self.call(action)
        self.switch('director')
        return self.call('approve')

    def test_group_scope_and_pagination(self):
        initial=self.call()
        m=initial['metrics']
        self.assertEqual(m['issued'],75560276)
        self.assertEqual(m['open'],4753368)
        self.assertEqual(m['issued'],m['open']+m['paid'])
        self.assertEqual(m['count'],25200)
        self.assertGreater(m['scanMs'],0)
        self.assertGreater(m['importMs'],0)
        self.assertEqual({r['count'] for r in initial['companies']},{4200})
        self.assertEqual(len(initial['companies']),6)
        self.assertEqual(len(initial['agents']),9)
        self.assertEqual(len(initial['integrations']),8)
        self.assertEqual(sum(r['response']['rows'] for r in initial['integrations'][:3]),25188)
        self.assertEqual(self.call(scope='Group history')['ledger']['total'],25188)
        self.assertEqual(self.call(scope='Monday')['ledger']['total'],12)
        self.assertEqual(self.call(company='North')['ledger']['total'],4200)
        last=self.call(page=2100)['ledger']['rows']
        self.assertEqual(len(last),12)
        self.assertFalse({x['id'] for x in last}&{x['id'] for x in initial['ledger']['rows']})

    def test_linked_live_receipt(self):
        self.assertEqual(self.call(scope='Monday')['ledger']['open'],965000)
        day=engine.snapshot(self.db,self.sid)
        for action in ['run','approve','late']:
            day=engine.act(self.db,self.sid,action,day['revision'])
        data=self.call(scope='Monday',ref='West/A11/1078')
        self.assertEqual(data['ledger']['open'],905000)
        self.assertEqual(data['metrics']['open'],4693368)
        self.assertEqual(data['detail']['receipt'],'B12')
        self.assertEqual(data['detail']['balance'],0)
        self.assertEqual(self.call(q='B12',scope='Monday')['ledger']['total'],1)
        self.assertEqual(enterprise.context(self.db,'other')['metrics']['open'],4753368)

    def test_compound_key_and_filters(self):
        self.assertEqual(self.call(q='1068')['ledger']['total'],2)
        data=self.call(q='a01/1068')['ledger']
        self.assertEqual(data['total'],2)
        self.assertEqual(data['issued'],330000)
        self.assertEqual(data['open'],120000)
        self.assertEqual(self.call(company='North',q='A01/1068')['ledger']['open'],0)
        self.assertEqual(self.call(status='Review',scope='Monday')['ledger']['total'],4)
        self.assertEqual(self.call(q='unknown')['ledger']['total'],0)
        for params in [dict(company='Missing'),dict(status='out'),dict(page=-1),dict(q=[]),
                       dict(ref='A01/1068'),dict(scope='another')]:
            with self.assertRaises(ValueError):self.call(**params)

    def test_preserve_original_and_verify_independently(self):
        data=self.call('prepare')
        self.assertEqual([x['passed'] for x in data['checks']],[True,True,False,False,False])
        original=data['documents'][0]
        with self.assertRaises(ValueError):self.call('correct')
        self.assertIn('Blocked self-approval',self.call('challenge')['audit'][-1]['event'])
        self.switch('controller')
        fixed=self.call('correct')
        self.assertEqual(fixed['documents'][0],original)
        self.assertFalse(fixed['checks'][-1]['passed'])
        with self.assertRaises(ValueError):self.call('check')
        self.assertTrue(all(x['passed'] for x in self.call('verify')['checks']))
        self.call('check')
        with self.assertRaises(ValueError):self.call('approve')
        self.switch('director')
        state=self.call('approve')
        self.assertEqual(state['stage'],'approved')
        with self.assertRaises(ValueError):self.call('approve')

    def test_journal_signoff_and_audit(self):
        data=self.approve()
        with self.assertRaises(ValueError):self.call('sign')
        with self.assertRaises(ValueError):self.call('resolve',id='IC-32')
        self.switch('controller')
        with self.assertRaises(ValueError):self.call('resolve',id='missing')
        for item in data['close']:
            self.assertEqual(sum(entry['debit']-entry['credit'] for entry in item['postings']),0)
            self.call('resolve',id=item['id'])
            with self.assertRaises(ValueError):self.call('resolve',id=item['id'])
        with self.assertRaises(ValueError):self.call('sign')
        self.switch('director')
        self.assertTrue(self.call('sign')['signed'])
        with self.assertRaises(ValueError):self.call('audit')
        self.switch('auditor')
        final=self.call('audit')
        self.assertTrue(final['audited'])
        self.assertNotIn('audit',[step['id'] for step in final['actions']])
        self.assertEqual(final['metrics']['exceptions'],0)
        self.assertTrue(all(r['resolved'] for r in final['close']))
        self.assertEqual(self.call('reset')['stage'],'inbox')

    def test_role_restrictions_and_stale_revision(self):
        self.switch('admin')
        self.assertIn('25,188',self.call('scan')['audit'][-1]['event'])
        with self.assertRaises(ValueError):self.call('prepare')
        self.switch('assistant')
        self.call('prepare')
        with self.assertRaises(ValueError):
            enterprise.handle(self.db,self.sid,dict(action='reset',revision=0))
        with self.assertRaises(ValueError):
            enterprise.handle(self.db,self.sid,dict(action='correct',revision=self.rev,role='controller'))
        db=self.connection()
        try:
            self.assertEqual(enterprise.handle(db,self.sid,{})['stage'],'blocked')
            self.assertEqual(enterprise.handle(db,'unrelated',{})['stage'],'inbox')
        finally:
            db.close()

    def test_extraction_and_mismatch(self):
        with self.assertRaises(ValueError):enterprise.extract('Invoice\nOrder: A\nOrder: B')
        _,records=enterprise.docs(3)
        records['PB-915-R']['Supplier']='ST-99'
        records['CB-22']['Contact']='New number'
        self.assertEqual([c['passed'] for c in enterprise.match(records,'PB-915-R')],
                         [False,True,True,True,False])

    def test_equal_value_import_error(self):
        self.switch('admin')
        db=self.db
        db.execute('SAVEPOINT edited')
        try:
            db.execute("UPDATE ent_history SET customer='Incorrect' WHERE source='Excel' AND invoice='20000'")
            with self.assertRaisesRegex(ValueError,'differs'):self.call('scan')
        finally:
            db.execute('ROLLBACK TO edited')
            db.execute('RELEASE edited')

    def test_ledger_changes_are_rejected(self):
        state=enterprise.fresh()
        state.update(prepared='assistant',checked='controller',approved='director')
        state['entries']={r['id']:r['postings'] for r in enterprise.close_items(state)}
        enterprise.validate_signoff(state)
        # An equal debit and credit does not prove the correct nominal was selected.
        state['entries']['IC-32'][0]['account']='Wrong account'
        with self.assertRaises(ValueError):enterprise.validate_signoff(state)

if __name__=='__main__':
    unittest.main()
