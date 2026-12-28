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

    def test_two_http_requests_then_restart_and_late_update(self):
        from concurrent.futures import ThreadPoolExecutor
        from contextlib import contextmanager
        from urllib.error import HTTPError

        @contextmanager
        def listening(folder):
            with serve(folder,0) as server:
                thread=threading.Thread(target=server.serve_forever,daemon=True)
                thread.start()
                try:
                    yield f'http://127.0.0.1:{server.server_port}/invoices'
                finally:
                    server.shutdown()
                    thread.join()

        def put(url,row):
            req=Request(url+'/S102',method='PUT',data=json.dumps(row).encode(),
                        headers={'Content-Type':'application/json'})
            try:
                with urlopen(req,timeout=5) as result:
                    return result.status
            except HTTPError as exc:
                with exc:
                    return exc.code

        with TemporaryDirectory() as folder:
            row=SOURCE[1]
            with listening(folder) as url:
                start=threading.Barrier(2,timeout=5)
                def simultaneous():
                    start.wait()
                    return put(url,row)
                with ThreadPoolExecutor(max_workers=2) as pool:
                    calls=[pool.submit(simultaneous) for _ in range(2)]
                    self.assertEqual(sorted(call.result() for call in calls),[200,201])
            with listening(folder) as url:
                self.assertEqual(put(url,{**row,'version':1,'pence':80000}),409)
                self.assertEqual(put(url,{**row,'customer':'East'}),409)
                self.assertEqual(put(url,row),200)
                with urlopen(url,timeout=5) as result:
                    self.assertEqual(json.load(result),[row])
