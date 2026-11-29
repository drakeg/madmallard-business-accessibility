#!/usr/bin/env python3
"""Read-only audit of required repository documentation and license consistency."""
import argparse
import json
from pathlib import Path

REQUIRED = ("README.md", "AGENTS.md", "CONTRIBUTING.md", "SPRINTS.md", "BACKLOG.md", "RELEASES.md", "SECURITY.md")
LICENSE_DOCS = ("README.md", "CONTRIBUTING.md", "docs/PUBLIC_COMMUNITY_SETUP.md", "docs/wiki/Security-and-Privacy.md")
OUTDATED_LICENSE_CLAIMS = (
    "no published open-source license",
    "all rights reserved pending",
    "choose and commit a real open-source license",
    "source licensing requires the owner's explicit decision",
)

def audit(root: Path) -> dict:
    missing = [name for name in REQUIRED if not (root / name).is_file()]
    stale_license_statements = []
    license_file = root / "LICENSE"
    if license_file.is_file() and license_file.read_text(encoding="utf-8").startswith("MIT License"):
        for path in LICENSE_DOCS:
            file = root / path
            if not file.is_file():
                continue
            for index, line in enumerate(file.read_text(encoding="utf-8").splitlines(), 1):
                if any(phrase in line.lower() for phrase in OUTDATED_LICENSE_CLAIMS):
                    stale_license_statements.append(f"{path}:{index}")
    return {"repository": str(root), "missing": missing, "stale_license_statements": stale_license_statements}

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", action="append", default=[])
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    reports = [audit(Path(p).expanduser().resolve()) for p in args.repo or ["."]]
    print(json.dumps(reports, indent=2))
    return int(args.check and any(report["missing"] or report["stale_license_statements"] for report in reports))

if __name__ == "__main__":
    raise SystemExit(main())
