#!/usr/bin/env python3
"""PDFKit is in the tvOS SDK's headers, so canImport(PDFKit) is true there, but the framework is not on the
box: a debug build dies at launch in dyld ("Library not loaded: PDFKit", 2026-12-20, Ben Bedroom). Every
canImport(PDFKit) in the app must also say !os(tvOS)."""
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent / "apple"
bad = []
for p in sorted(root.rglob("*.swift")):
    if "Tests" in p.parts:
        continue
    for n, line in enumerate(p.read_text().splitlines(), 1):
        if re.search(r"canImport\(PDFKit\)", line) and "!os(tvOS)" not in line:
            bad.append(f"{p.relative_to(root.parent)}:{n}: {line.strip()}")
print("\n".join(bad) if bad else "ok: every canImport(PDFKit) excludes tvOS")
sys.exit(1 if bad else 0)
