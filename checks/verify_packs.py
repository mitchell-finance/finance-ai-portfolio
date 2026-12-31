"""Check freshness and integrity before running the local evidence suites."""
from argparse import ArgumentParser
from pathlib import Path
from subprocess import run
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

if __package__:
    from .compare_packs import compare_all, manifest
else:
    from compare_packs import compare_all, manifest


def check(file):
    manifest(file)
    with TemporaryDirectory() as folder:
        base = Path(folder)
        with ZipFile(file) as archive:
            archive.extractall(base)
        if file.stem == "finance":
            commands = [([sys.executable, "run_tests.py"], base), (["node", "--test"], base)]
        elif file.stem == "operations":
            if not (base / "operations" / "index.html").is_file():
                raise ValueError("Missing AI operations page")
            commands = [(["node", "--test"], base)]
        elif file.stem == "school-evidence":
            commands = [(["node", "--test", "test.mjs"], base)]
        else:
            case = base / "demos" / file.stem
            if not (case / "index.html").exists():
                raise ValueError(f"{file.name}: exercise page missing")
            commands = [([sys.executable, "-m", "unittest", "discover"], case)]
            tests = sorted(case.glob("*.test.mjs"))
            if tests:
                commands.append((["node", "--test", *map(str, tests)], base))
        for cmd, cwd in commands:
            result = run(cmd, cwd=cwd, capture_output=True)
            if result.returncode:
                raise RuntimeError((file.name, result.stdout[-1200:], result.stderr[-1200:]))
        print(file.name, "OK", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("school", nargs="?", type=Path, help="School checkout or its school-evidence.zip file")
    school = parser.parse_args().school
    if school and school.name == "school-evidence.zip":
        school = school.parent
    for path in compare_all(school):
        check(path)
