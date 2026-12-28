"""Compare local evidence ZIPs with a fresh, temporary build of staged source files."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from zipfile import ZipFile

if __package__:
    from .packs import ROOT, build
else:
    from packs import ROOT, build


def require_same_names(expected, actual, label):
    missing = sorted(set(expected) - set(actual))
    extra = sorted(set(actual) - set(expected))
    if missing or extra:
        raise ValueError(f"{label}: missing {missing}, extra {extra}")


def manifest(path):
    """Check every payload, including START-HERE.txt, exactly once before extraction."""
    with ZipFile(path) as archive:
        names = archive.namelist()
        if len(set(name.casefold() for name in names)) != len(names):
            raise ValueError(f"{path.name}: duplicate archive member")
        for name in names:
            posix = PurePosixPath(name)
            if (not name or "\\" in name or ":" in name or ".." in posix.parts or
                    posix.is_absolute() or posix.as_posix() != name or name == "."):
                raise ValueError(f"{path.name}: invalid path {name}")
        if "SHA256.txt" not in names or "START-HERE.txt" not in names:
            raise ValueError(f"{path.name}: missing manifest or instructions")
        claimed = {}
        for line in archive.read("SHA256.txt").decode("utf-8").splitlines():
            digest, sep, name = line.partition("  ")
            if not sep or not name or name in claimed:
                raise ValueError(f"{path.name}: invalid or duplicate manifest line")
            claimed[name] = digest
        require_same_names(set(names) - {"SHA256.txt"}, claimed, path.name + " manifest")
        for name, digest in claimed.items():
            if sha256(archive.read(name)).hexdigest() != digest:
                raise ValueError(f"{path.name}: digest mismatch for {name}")
        return claimed


def compare(expected, actual):
    wanted, found = manifest(expected), manifest(actual)
    require_same_names(wanted, found, actual.name)
    stale = sorted(name for name in wanted if wanted[name] != found[name])
    if stale:
        raise ValueError(f"{actual.name}: stale bytes in {stale}")


def compare_all(school=None):
    actual = {p.name: p for p in (ROOT / "packs").glob("*.zip")}
    if school is not None:
        school_file = school / "school-evidence.zip"
        if not school_file.is_file() or school_file.name in actual:
            raise ValueError("Expected exactly one school-evidence.zip in the School Finance Lab checkout")
        actual[school_file.name] = school_file
    with TemporaryDirectory() as folder:
        target = Path(folder)
        build(school, output=target)
        expected = {p.name: p for p in target.glob("*.zip")}
        require_same_names(expected, actual, "Evidence archives")
        for name, path in sorted(actual.items()):
            compare(expected[name], path)
    return sorted(actual.values())


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("school", nargs="?", type=Path, help="Optional staged School Finance Lab checkout")
    checked = compare_all(parser.parse_args().school)
    print(f"{len(checked)} archives match the staged source, with complete manifests.")
