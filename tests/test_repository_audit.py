import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "repository_audit", Path(__file__).resolve().parents[1] / "scripts" / "repository-audit.py"
)
repository_audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(repository_audit)

class RepositoryAuditTests(unittest.TestCase):
    def test_flags_stale_license_claims_only_with_mit_license(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in repository_audit.REQUIRED:
                (root / name).write_text("# Documentation\n", encoding="utf-8")
            (root / "CONTRIBUTING.md").write_text(
                "This repository has no published open-source license.\n", encoding="utf-8"
            )
            self.assertFalse(repository_audit.audit(root)["stale_license_statements"])
            (root / "LICENSE").write_text("MIT License\n", encoding="utf-8")
            self.assertEqual(
                repository_audit.audit(root)["stale_license_statements"],
                ["CONTRIBUTING.md:1"],
            )
            (root / "CONTRIBUTING.md").write_text(
                "Source code is licensed under MIT.\n", encoding="utf-8"
            )
            self.assertFalse(repository_audit.audit(root)["stale_license_statements"])

    def test_still_flags_missing_required_docs(self):
        with tempfile.TemporaryDirectory() as temp:
            result = repository_audit.audit(Path(temp))
            self.assertIn("README.md", result["missing"])

if __name__ == "__main__":
    unittest.main()
