#!/usr/bin/env python3
"""The Mac unit tests import no app module.

`EarDramaTests` compiles apple/Core into its own bundle and does not depend on the app, so a file there
or in apple/Tests that imports `EarDrama` builds only on a Mac that already built the app, and fails on a clean runner.
apple/Tests/Render is a different bundle that does import the app, so it is not read here.

MEASURES (function): a change that passes on this Mac does not turn the Apple checks red on a clean one
IF RED (2): hold the push; delete the import line from the named file
SEEN RED: apple/Core/Plays/AgeGate.swift: `import Foundation` -> `import Foundation\nimport EarDrama`

    python3 tools/test_apple_test_imports.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMPORT = re.compile(r"^\s*(@testable\s+)?import\s+EarDrama\s*$", re.M)


def main():
    files = sorted((ROOT / "apple" / "Tests").glob("*.swift")) + sorted((ROOT / "apple" / "Core").rglob("*.swift"))
    bad = [f.relative_to(ROOT).as_posix() for f in files if IMPORT.search(f.read_text(encoding="utf-8"))]
    for name in bad:
        print(f"FAIL {name} imports the app module, which this test bundle does not have")
    print(f"apple test imports: {len(files)} files, {len(bad)} failures")
    return 1 if bad or not files else 0


if __name__ == "__main__":
    sys.exit(main())
