#!/usr/bin/env python3
"""Put the published starter catalog (cleared recordings only) where store builds pick up their starter copy.

Store builds ran on a fresh checkout with no database, so the app opened
empty until its first download finished. Any doubt about the file exits
non-zero: a release without the seed should not be built.
"""
import hashlib
import json
import sqlite3
import sys
import urllib.request
import zlib
from pathlib import Path

RELEASE = "https://github.com/bhwilkoff/Ear-Drama/releases/download/catalog-latest/"
DEST = Path(__file__).resolve().parent.parent / "catalog/out/publish-clean/ear-drama.sqlite"


def fetch(name):
    with urllib.request.urlopen(RELEASE + name, timeout=120) as response:
        return response.read()


def install(compressed, manifest, dest):
    """Raw DEFLATE, the format the apps download. Writes dest only when whole."""
    if manifest.get("cleanOnly") is not True:
        raise ValueError("the starter catalog must be the cleared-only build")
    want = manifest["sha256"]["zz"]
    got = hashlib.sha256(compressed).hexdigest()
    if got != want:
        raise ValueError(f"download is {got}; its manifest vouches for {want}")
    staging = dest.with_suffix(".partial")
    dest.parent.mkdir(parents=True, exist_ok=True)
    staging.write_bytes(zlib.decompress(compressed, -15))
    db = sqlite3.connect(staging)
    try:
        if db.execute("PRAGMA quick_check").fetchone()[0] != "ok":
            raise ValueError("the catalog fails SQLite's check")
        if not db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]:
            raise ValueError("the catalog has no tables")
    finally:
        db.close()
    staging.replace(dest)


def main():
    manifest = json.loads(fetch("seed-manifest.json"))
    install(fetch("ear-drama-seed.sqlite.zz"), manifest, DEST)
    print(f"Catalog seed: {DEST} ({DEST.stat().st_size // 1_000_000} MB)")


if __name__ == "__main__":
    sys.exit(main())
