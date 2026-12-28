"""Build review ZIPs from tracked public files only. Run after staging changes."""
import hashlib
from pathlib import Path
from subprocess import check_output
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

root=Path(__file__).resolve().parents[1]

def files(base):
    for name in check_output(["git","ls-files","-z"],cwd=base).decode().split("\0"):
        path=Path(name)
        if not name or path.suffix=='.zip' or name.startswith(('.github/','.git','_layouts/','assets/previews/')):
            continue
        if path.suffix in {'.cmd','.mjs','.js','.py','.md','.json','.csv','.sql','.txt','.html','.css','.svg','.pdf','.png','.ttf','.jpg','.webp','.toml'} or name=='LICENSE':
            yield name

def pack(base,dest,entries,instructions):
    dest.parent.mkdir(exist_ok=True)
    data={name:(base/name).read_bytes() for name in entries}
    data["START-HERE.txt"]=("Mitchell Finance | Independent exercises with fictional records\n\n"+instructions+
      "\nUse Python 3.11+ and Node 22+. Run commands from this extracted folder.\n"
      "Only run code after your own review. AI reviewers can inspect source and tests as text.\n"
      "The ZIP contains the exercise, not a live deployment. Wider portfolio links and downloads require the public site.\n").encode()
    data["SHA256.txt"]="".join(hashlib.sha256(blob).hexdigest()+"  "+key+"\n" for key,blob in sorted(data.items())).encode()
    with ZipFile(dest,"w") as z:
        for name,blob in sorted(data.items()):
            z.writestr(ZipInfo(name,(2026,12,22,0,0,0)),blob,compress_type=ZIP_DEFLATED)
        assert z.testzip() is None

def build():
    entries=list(files(root))
    shared=[e for e in entries if (e.startswith("assets/") and e!="assets/signal.webp") or e in ("review.js","LICENSE")]
    serve="python -m http.server 8000 --bind 127.0.0.1\nThen open http://127.0.0.1:8000/"
    for page in (root/"demos").glob("*/index.html"):
        slug=page.parent.name
        folder="demos/"+slug+"/"
        own=[e for e in entries if e.startswith(folder)]
        if slug=='api-lab':own+=['demos/import-recovery/recover.py']
        cmd=f"cd {folder}\npython -m unittest discover\ncd ../..\n"
        if any(e.endswith(".test.mjs") for e in own):cmd+="node --test "+" ".join(f for f in own if f.endswith(".test.mjs"))+"\n"
        if slug in ("invoice-desk","payment-run","margin-review"):
            own+=[e for e in entries if e.startswith("company/")]
            if slug!="invoice-desk":
                own+=[e for e in entries if e.startswith("demos/invoice-desk/") and not e.endswith((".test.mjs",".py"))]
        if slug=="api-lab":cmd="For the persistent API run python demos/api-lab/local.py and open http://127.0.0.1:8788/ . See demos/api-lab/README.md.\nTests and browser sample\n"+cmd
        pack(root,root/"packs"/(slug+".zip"),shared+own,cmd+serve+folder)
    pack(root,root/"packs"/"finance.zip",entries+[p.relative_to(root).as_posix() for p in (root/"assets/previews").glob("*.jpg")],"python run_tests.py\nnode --test\n"+serve)
    school=root.parent/'public-school-dec21'
    if school.exists():pack(school,school/'school-evidence.zip',files(school),"node --test test.mjs\n"+serve)
if __name__=='__main__':build()
