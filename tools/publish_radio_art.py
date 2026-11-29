#!/usr/bin/env python3
"""Publish one radio's packaged renders (RADIOS-DESIGN §2.9) to the `radios-art-vN` release, and record them.

    python3 tools/publish_radio_art.py PACKAGE_DIR --radio cathedral [--version 1] [--no-upload]

PACKAGE_DIR is the `radios-art-<radio>` artifact of .github/workflows/radio-render.yml (mode all):
<radio>/<width>/<layer>.webp|png, <radio>/layout.json and manifest-<radio>.json. Every file is checked against
the manifest's bytes and SHA-256, uploaded as the asset the manifest names (an asset already on the release with the
same digest is kept; a different one stops the run: a published version never changes under a client), then read
back from the release. Last, art/radios/render/index.json is rewritten with this radio's layout inline and its files,
the record js/api.js radioArt(), tools/fetch_radio_art.py and tools/test_radio_art.py read. Stdlib plus `gh`.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "art", "radios", "render", "index.json")
REPO = os.environ.get("REPO") or "bhwilkoff/Ear-Drama"


def gh(*args, check=True):
    r = subprocess.run(["gh", *args], capture_output=True, text=True)
    if check and r.returncode:
        raise SystemExit(f"gh {' '.join(args)}: {r.stderr.strip()}")
    return r


def release_assets(tag):
    r = gh("api", f"repos/{REPO}/releases/tags/{tag}", check=False)
    if r.returncode:
        return None
    return {a["name"]: a for a in json.loads(r.stdout)["assets"]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("package")
    ap.add_argument("--radio", required=True)
    ap.add_argument("--version", type=int, default=1)
    ap.add_argument("--no-upload", action="store_true")
    A = ap.parse_args()
    tag = f"radios-art-v{A.version}"
    man = json.load(open(os.path.join(A.package, f"manifest-{A.radio}.json")))
    layout = json.load(open(os.path.join(A.package, A.radio, "layout.json")))
    for f in man["files"]:
        blob = open(os.path.join(A.package, f["path"]), "rb").read()
        if len(blob) != f["bytes"] or hashlib.sha256(blob).hexdigest() != f["sha256"]:
            raise SystemExit(f"{f['path']}: differs from the manifest")
    if not A.no_upload:
        have = release_assets(tag)
        if have is None:
            gh("release", "create", tag, "-R", REPO, "--title", f"Radio art v{A.version}", "--notes",
               "Path-traced layered renders of the period radios (RADIOS-DESIGN §2.9), built by "
               ".github/workflows/radio-render.yml. Each file's bytes and SHA-256 are in art/radios/render/index.json.")
            have = {}
        todo = []
        for f in man["files"]:
            a = have.get(f["asset"])
            if a and a.get("digest") == "sha256:" + f["sha256"]:
                continue
            if a:
                raise SystemExit(f"{f['asset']} is already on {tag} with other bytes; publish a new version instead")
            staged = os.path.join(A.package, "_upload", f["asset"])
            os.makedirs(os.path.dirname(staged), exist_ok=True)
            with open(staged, "wb") as out:
                out.write(open(os.path.join(A.package, f["path"]), "rb").read())
            todo.append(staged)
        for i in range(0, len(todo), 20):
            gh("release", "upload", tag, "-R", REPO, *todo[i:i + 20])
        have = release_assets(tag)
        for f in man["files"]:
            a = have.get(f["asset"])
            if not a or a["size"] != f["bytes"] or a.get("digest") != "sha256:" + f["sha256"]:
                raise SystemExit(f"{f['asset']}: the release does not hold it as the manifest says")
        print(f"{tag}: {len(man['files'])} files checked on the release ({len(todo)} uploaded)")
    idx = json.load(open(INDEX)) if os.path.exists(INDEX) else {"v": 1, "radios": {}, "files": []}
    idx["release"] = tag
    idx["radios"][A.radio] = layout
    idx["files"] = [f for f in idx.get("files", []) if not f["path"].startswith(A.radio + "/")] + man["files"]
    idx["totals"] = {**idx.get("totals", {}), A.radio: man["totals"]}
    os.makedirs(os.path.dirname(INDEX), exist_ok=True)
    with open(INDEX, "w") as out:
        json.dump(idx, out, indent=1)
        out.write("\n")
    print("wrote", os.path.relpath(INDEX, ROOT))


if __name__ == "__main__":
    sys.exit(main())
