import json
import unittest
import threading
from tempfile import TemporaryDirectory
from urllib.request import Request,urlopen
from local import serve,Store,SOURCE

class LocalTest(unittest.TestCase):
    def test_http_persistence_and_repair(self):
        with TemporaryDirectory() as folder:
            with serve(folder,0) as server:
                thread=threading.Thread(target=server.serve_forever,daemon=True)
                thread.start()
                try:
                    for mode,want in [('mapping',['S102']),('repair',[]),('repair',[]),('old',[])]:
                        req=Request(f'http://127.0.0.1:{server.server_port}/send/'+mode,method='POST',headers={'X-Sample':'1'})
                        with urlopen(req,timeout=10) as r:
                            self.assertEqual(json.load(r)['unmatched'],want)
                finally:
                    server.shutdown()
                    thread.join()
            state=Store(folder).state()
            self.assertEqual(state['accounts'][1]['version'],3)
            self.assertEqual(sum(x['pence'] for x in state['accounts']),362500)
            self.assertIn('409',' '.join(state['events']))

    def test_duplicate_conflict_invalid_amount(self):
        with TemporaryDirectory() as folder:
            store=Store(folder)
            r=SOURCE[0]
            self.assertEqual(store.put(r)[0],201)
            self.assertEqual(store.put(r)[0],200)
            self.assertEqual(store.put({**r,'customer':'South'})[0],409)
            self.assertEqual(store.put({**r,'pence':True})[0],422)
            self.assertEqual(store.state()['accounts'],[r])
