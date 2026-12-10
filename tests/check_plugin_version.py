#!/usr/bin/env python3
"""Check that the Claude plugin version is valid and recorded in the changelog."""

import json
import re
from pathlib import Path


root = Path(__file__).resolve().parents[1]
version = json.loads((root / ".claude-plugin/plugin.json").read_text())["version"]
semver = r"(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?"
if not isinstance(version, str) or not re.fullmatch(semver, version):
    raise SystemExit(f"Invalid plugin version: {version}")

changelog = (root / "CHANGELOG.md").read_text()
if not re.search(rf"^## {re.escape(version)}$", changelog, re.MULTILINE):
    raise SystemExit(f"CHANGELOG.md has no heading for plugin version {version}")

print(f"Plugin version {version} is recorded in CHANGELOG.md")
