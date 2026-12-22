"""Verify locally generated archives, run their suites and test fresh API stores."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from hashlib import sha256
from subprocess import run
import sys

def check(file):
    with TemporaryDirectory() as folder:
        base=Path(folder)
        with ZipFile(file) as z:
            assert z.testzip() is None
            z.extractall(base)
        for line in (base/'SHA256.txt').read_text().splitlines():
            digest,name=line.split('  ',1)
            assert sha256((base/name).read_bytes()).hexdigest()==digest
        commands=[]
        if file.stem=='finance':
            commands=[([sys.executable,'run_tests.py'],base),(['node','--test'],base)]
        elif file.stem=='school-evidence':
            commands=[(['node','--test','test.mjs'],base)]
        else:
            case=base/'demos'/file.stem
            assert (case/'index.html').exists()
            commands=[([sys.executable,'-m','unittest','discover'],case)]
            tests=list(case.glob('*.test.mjs'))
            if tests:commands.append((['node','--test',*map(str,tests)],base))
        for cmd,cwd in commands:
            result=run(cmd,cwd=cwd,capture_output=True)
            if result.returncode:
                raise RuntimeError((file.name,result.stdout[-1200:],result.stderr[-1200:]))
        print(file.name,'OK',flush=True)

for file in sorted(Path('packs').glob('*.zip')):check(file)
if len(sys.argv)>1:check(Path(sys.argv[1]))
