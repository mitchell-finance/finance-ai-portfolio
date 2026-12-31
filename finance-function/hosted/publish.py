"""Build the public browser edition into a supplied folder."""
from pathlib import Path
import re,sys,shutil
base=Path(__file__).resolve().parent
src=base.parent
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
for name in ('client.js','board.js','group.js','desk.js','desk-data.json'):
    shutil.copyfile(base/name,out/name)
for name in ('PublicSans.ttf','OFL.txt','promises.csv'):
    shutil.copyfile(src/name,out/name)
for file in src.iterdir():
    if file.suffix not in ['.js','.css','.html']:continue
    text=file.read_text(encoding='utf8')
    text=re.sub(r'''(["'])/([-\w]+\.(?:js|html|css|ttf|csv))''',r'\1/finance-operations/\2',text)
    text=text.replace('href="/"','href="/finance-operations/"').replace("fetch(","window.financeFetch(")
    for a,b in [('The local server runs the model.', 'Your browser runs the model.'),('The server checks','Your browser checks'),('server rejects','browser rejects'),('SQLite','browser storage'),('Python API','Browser checks'),('Local CRM','Simulated CRM'),('HTTP + browser storage','Tab storage'),('this preview session','this tab'),('The finance application and a local CRM exchange records over HTTP and store them separately in browser storage.', 'This edition simulates task delivery in your browser. Download the Python version to inspect a working HTTP service and two databases.'),('The server supplies the numerical evidence.', 'Your browser calculates the figures separately.'),('The CRM writes the batch and disconnects.', 'The simulation saves the batch and suppresses confirmation.'),('Each request uses API credit.', 'This demo covers the API cost.'),('Optional paid API call.', 'Optional. No charge to you.'),('One API call per batch.', 'One request per batch, covered by the website.'),('The lab saves timing, usage and test labels locally.', 'This tab stores timings, usage and labels.'),('OpenAI to select relevant sources','OpenAI to identify relevant sources'),('Records saved on this computer','Records saved in this tab'),('All systems and approvals are local.', 'Vendor connections and sign-offs are simulated.'),('The server','The simulation'),('the server','the simulation')]:
        text=text.replace(a,b)
    if file.suffix=='.html':
        text=text.replace('</head>','<link rel="stylesheet" href="/finance-operations/public.css"><script src="/finance-operations/client.js"></script></head>')
        text=text.replace('<title>','<meta name="description" content="Try Stephen Mitchell’s finance simulation. Review cash, invoices, approvals and AI decisions across six fictional companies."><title>')
        text=text.replace('/finance-operations/client.js"', '/finance-operations/client.js?v=3"').replace('/finance-operations/app.js"', '/finance-operations/app.js?v=2"')
        for asset in ('lab.js','lab.css'):
            text=text.replace('/finance-operations/'+asset+'"','/finance-operations/'+asset+'?v=4"')
        text=text.replace('client.js?v=3','client.js?v=4')
    if file.name=='assistant.js':text=text.replace('maxlength="420"','maxlength="420"').replace('Your question and relevant fictional records','Your question and a summary of fictional records')
    target='desk.html' if file.name=='index.html' else 'index.html' if file.name=='home.html' else file.name
    (out/target).write_text(text,encoding='utf8')
shutil.copyfile(base/'public.css',out/'public.css')
