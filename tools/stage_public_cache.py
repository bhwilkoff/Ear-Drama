#!/usr/bin/env python3
"""Pack the PUBLIC cache Release from the working (private) cache, leaving out what tools/cache_denylist.txt names.

    python3 tools/stage_public_cache.py <cache-dir> <radio-catalog.sqlite> <out-dir>

The working cache and database are only read: the third-party text the pipeline keeps there for its
own use stays there. The out folder gets harvest-cache.tar.xz (denied paths left out, denied JSON
fields removed, members sorted, owner root), radio-catalog.sqlite.xz (denied tables dropped, denied
columns emptied, VACUUM INTO so no free pages), and SHA256SUMS, then tools/check_cache_release.py
runs over it. NOTES.md is the human's: the cut script wants it. Decision 052 (B40).
"""
import fnmatch
import gzip
import hashlib
import io
import json
import lzma
import os
import sqlite3
import subprocess
import sys
import tarfile
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import check_cache_release as C  # noqa: E402


def members(root):
    for d, ds, fs in os.walk(root):
        ds.sort()
        for f in sorted(fs):
            full = os.path.join(d, f)
            yield os.path.relpath(full, root).replace(os.sep, "/"), full


def pack_cache(root, out, paths, fields):
    stats = {"members": 0, "left_out": 0, "stripped_members": 0, "stripped_values": 0}
    with lzma.open(out, "wb", preset=9) as xz, tarfile.open(fileobj=xz, mode="w|", format=tarfile.PAX_FORMAT) as tar:
        for name, full in members(root):
            if C.denied_path(name, paths) or C.INNER.search(name) or os.path.basename(name).startswith("."):
                stats["left_out"] += 1
                continue
            rules = C.field_rules(name, fields)
            info = tarfile.TarInfo(name)
            if rules:
                with open(full, "rb") as f:
                    raw = f.read()
                gz = raw[:2] == b"\x1f\x8b"
                obj = C.load_json(name, raw)
                n = sum(C.strip(obj, r) for r in rules)
                if n:
                    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
                    raw = gzip.compress(body, 9, mtime=0) if gz else body
                    stats["stripped_members"] += 1
                    stats["stripped_values"] += n
                info.size = len(raw)
                data = io.BytesIO(raw)
            else:
                info.size = os.path.getsize(full)
                data = open(full, "rb")
            info.mtime, info.mode = int(os.path.getmtime(full)), 0o644
            info.uid = info.gid = 0
            info.uname = info.gname = "root"
            tar.addfile(info, data)
            data.close()
            stats["members"] += 1
    return stats


def pack_db(src, out, tables, columns):
    with tempfile.TemporaryDirectory() as tmp:
        work = os.path.join(tmp, "work.sqlite")
        s = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
        w = sqlite3.connect(work)
        s.backup(w)
        s.close()
        dropped, emptied = [], 0
        for kind in ("table", "view"):
            for (n,) in w.execute("SELECT name FROM sqlite_master WHERE type=? AND name NOT LIKE 'sqlite_%'", (kind,)).fetchall():
                if any(fnmatch.fnmatchcase(n.lower(), t) for t in tables):
                    w.execute(f'DROP {kind.upper()} "{n}"')
                    dropped.append(n)
        for t, col in columns:
            for (n,) in w.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall():
                if n.lower() == t and col in [r[1].lower() for r in w.execute(f'PRAGMA table_info("{n}")')]:
                    emptied += w.execute(f'UPDATE "{n}" SET "{col}"=NULL WHERE "{col}" IS NOT NULL').rowcount
        w.commit()
        clean = os.path.join(tmp, "clean.sqlite")
        w.execute(f"VACUUM INTO '{clean}'")
        w.close()
        with open(clean, "rb") as a, lzma.open(out, "wb", preset=9) as b:
            while chunk := a.read(1 << 20):
                b.write(chunk)
    return {"dropped_tables": dropped, "emptied_values": emptied}


def main():
    if len(sys.argv) != 4 or not os.path.isdir(sys.argv[1]) or not os.path.isfile(sys.argv[2]):
        sys.exit("usage: stage_public_cache.py <cache-dir> <radio-catalog.sqlite> <out-dir>")
    cache, db, out = sys.argv[1:]
    os.makedirs(out, exist_ok=True)
    paths, tables, fields, columns = C.denylist(os.environ.get("CACHE_DENYLIST") or os.path.join(HERE, "cache_denylist.txt"))
    print("cache:", pack_cache(cache, os.path.join(out, "harvest-cache.tar.xz"), paths, fields))
    print("database:", pack_db(db, os.path.join(out, "radio-catalog.sqlite.xz"), tables, columns))
    with open(os.path.join(out, "SHA256SUMS"), "w") as f:
        for n in ("harvest-cache.tar.xz", "radio-catalog.sqlite.xz"):
            with open(os.path.join(out, n), "rb") as a:
                f.write(f"{hashlib.sha256(a.read()).hexdigest()}  {n}\n")
    subprocess.run([sys.executable, os.path.join(HERE, "check_cache_release.py"), out], check=True)


if __name__ == "__main__":
    main()
