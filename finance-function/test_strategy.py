"""Decision support tests, using an isolated simulation ledger."""
import sqlite3
import unittest
import strategy, engine

class Strategy(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.row_factory=sqlite3.Row
        self.db.execute('PRAGMA foreign_keys=ON')
        self.addCleanup(self.db.close)
        self.snapshot=engine.snapshot(self.db,'A')

    def read(self):
        return strategy.handle(self.db,'A',{},self.snapshot)

    def apply(self,**changes):
        return strategy.handle(self.db,'A',dict(action='apply',revision=self.snapshot['revision'],
                               version=self.read()['version'],changes=changes),self.snapshot)

    def test_bank_and_profit(self):
        r=self.read()
        self.assertEqual([d['value'] for d in r['cash']['rows'][:5]],[420000,275000,180000,80000,215000])
        self.assertEqual(r['cash']['cover'],20000)
        b=r['board']
        self.assertEqual(b['pnl'][-1][2],175000)
        self.assertEqual(b['total'],2460000)
        self.assertEqual(b['overdue'],870000)
        self.assertEqual(b['wc'],1075000)
        self.assertEqual(sum(i['value'] for i in b['aged']),965000)
        self.assertFalse(b['ready'])

    def test_crisis_early_payment_once(self):
        base=self.read()['cash']
        after=self.apply(early=1)['cash']
        self.assertEqual(after['end'],base['end'])
        self.assertEqual(after['low'],-40000)
        self.assertEqual(after['short'],60000)
        r=self.apply(late=1,cut=80000,lost=1,tax=30000,wage=10)
        self.assertEqual(r['cash']['end'],base['end']-135000-80000-30000-14500)
        self.assertEqual(r['cash']['cover'],r['cash']['short'])
        self.assertEqual(self.read()['inputs']['early'],1)
        self.assertEqual(r['board'],self.read()['board'])
        self.assertEqual(self.snapshot['metrics']['forecast'],215000)

    def test_changes_linked_to_ledger(self):
        self.apply(late=1)
        for action in ['run','approve','late','approve','lose','recover','report']:
            self.snapshot=engine.act(self.db,'A',action,self.snapshot['revision'])
        r=self.read()
        self.assertTrue(r['board']['ready'])
        self.assertEqual(r['cash']['rows'][3]['value'],140000)
        self.assertEqual(r['board']['assets'][1][2],905000)
        self.assertEqual(r['board']['wc'],1075000)
        self.assertEqual(r['inputs']['late'],1)
        self.assertEqual(strategy.context(self.db,'A',self.snapshot)['dailyGBP']['2 Jul'],140000)
        self.snapshot=engine.act(self.db,'A','reset',self.snapshot['revision'])
        self.assertEqual(self.read()['inputs']['late'],0)

    def test_ledger_and_scenario_conflicts(self):
        self.apply(late=1)
        with self.assertRaises(ValueError):
            strategy.handle(self.db,'A',dict(action='reset',version=0,revision=0),self.snapshot)
        engine.act(self.db,'A','run',0)
        with self.assertRaises(ValueError):
            self.apply(late=0)
        blank=engine.snapshot(self.db,'B')
        self.assertEqual(strategy.handle(self.db,'B',{},blank)['inputs']['late'],0)
        self.assertEqual(self.read()['version'],1)

    def test_strict_inputs(self):
        for bad in [dict(early='1'),dict(wage=True),dict(wage=41),dict(never=1),dict(errors=-1)]:
            with self.assertRaises(ValueError):
                self.apply(**bad)
        self.assertEqual(self.read()['version'],0)

    def test_return_only_avoidable_cash(self):
        d=self.read()['returnCase']
        self.assertEqual(d['gross'],1200)
        self.assertEqual(d['net'],860)
        self.assertEqual(d['year'],-2180)
        self.assertEqual(d['months'],15)
        v=self.apply(overtime=0)['returnCase']
        self.assertGreater(v['capacity'],0)
        self.assertEqual(v['net'],-340)
        self.assertIsNone(v['months'])
        v=self.apply(vol=100000,staff=1,setup=0)['returnCase']
        self.assertIsNotNone(v['warning'])
        self.assertIsNone(v['roi'])
        v=self.apply(vol=20,review=20,overtime=0)['returnCase']
        self.assertLess(v['hours'],0)
        self.assertEqual(v['gross'],0)

if __name__=='__main__':
    unittest.main()
