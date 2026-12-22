"""Reproduce the static site's source records and SQL snapshots from fictional inputs."""
import csv
import json
import runpy
from pathlib import Path
from contextlib import closing

root=Path(__file__).resolve().parents[1]/"demos"
def save(slug,data):
    (root/slug/"browser.json").write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf8")

def csvrows(name):
    with (root/"payment-run"/name).open(encoding="utf8") as stream:
        return list(csv.DictReader(stream))

save("payment-run",[csvrows(n) for n in ["approved.csv","bank-export.csv"]])
clean=runpy.run_path(str(root/"data-cleaning"/"clean.py"))
save("data-cleaning",[clean["MASTER"],clean["SOURCE"]])
leads=runpy.run_path(str(root/"lead-handoff"/"run.py"))
snapshots={}
for a in (0,1):
    for b in (0,1):
        with closing(leads["load"]()) as db:
            if a:
                db.executemany("INSERT INTO activity VALUES ('L11', ?, 'SDR-East',?)",
                               [(k,"2026-11-18 14:00:00") for k in ("assigned","outreach")])
            if b:
                db.execute("INSERT INTO activity VALUES ('L12','outreach','SDR-East','2026-11-18 14:30:00')")
            snapshots[f"{a}{b}"]=[dict(r) for r in leads["review"](db)]
save("lead-handoff",snapshots)
