#!/usr/bin/env python3
"""Place the rendered radios' sprites (RADIOS-DESIGN §2.9) under the site, from the release art/radios/render/index.json names.

    python3 tools/fetch_radio_art.py DEST [--formats webp]     # tools/assemble_site.sh: DEST = <site>/art/radios/render
    python3 tools/fetch_radio_art.py apple/Resources/RadioArt --widths 2160   # the Apple bundle's copy (R7d, §2.9)

Downloads each file of the named formats from the index's `release` and writes it at DEST/<radio>/<width>/<layer>.<ext>.
Each download must match the index's bytes and SHA-256 and the digest GitHub reports for the asset; any mismatch
exits 1 and leaves nothing half-written, so the site never serves art that differs from its record. A copy already in
DEST that matches is kept. An index with no radios is nothing to do. Stdlib only; sends GH_TOKEN or GITHUB_TOKEN.
"""
import argparse
import hashlib
import json
import os
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "art", "radios", "render", "index.json")
REPO = os.environ.get("REPO") or os.environ.get("GITHUB_REPOSITORY") or "bhwilkoff/Ear-Drama"


def get(url, accept="application/octet-stream", attempts=4):
    headers = {"Accept": accept, "User-Agent": "ear-drama-site-build"}
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if token and url.startswith("https://api.github.com/"):
        headers["Authorization"] = f"Bearer {token}"
    for n in range(1, attempts + 1):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429:
                raise SystemExit(f"{url}: HTTP {e.code}")
            err = e
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            err = e
        if n == attempts:
            raise SystemExit(f"{url}: {err}")
        time.sleep(4 * n)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dest")
    ap.add_argument("--formats", default="webp")
    ap.add_argument("--widths", default="", help="comma-separated widths to place; every width when empty")
    A = ap.parse_args()
    idx = json.load(open(INDEX))
    widths = [w for w in A.widths.split(",") if w]
    want = [f for f in idx.get("files", []) if f["path"].rsplit(".", 1)[-1] in A.formats.split(",")
            and (not widths or f["path"].split("/")[1] in widths)]
    if not idx.get("radios") or not want:
        print("no rendered radios to place")
        return
    rel = json.loads(get(f"https://api.github.com/repos/{REPO}/releases/tags/{idx['release']}", "application/vnd.github+json"))
    assets = {a["name"]: a for a in rel.get("assets") or []}
    got = 0
    staged = []
    for f in want:
        a = assets.get(f["asset"])
        if not a:
            raise SystemExit(f"{idx['release']} does not hold {f['asset']}")
        path = os.path.join(A.dest, f["path"])
        blob = open(path, "rb").read() if os.path.exists(path) else None
        if blob is None or hashlib.sha256(blob).hexdigest() != f["sha256"]:
            blob = get(a["browser_download_url"])
            got += len(blob)
        digest = hashlib.sha256(blob).hexdigest()
        if len(blob) != f["bytes"] or digest != f["sha256"] or a.get("digest") != "sha256:" + digest:
            raise SystemExit(f"{f['asset']}: bytes or SHA-256 differ from the index or the release")
        staged.append((path, blob))
    for path, blob in staged:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path + ".part", "wb") as out:
            out.write(blob)
        os.replace(path + ".part", path)
    print(f"placed {len(staged)} radio sprites from {idx['release']} ({got} bytes downloaded)")


if __name__ == "__main__":
    main()
