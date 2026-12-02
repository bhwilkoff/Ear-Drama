#!/usr/bin/env python3
"""Refuse a staged catalog Release that holds what tools/cache_denylist.txt names.

    python3 tools/check_cache_release.py <folder>

Every file in the folder is read for what it is, not what it is called: an xz stream is
opened, a tar's member names are compared, a SQLite file's tables are. radio-catalog.sqlite.xz
must be a database and harvest-cache.tar.xz a tar, since a file nothing could read was not
checked. A database with free pages is refused (a dropped table's words stay in them until
VACUUM), and so is an archive or database inside the tar. `field` rules open the JSON members
they name (gzipped or plain) and refuse a non-empty value at the path; `column` rules refuse a
database column holding any value. tools/stage_public_cache.py is the one that strips what these
refuse. A text moved to another name or key is not caught.
"""
import fnmatch
import gzip
import json
import lzma
import os
import re
import shutil
import sqlite3
import sys
import tarfile
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
MUST = {"radio-catalog.sqlite.xz": "sqlite", "harvest-cache.tar.xz": "tar"}
INNER = re.compile(r"\.(sqlite3?|db|tar|tgz|txz|zip|7z|rar)(\.(gz|xz|bz2|zst))?$", re.I)


def denylist(path):
    """(paths, table patterns, field rules, column rules); an unreadable, empty or unknown line is an
    error, never "nothing denied". A field rule is (member glob, dotted path); "[]" walks every item
    of a list. A column rule is (table, column)."""
    paths, tables, fields, columns = [], [], [], []
    with open(path, encoding="utf-8") as f:
        for ln in f:
            row = ln.split("#")[0].split()
            if not row:
                continue
            if row[0] in ("path", "table") and len(row) == 2:
                (paths if row[0] == "path" else tables).append(row[1].strip("/").lower())
            elif row[0] == "field" and len(row) == 3:
                fields.append((row[1].lower(), row[2]))
            elif row[0] == "column" and len(row) == 2 and row[1].count(".") == 1:
                columns.append(tuple(row[1].lower().split(".")))
            else:
                raise SystemExit(f"denylist: cannot read the line {ln.strip()!r} of {path}")
    if not paths or not tables:
        raise SystemExit(f"denylist: {path} names no path or no table, so it would refuse nothing")
    return paths, tables, fields, columns


def field_rules(name, fields):
    low = name.lower()
    return [p for g, p in fields if fnmatch.fnmatchcase(low, g)]


def present(obj, path):
    """True when a non-empty value sits at the dotted path of a JSON value."""
    if not path:
        return obj not in (None, "", [], {})
    head, _, rest = path.partition(".")
    if head.endswith("[]"):
        key = head[:-2]
        items = obj.get(key) if key and isinstance(obj, dict) else obj
        return isinstance(items, list) and any(present(i, rest) for i in items)
    return isinstance(obj, dict) and present(obj.get(head), rest)


def strip(obj, path):
    """Remove the value at the dotted path, in place; returns how many were removed."""
    head, _, rest = path.partition(".")
    if head.endswith("[]"):
        key = head[:-2]
        items = obj.get(key) if key and isinstance(obj, dict) else obj
        return sum(strip(i, rest) for i in items) if isinstance(items, list) else 0
    if not isinstance(obj, dict) or head not in obj:
        return 0
    if rest:
        return strip(obj[head], rest)
    n = 0 if obj[head] in (None, "", [], {}) else 1
    del obj[head]
    return n


def load_json(name, data):
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    return json.loads(data)


def denied_path(name, paths):
    parts = [p for p in name.lower().split("/") if p not in ("", ".")]
    for p in paths:
        want = p.split("/")
        if any(parts[i:i + len(want)] == want for i in range(len(parts) - len(want) + 1)):
            return p
    return None


def check_tar(label, path, paths, fields=()):
    bad, n = {}, 0
    with tarfile.open(path, "r:*") as t:
        for m in t:
            n += 1
            p = denied_path(m.name, paths)
            if p:
                bad.setdefault(f"{label} holds {p}, which is never public", []).append(m.name)
            elif INNER.search(m.name):
                bad.setdefault(f"{label} holds an archive or database nothing here reads", []).append(m.name)
            elif m.isfile() and field_rules(m.name, fields):
                try:
                    obj = load_json(m.name, t.extractfile(m).read())
                except (ValueError, OSError, EOFError) as e:
                    bad.setdefault(f"{label} holds a member that could not be read as JSON ({e})", []).append(m.name)
                    continue
                for rule in field_rules(m.name, fields):
                    if present(obj, rule):
                        bad.setdefault(f"{label} holds words at {rule}, which are never public", []).append(m.name)
    if not n:
        bad[f"{label} is an empty tar"] = []
    return [f"{k} ({len(v)} members: {', '.join(v[:3])})" for k, v in bad.items()]


def check_db(label, path, tables, columns=()):
    c = sqlite3.connect(f"file:{path}?mode=ro&immutable=1", uri=True)
    try:
        names = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name")]
        free = c.execute("PRAGMA freelist_count").fetchone()[0]
        held = []
        for t, col in columns:
            if t in [n.lower() for n in names] and col in [r[1].lower() for r in c.execute(f'PRAGMA table_info("{t}")')]:
                k = c.execute(f'SELECT count(*) FROM "{t}" WHERE "{col}" IS NOT NULL AND "{col}" != \'\'').fetchone()[0]
                if k:
                    held.append(f"{label} holds {k} values in {t}.{col}, which are never public")
    finally:
        c.close()
    out = held + [f"{label} holds {n}, which is never public" for n in names
           if any(fnmatch.fnmatchcase(n.lower(), t) for t in tables)]
    if free:
        out.append(f"{label} has {free} free pages, where a dropped table's words stay; run VACUUM and stage it again")
    return out


def kind(path):
    with open(path, "rb") as f:
        if f.read(16) == b"SQLite format 3\0":
            return "sqlite"
    try:
        with tarfile.open(path, "r:*"):
            return "tar"
    except (tarfile.TarError, OSError, EOFError):
        return "other"


def check_folder(folder, paths, tables, fields=(), columns=()):
    out = []
    for name in sorted(os.listdir(folder)):
        p = os.path.join(folder, name)
        if denied_path(name, paths):
            out.append(f"{name} is a name that is never public")
        with tempfile.TemporaryDirectory() as tmp:
            q = p
            with open(p, "rb") as f:
                packed = f.read(6) == b"\xfd7zXZ\0"
            if packed:
                q = os.path.join(tmp, "unpacked")
                with lzma.open(p) as src, open(q, "wb") as dst:
                    shutil.copyfileobj(src, dst, 1 << 20)
            k = kind(q)
            if name in MUST and k != MUST[name]:
                out.append(f"{name} is not a {MUST[name]} file, so its contents could not be checked")
            try:
                if k == "tar":
                    out += check_tar(name, q, paths, fields)
                elif k == "sqlite":
                    out += check_db(name, q, tables, columns)
            except (tarfile.TarError, sqlite3.Error) as e:
                out.append(f"{name} could not be read ({e}), so its contents were not checked")
    return out


def main():
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        sys.exit("usage: check_cache_release.py <folder>")
    paths, tables, fields, columns = denylist(os.environ.get("CACHE_DENYLIST") or os.path.join(HERE, "cache_denylist.txt"))
    bad = check_folder(sys.argv[1], paths, tables, fields, columns)
    for b in bad:
        print(b, file=sys.stderr)
    if bad:
        sys.exit(1)
    print(f"contents: none of {len(paths)} paths, {len(tables)} table patterns, {len(fields)} fields and {len(columns)} columns "
          f"on the denylist is in {sys.argv[1]}")


if __name__ == "__main__":
    main()
