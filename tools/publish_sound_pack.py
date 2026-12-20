#!/usr/bin/env python3
"""Publish the built sound pack to its own archive.org item (owner 2026-11-19: "We are using archive.org for storage,
not cloudflare."; B32 §5.2; docs/audit/2026-12/H12-NOTES.md).

    python3 tools/publish_sound_pack.py [PACK_DIR] [--item eardrama-sounds-1]            # dry run: what would go up
    python3 tools/publish_sound_pack.py [PACK_DIR] [--item eardrama-sounds-1] --upload   # put it up, then read it back

PACK_DIR is tools/build_sound_pack.py's output (default build/sound-pack): sounds.json, LICENSES.md and
<category>/<cue>.m4a. Before anything goes up, tools/test_sound_pack.py's checks run over that manifest (the web
client's parser refuses nothing, every file matches its bytes and sha256, the pack is in budget), and the manifest's
`pack` must equal the item. A published version never changes under a client: a file already in the item with the
same sha256 is kept, a different one stops the run, and a new pack is a new item (`eardrama-sounds-2`). Files go up
one at a time through the archive.org S3 API with derivation off, the manifest last, so a client never reads a
manifest whose files are not there yet; then every file is read back from https://archive.org/download/<item>/ and
checked against its sha256.

The S3 keys are read at use time from the login Keychain (`eardrama:IA_S3_ACCESS_KEY`, `eardrama:IA_S3_SECRET_KEY`,
the names tools/secrets.sh uses), never printed and never written to disk. Stdlib only.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import test_sound_pack as T  # noqa: E402

S3 = "https://s3.us.archive.org"
USER_AGENT = "EarDramaSoundPack/1.0 (+https://eardrama.org)"
ITEM_META = {
    "mediatype": "audio",
    "collection": "opensource_audio",
    "title": "Ear Drama sound pack",
    "creator": "Ear Drama",
    "subject": ["sound effects", "radio drama", "foley", "ear drama"],
    "licenseurl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "description": "Sound effects and music cues used by Ear Drama (https://eardrama.org). Each file's source, maker, "
                   "license and evidence link are in LICENSES.md and sounds.json in this item.",
}
CONTENT_TYPES = {".m4a": "audio/mp4", ".json": "application/json", ".md": "text/markdown"}


def keychain(name):
    r = subprocess.run(["security", "find-generic-password", "-a", "eardrama", "-s", f"eardrama:{name}", "-w"],
                       capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"publish_sound_pack: the Keychain has no eardrama:{name}; see docs/audit/2026-12/H12-NOTES.md")
    return r.stdout.strip()


def request(url, method="GET", data=None, headers=None, timeout=120):
    req = urllib.request.Request(url, data=data, method=method, headers={"User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def item_files(item):
    """{name: sha256-or-None} of what the item already holds, or {} when it does not exist yet."""
    try:
        _, body = request(f"https://archive.org/metadata/{item}", timeout=40)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"publish_sound_pack: archive.org metadata answered {e.code}; try again later")
    d = json.loads(body or b"{}")
    out = {}
    for f in d.get("files", []):
        if f.get("source") == "original":
            out[f["name"]] = f.get("sha256")
    return out


def meta_headers(meta):
    h = {}
    for k, v in meta.items():
        if isinstance(v, list):
            for i, x in enumerate(v):
                h[f"x-archive-meta{i + 1:02d}-{k}"] = x
        else:
            h[f"x-archive-meta-{k}"] = v
    return {k: urllib.parse.quote(v, safe=" :/.,()-'") if any(ord(ch) > 127 for ch in v) else v for k, v in h.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pack", nargs="?", default=os.path.join(ROOT, "build", "sound-pack"))
    ap.add_argument("--item", default="eardrama-sounds-1")
    ap.add_argument("--upload", action="store_true")
    A = ap.parse_args()

    man_path = os.path.join(A.pack, "sounds.json")
    m = json.load(open(man_path))
    if m.get("pack") != A.item:
        raise SystemExit(f"publish_sound_pack: the manifest names pack {m.get('pack')!r}, not the item {A.item!r}")
    problems = T.manifest_problems(m, A.pack)
    if problems:
        raise SystemExit("publish_sound_pack: the pack does not pass test_sound_pack:\n  " + "\n  ".join(problems))

    files = [(c["file"], c["sha256"]) for c in m["cues"]]
    for extra in ("LICENSES.md", "sounds.json"):
        files.append((extra, hashlib.sha256(open(os.path.join(A.pack, extra), "rb").read()).hexdigest()))
    have = item_files(A.item)
    todo, kept = [], 0
    for name, sha in files:
        if name in have:
            if have[name] is not None and have[name] != sha:
                raise SystemExit(f"publish_sound_pack: {A.item}/{name} is already published with other bytes; "
                                 f"a changed pack is a new item (eardrama-sounds-N+1)")
            kept += 1
        else:
            todo.append((name, sha))
    total = sum(os.path.getsize(os.path.join(A.pack, n)) for n, _ in todo)
    url = f"https://archive.org/download/{A.item}/sounds.json"
    print(f"publish_sound_pack: {A.item}: {len(todo)} file(s) to put ({total / 1048576:.2f} MB), {kept} already there"
          f"{'' if have else '; the item is new'}")
    print(f"  manifest URL once published: {url}")
    if not A.upload:
        for name, _ in todo[:5]:
            print(f"  would put {name}")
        if len(todo) > 5:
            print(f"  ... and {len(todo) - 5} more; run again with --upload")
        return 0

    auth = f"LOW {keychain('IA_S3_ACCESS_KEY')}:{keychain('IA_S3_SECRET_KEY')}"
    first = not have
    for i, (name, _) in enumerate(todo):
        body = open(os.path.join(A.pack, name), "rb").read()
        headers = {"authorization": auth, "x-archive-queue-derive": "0", "x-archive-keep-old-version": "0",
                   "Content-Type": CONTENT_TYPES.get(os.path.splitext(name)[1], "application/octet-stream")}
        if first:
            headers.update({"x-archive-auto-make-bucket": "1", "x-archive-size-hint": str(total), **meta_headers(ITEM_META)})
        for attempt in range(4):
            try:
                request(f"{S3}/{A.item}/{urllib.parse.quote(name)}", "PUT", body, headers, timeout=300)
                break
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
                if attempt == 3:
                    raise SystemExit(f"publish_sound_pack: {name}: {e}; re-run to resume (files already up are kept)")
                time.sleep(10 * (attempt + 1))
        first = False
        print(f"  put {i + 1}/{len(todo)} {name}")
        time.sleep(1)

    bad = []
    for name, sha in files:
        for attempt in range(6):
            try:
                _, body = request(f"https://archive.org/download/{A.item}/{urllib.parse.quote(name)}", timeout=120)
                break
            except urllib.error.HTTPError:
                time.sleep(30)
        else:
            body = b""
        if hashlib.sha256(body).hexdigest() != sha:
            bad.append(name)
        time.sleep(1)
    if bad:
        print(f"publish_sound_pack: {len(bad)} file(s) do not read back yet (archive.org may still be filing them): {bad[:5]}")
        return 1
    print(f"publish_sound_pack: all {len(files)} files read back from archive.org; manifest {url}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
