"""Build public evidence from staged files, including staged edits, never untracked files."""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path, PurePosixPath
from subprocess import check_output
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
TEXT = {".cmd", ".mjs", ".js", ".py", ".md", ".json", ".csv", ".sql",
        ".txt", ".html", ".css", ".svg", ".toml"}
BINARY = {".pdf", ".png", ".ttf", ".jpg", ".webp"}
SERVE = "python -m http.server 8000 --bind 127.0.0.1\nThen open http://127.0.0.1:8000/"


def indexed_files(base):
    """Read each Git blob by its index ID. Do not run checkout filters or mix in unstaged edits."""
    entries = []
    listing = check_output(["git", "ls-files", "--stage", "-z"], cwd=base)
    for record in listing.split(b"\0"):
        if not record:
            continue
        info, filename = record.split(b"\t", 1)
        mode, oid, stage = info.split()
        if stage != b"0":
            raise ValueError("Resolve index conflicts before packaging")
        name = filename.decode("utf-8")
        if name.startswith((".github/", ".git", "_layouts/")):
            continue
        if PurePosixPath(name).suffix not in TEXT | BINARY and name != "LICENSE":
            continue
        if mode not in (b"100644", b"100755"):
            raise ValueError(f"Expected a regular file: {name}")
        entries.append((name, oid))
    query = b"".join(oid + b"\n" for _, oid in entries)
    stream = BytesIO(check_output(["git", "cat-file", "--batch"], cwd=base, input=query))
    files = {}
    for name, oid in entries:
        actual, kind, size = stream.readline().split()
        data = stream.read(int(size))
        if actual != oid or kind != b"blob" or stream.read(1) != b"\n":
            raise ValueError(f"Cannot read indexed file: {name}")
        if name == "LICENSE" or PurePosixPath(name).suffix in TEXT:
            data = data.replace(b"\r\n", b"\n")
        files[name] = data
    if "index.html" not in files:
        raise ValueError(f"Missing indexed homepage at {base}")
    return files


def pack(files, dest, entries, commands):
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = {name: files[name] for name in entries}
    data["START-HERE.txt"] = (
        "Mitchell Finance | Independent exercises with fictional records\n\n" + commands +
        "\nUse Python 3.11+ and Node 22+. Run commands from this extracted folder.\n"
        "Only run code after your own review. AI reviewers can inspect source and tests as text.\n"
        "The ZIP contains the exercise, not a live deployment. Wider portfolio links and downloads require the public site.\n"
    ).encode()
    data["SHA256.txt"] = "".join(
        sha256(blob).hexdigest() + "  " + key + "\n" for key, blob in sorted(data.items())
    ).encode()
    with ZipFile(dest, "w") as archive:
        for name, blob in sorted(data.items()):
            archive.writestr(ZipInfo(name, (2026, 12, 22, 0, 0, 0)), blob, compress_type=ZIP_DEFLATED)


def build(school=None, output=None):
    """Use a separate output folder for verification so existing ZIPs are never overwritten."""
    files = indexed_files(ROOT)
    target = ROOT / "packs" if output is None else output
    shared = [e for e in files if e in ("review.js", "LICENSE") or (
        e.startswith("assets/") and not e.startswith("assets/previews/") and e != "assets/signal.webp"
    )]
    pages = [p for p in files if PurePosixPath(p).match("demos/*/index.html") and p.count("/") == 2]
    if not pages:
        raise ValueError("No indexed exercises found")
    for page in pages:
        slug = page.split("/")[1]
        folder = "demos/" + slug + "/"
        own = [e for e in files if e.startswith(folder)]
        if slug == "api-lab":
            own.append("demos/import-recovery/recover.py")
        cmd = f"cd {folder}\npython -m unittest discover\ncd ../..\n"
        tests = [e for e in own if e.endswith(".test.mjs")]
        if tests:
            cmd += "node --test " + " ".join(tests) + "\n"
        if slug in ("invoice-desk", "payment-run", "margin-review"):
            own.extend(e for e in files if e.startswith("company/"))
            if slug != "invoice-desk":
                own.extend(e for e in files if e.startswith("demos/invoice-desk/")
                           and not e.endswith((".test.mjs", ".py")))
        if slug == "api-lab":
            cmd = ("For the persistent API run python demos/api-lab/local.py and open "
                   "http://127.0.0.1:8788/ . See demos/api-lab/README.md.\nTests and browser sample\n" + cmd)
        pack(files, target / (slug + ".zip"), shared + own, cmd + SERVE + folder)
    operations = [e for e in files if e.startswith("operations/")]
    if "operations/index.html" not in operations or not any(e.endswith(".test.mjs") for e in operations):
        raise ValueError("Missing AI operations page or tests")
    pack(files, target / "operations.zip", shared + ["assets/signal.webp"] + operations,
         "node --test\n" + SERVE + "operations/")
    pack(files, target / "finance.zip", files, "python run_tests.py\nnode --test\n" + SERVE)
    if school is not None:
        source = indexed_files(school)
        dest = (school if output is None else output) / "school-evidence.zip"
        pack(source, dest, source, "node --test test.mjs\n" + SERVE)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("school", nargs="?", type=Path, help="Optional staged School Finance Lab checkout")
    build(parser.parse_args().school)
