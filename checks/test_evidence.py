"""Negative tests use temporary repositories and archives only."""
from pathlib import Path
from subprocess import check_call
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

if __package__:
    from .compare_packs import compare, manifest, require_same_names
    from .packs import pack, indexed_files
else:
    from compare_packs import compare, manifest, require_same_names
    from packs import pack, indexed_files


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.base = Path(folder.name)
        self.expected = self.base / "expected.zip"
        self.actual = self.base / "actual.zip"
        self.data = {"index.html": b"Hello\n", "assets/logo.png": b"\0\r\n"}
        pack(self.data, self.expected, self.data, "Inspect")

    def check_change(self, data, message):
        # Even a self-consistent archive can differ from the staged source.
        pack(data, self.actual, data, "Inspect")
        with self.assertRaisesRegex(ValueError, message):
            compare(self.expected, self.actual)

    def test_missing(self):
        self.check_change({"index.html": b"Hello\n"}, "missing.*logo.png")

    def test_stale(self):
        self.check_change({**self.data, "index.html": b"Old\n"}, "stale.*index.html")

    def test_extra(self):
        self.check_change({**self.data, "other.txt": b"noise"}, "extra.*other.txt")

    def test_uncovered_file(self):
        with ZipFile(self.expected, "a") as archive:
            archive.writestr("extra.txt", b"undeclared")
        with self.assertRaisesRegex(ValueError, "manifest.*extra.txt"):
            manifest(self.expected)

    def test_manifest_must_be_complete_and_unique(self):
        with ZipFile(self.expected) as archive:
            hashes = archive.read("SHA256.txt")
            for replacement, reason in [
                (hashes + hashes, "duplicate manifest"),
                (hashes.replace(b"index.html", b"gone.txt"), "missing"),
                (b"bad" + hashes, "digest mismatch"),
            ]:
                with self.subTest(reason=reason):
                    with ZipFile(self.actual, "w") as altered:
                        for name in archive.namelist():
                            altered.writestr(name, replacement if name == "SHA256.txt" else archive.read(name))
                    with self.assertRaisesRegex(ValueError, reason):
                        manifest(self.actual)

    def test_archive_set(self):
        with self.assertRaisesRegex(ValueError, "missing.*case.zip.*extra.*old.zip"):
            require_same_names(["case.zip"], ["old.zip"], "release")

    def test_staged_source_only_and_text_line_endings(self):
        check_call(["git", "init", "-q"], cwd=self.base)
        (self.base / "assets").mkdir()
        for name, blob in self.data.items():
            (self.base / name).write_bytes(blob.replace(b"Hello\n", b"Hello\r\n"))
        check_call(["git", "-c", "core.autocrlf=false", "add", "index.html", "assets"], cwd=self.base)
        (self.base / "index.html").write_bytes(b"Unstaged changes")
        (self.base / "private.txt").write_bytes(b"Exclude")
        actual = indexed_files(self.base)
        self.assertEqual(actual, self.data)
        pack(actual, self.actual, actual, "Inspect")
        compare(self.expected, self.actual)


if __name__ == "__main__":
    unittest.main()
