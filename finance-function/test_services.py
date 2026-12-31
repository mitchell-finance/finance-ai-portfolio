import json
import tempfile
import threading
import unittest
from urllib import request,error
from http.cookiejar import CookieJar
from pathlib import Path
import server, classifier, treasury
from verify import verify

class Services(unittest.TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.client=request.build_opener(request.HTTPCookieProcessor(CookieJar()),request.ProxyHandler({}))
        self.start()
    def start(self):
        self.app,self.crm=server.start(Path(self.folder.name),0)
        threading.Thread(target=self.app.serve_forever,daemon=True).start()
        self.base='http://127.0.0.1:'+str(self.app.server_port)
    def stop(self):
        self.app.shutdown()
        self.app.server_close()
        server.crm.stop(self.crm)
    def tearDown(self):
        self.stop()
    def api(self,path='state',**args):
        req=request.Request(self.base+'/api/'+path,json.dumps(args).encode() if args else None,
                            headers={'Content-Type':'application/json'})
        with self.client.open(req,timeout=8) as r:return json.load(r)
    def run_actions(self,actions):
        snapshot=self.api()
        for action in actions.split():
            snapshot=self.api('action',action=action,revision=snapshot['revision'])
        return snapshot
    def test_disconnect_and_restart(self):
        data=self.run_actions('run approve late approve lose')
        self.assertFalse(data['integration']['confirmed'])
        self.assertEqual(len(data['integration']['tasks']),3)
        self.stop()
        self.start()
        self.assertEqual(self.api()['phase'],'lost')
        self.run_actions('recover replay report')
        exported=self.api('export')
        self.assertIn('240,000',verify(exported))
        tasks=exported['integration']['tasks']
        tasks[0]['amount']+=1
        tasks[1]['amount']-=1
        with self.assertRaisesRegex(ValueError,'CRM task'):verify(exported)
    def test_untouched_route_and_reset(self):
        self.assertIn('300,000',verify(self.run_actions('run hold approve send report')))
        self.assertFalse(self.run_actions('reset')['integration']['tasks'])
    def test_outdated_and_binding(self):
        self.run_actions('run')
        with self.assertRaises(error.HTTPError) as err:self.api('action',action='approve',revision=0)
        self.assertEqual(err.exception.code,409)
        self.assertEqual(self.api()['phase'],'review')
        self.assertEqual(self.api('classify',text='Do not send another statement')['decision'],'Hold')
        with self.assertRaises(error.HTTPError):self.api('classify',text='  ')

class Models(unittest.TestCase):
    def test_counterexamples(self):
        for t in ['We’ve sent the money, please send a statement',
                  'Please send a copy of the invoice, the goods haven’t arrived',
                  'Please send a statement. We returned the goods',
                  'Please send a statement. The invoice is a duplicate',
                  'Please send this statement to my personal mailbox']:
            self.assertEqual(classifier.classify(t)['decision'],'Hold',t)
    def test_evaluation(self):
        e=classifier.evaluation()
        self.assertFalse({t for items in e['training'].values() for t in items}&{r['text'] for r in e['results']})
        self.assertEqual(e['summary']['total'],30)
        self.assertEqual(e['summary']['missed'],0)
        self.assertGreater(e['summary']['unnecessaryHolds'],0)
    def test_forecast(self):
        results=treasury.backtest()
        self.assertEqual(len(results['test']),60)
        self.assertAlmostEqual(results['model'],sum((p['observed']-p['estimate'])**2 for p in results['test'])/60)
        self.assertLess(results['model'],results['baseline'])
        for k in range(6):
            p,rows=treasury.forecast_at(dict(kept=k,overdue=12,size=135000),treasury.history()[:180])
            self.assertEqual(len(rows),15)
            self.assertFalse({r['ref'] for r in rows}&{r['ref'] for r in results['test']})
            self.assertAlmostEqual(p,sum(r['ontime'] for r in rows)/15)
