"""Run signed-out checks against both local copies on temporary ports."""
import os,subprocess,sys,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from contextlib import ExitStack
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with ExitStack() as stack:
    for name,folder in [('FINANCE_DEMO_URL',root),('SCHOOL_DEMO_URL',Path(sys.argv[1]))]:
        handler=partial(Quiet,directory=str(folder))
        server=stack.enter_context(ThreadingHTTPServer(('127.0.0.1',0),handler))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        stack.callback(server.shutdown)
        os.environ[name]=f'http://127.0.0.1:{server.server_port}'
    base=os.environ['FINANCE_DEMO_URL']
    runs = [
        ['checks/front_door.py'],
        ['operations/browser_check.py'],
        ['checks/journey.py'],
        ['checks/catalogue.py'],
        ['checks/browser_workflows.py'],
        *[[f'demos/{slug}/browser_check.py',base+'/demos/'+slug+'/']
          for slug in ['receipt-review','margin-review']],
    ]
    for cmd in runs:
        if len(sys.argv)>2 and not any(part in cmd[0] for part in sys.argv[2:]):continue
        subprocess.run([sys.executable,*cmd],cwd=root,check=True)
