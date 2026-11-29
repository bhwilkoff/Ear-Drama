#!/usr/bin/env python3
"""Fetch the CC0 scans named in materials.json into a folder (CI only).

usage: fetch_materials.py OUT_DIR
"""
import json
import os
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))


def get(url, dest):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "radio-render-ci"})
            with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
                f.write(r.read())
            print("fetched", os.path.basename(dest), os.path.getsize(dest))
            return
        except Exception as e:  # network blips retry in-step
            print("retry", url, e)
            time.sleep(3 * (attempt + 1))
    raise SystemExit("could not fetch " + url)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    m = json.load(open(os.path.join(HERE, "materials.json")))
    base = m["base"]
    for key, t in sorted(m["textures"].items()):
        for mp in t["maps"]:
            name = f"{t['asset']}_{mp}_{t['res']}.jpg"
            get(f"{base}/Textures/jpg/{t['res']}/{t['asset']}/{name}",
                os.path.join(out, f"{key}_{mp}.jpg"))
    h = m["hdri"]
    get(f"{base}/HDRIs/hdr/{h['res']}/{h['asset']}_{h['res']}.hdr", os.path.join(out, "studio.hdr"))


if __name__ == "__main__":
    main()
