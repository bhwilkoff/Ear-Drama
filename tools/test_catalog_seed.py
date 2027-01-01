#!/usr/bin/env python3
"""A store build must never carry a damaged or missing starter catalog, or a
first launch shows an empty app. A failure here means fix the fetch, not ship."""
import hashlib
import sqlite3
import tempfile
import zlib
from pathlib import Path

from fetch_catalog_seed import install

ROOT = Path(__file__).resolve().parent.parent


def packed(path):
    z = zlib.compressobj(9, zlib.DEFLATED, -15)
    return z.compress(path.read_bytes()) + z.flush()


with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    source = tmp / "source.sqlite"
    db = sqlite3.connect(source)
    db.execute("CREATE TABLE items (id TEXT)")
    db.commit()
    db.close()
    blob = packed(source)

    dest = tmp / "out" / "seed.sqlite"
    good = {"cleanOnly": True, "sha256": {"zz": hashlib.sha256(blob).hexdigest()}}
    install(blob, good, dest)
    assert dest.read_bytes() == source.read_bytes()

    other = tmp / "out" / "refused.sqlite"
    for bad in ({**good, "sha256": {"zz": "0" * 64}}, {**good, "cleanOnly": False}):
        try:
            install(blob, bad, other)
        except ValueError:
            pass
        else:
            raise SystemExit("an unvouched or uncleared catalog was installed")
        assert not other.exists()

publish = (ROOT / ".github/workflows/catalog-publish.yml").read_text()
for asset in ("ear-drama-seed.sqlite.zz", "seed-manifest.json"):
    assert asset in publish, f"the catalog publish no longer uploads {asset}"

for name in ("tools/submit-appstore.sh", ".github/workflows/play-release.yml", "tools/submit-play.sh"):
    assert "fetch_catalog_seed.py" in (ROOT / name).read_text(), f"{name} builds without the seed"

print("ok: the catalog seed is verified and every store build fetches it")
