#!/usr/bin/env python3
"""The sound pack's rights gate and shape (B32 §5.2; docs/audit/2026-12/H12-NOTES.md).

    python3 tools/test_sound_pack.py [--manifest build/sound-pack/sounds.json]

1. Every row of catalog/editorial/sound_sources.json passes tools/build_sound_pack.py's gate (a known license, an
   evidence URL, no refused host), names a category the file declares, has a unique cue id, and cuts 20 s or less.
2. The manifest (the built pack when present, else the repo's fixture) is read by the web client's own parser
   (js/sound-core.js readManifest, in Node): nothing refused, every cue listed, every category kept. The pack's
   budgets hold: 0.1 to 20 s a cue, the whole pack under 15 MB, category bytes the sum of their cues, and (built
   pack) each file on disk matching its bytes and sha256.
3. Every manifest key the builder writes is one the Swift (SoundBoard.readManifest) and Kotlin
   (SoundCore.readManifest) parsers read, by name.
4. Mutants that must fail: a cue with no license, one with no evidence, one from a refused host, a source row with no
   evidence, and a pack over budget.
"""
import copy
import json
import os
import re
import subprocess
import sys
import tempfile
import hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_sound_pack as B  # noqa: E402

FIXTURE = os.path.join(ROOT, "tools", "fixtures", "sounds", "sounds.json")
BUILT = os.path.join(ROOT, "build", "sound-pack", "sounds.json")
SWIFT = os.path.join(ROOT, "apple", "Core", "Plays", "SoundBoard.swift")
KOTLIN = os.path.join(ROOT, "android", "app", "src", "main", "java", "com", "example", "appname", "plays", "SoundCore.kt")
MIN_MS, MAX_MS = int(B.MIN_S * 1000), int(B.MAX_S * 1000) + 50

failures = []


def check(ok, msg):
    if not ok:
        failures.append(msg)
    return ok


def js_read(manifest):
    """The web client's own readManifest over this manifest: {cues, refused, categories}."""
    script = ("const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');"
              "for(const f of ['plays-core.js','sound-core.js'])vm.runInThisContext(fs.readFileSync(path.join(process.argv[1],f),'utf8'),{filename:f});"
              "const S=vm.runInThisContext('SoundCore');let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{"
              "const m=S.readManifest(JSON.parse(d));"
              "process.stdout.write(JSON.stringify({cues:m.cues.map(c=>c.id),refused:m.refused,categories:m.categories.map(c=>c.id)}))})")
    p = subprocess.run(["node", "-e", script, os.path.join(ROOT, "js")],
                       input=json.dumps(manifest), capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(p.stderr[-400:])
    return json.loads(p.stdout)


def manifest_problems(m, files_dir=None):
    """Why a manifest may not ship; an empty list when it may."""
    out = []
    read = js_read(m)
    for r in read["refused"]:
        out.append(f"the web client refuses {r['id']}: {r['why']}")
    ids = [c.get("id") for c in m.get("cues", [])]
    if sorted(read["cues"]) != sorted(i for i in ids if i):
        out.append("the web client lists a different set of cues")
    total = 0
    sums = {}
    for c in m.get("cues", []):
        lic = c.get("license") or {}
        if lic.get("id") not in B.LICENSES or not B.http_url(lic.get("evidence")):
            out.append(f"{c.get('id')}: no license evidence")
        if not (isinstance(c.get("ms"), (int, float)) and MIN_MS <= c["ms"] <= MAX_MS):
            out.append(f"{c.get('id')}: {c.get('ms')} ms is outside {MIN_MS} to {MAX_MS}")
        if not str(c.get("file", "")).endswith(".m4a") and files_dir:
            out.append(f"{c.get('id')}: not an .m4a")
        if files_dir and not (isinstance(c.get("peak"), (int, float)) and c["peak"] <= 10 ** (B.DECODED_PEAK_DB / 20) + 0.001):
            out.append(f"{c.get('id')}: decoded peak {c.get('peak')} is over {B.DECODED_PEAK_DB} dBFS")
        total += int(c.get("bytes") or 0)
        sums[c.get("category")] = sums.get(c.get("category"), 0) + int(c.get("bytes") or 0)
        if files_dir:
            path = os.path.join(files_dir, c.get("file", ""))
            if not os.path.exists(path):
                out.append(f"{c.get('id')}: {c.get('file')} is missing")
            else:
                body = open(path, "rb").read()
                if len(body) != c.get("bytes") or hashlib.sha256(body).hexdigest() != c.get("sha256"):
                    out.append(f"{c.get('id')}: the file does not match its bytes and sha256")
    if total > B.PACK_BUDGET_BYTES:
        out.append(f"the pack is {total} bytes, over {B.PACK_BUDGET_BYTES}")
    for cat in m.get("categories", []):
        if cat.get("bytes") != sums.get(cat.get("id"), 0):
            out.append(f"category {cat.get('id')}: bytes {cat.get('bytes')} is not the sum of its cues")
    return out


def source_problems(spec):
    out = []
    cats = {c["id"] for c in spec.get("categories", [])}
    seen = set()
    for row in spec.get("sources", []):
        why = B.row_refusal(row)
        if why:
            out.append(f"source row {row.get('id') or row.get('commons_file') or row.get('member') or row.get('name')}: {why}")
            continue
        cid = B.cue_id_of(row)
        if row.get("category") not in cats:
            out.append(f"{cid}: no such category {row.get('category')}")
        if cid in seen:
            out.append(f"{cid}: a second row with this id")
        seen.add(cid)
        start, end = float(row.get("start") or 0), row.get("end")
        if end is not None and not (0 < float(end) - start <= B.MAX_S):
            out.append(f"{cid}: cuts {start} to {end} s")
    return out


def parser_keys(path, pattern):
    return set(re.findall(pattern, open(path).read()))


def main():
    args = sys.argv[1:]
    path = args[args.index("--manifest") + 1] if "--manifest" in args else (BUILT if os.path.exists(BUILT) else FIXTURE)
    built = os.path.abspath(path) != FIXTURE

    spec = json.load(open(B.SOURCES))
    for p in source_problems(spec):
        check(False, p)
    # The Worker publishes only these cues with an ear drama (PLAYS-DESIGN §11.5a): its list is the pack's.
    with open(os.path.join(ROOT, "worker", "src", "sound-pack.json")) as f:
        worker = json.load(f)
    check(worker["pack"] == spec["pack"] and worker["cues"] == sorted(B.cue_id_of(r) for r in spec["sources"]),
          "worker/src/sound-pack.json is not the pack's cue ids (catalog/editorial/sound_sources.json)")
    check(60 <= len(spec["sources"]) <= 120, f"{len(spec['sources'])} source rows, not 60 to 120")

    m = json.load(open(path))
    if built:
        for p in manifest_problems(m, os.path.dirname(path)):
            check(False, p)
        check(len(m["cues"]) >= 60, f"the built pack has {len(m['cues'])} cues, under 60")
    else:
        planted = {c["id"] for c in m["cues"] if c["id"].startswith("planted-")}
        probs = manifest_problems(m)
        for pid in sorted(planted):
            check(any(p.startswith(f"the web client refuses {pid}:") for p in probs), f"the fixture's {pid} was not refused")
        m = copy.deepcopy(m)
        m["cues"] = [c for c in m["cues"] if c["id"] not in planted]
        for cat in m["categories"]:
            cat["bytes"] = sum(c["bytes"] for c in m["cues"] if c["category"] == cat["id"])
        for p in manifest_problems(m):
            check(False, f"fixture: {p}")

    swift = parser_keys(SWIFT, r'\b(?:c|src|lic|json)\["(\w+)"\]')
    kotlin = parser_keys(KOTLIN, r'(?:str|obj)\((?:o|c|src|lic|root)\??, "(\w+)"\)') | parser_keys(KOTLIN, r'(?:o|c|root|row)\??\["(\w+)"\]') | parser_keys(KOTLIN, r'\?\.get\("(\w+)"\)')
    written = {"format", "pack", "built", "categories", "cues", "id", "title", "bytes", "category", "tags", "kind", "ms", "loop",
               "file", "sha256", "lufs", "peak", "source", "license", "name", "page", "maker", "url", "evidence", "checked"}
    for key in sorted(written):
        check(key in swift, f"Swift SoundBoard.readManifest does not read \"{key}\"")
        check(key in kotlin, f"Kotlin SoundCore.readManifest does not read \"{key}\"")
    for c in m["cues"][:1]:
        check(set(c) <= written and set(c["source"]) <= written and set(c["license"]) <= written,
              "the manifest carries a key the parity list does not name")

    sample = m["cues"][0]
    mutants = {
        "a cue with no license": lambda c: c.pop("license"),
        "a cue with no evidence": lambda c: c["license"].pop("evidence"),
        "a cue from a refused host": lambda c: c["source"].__setitem__("page", "https://freesound.org/people/x/sounds/1/"),
        "a cue under a CC-BY license": lambda c: c["license"].__setitem__("id", "CC-BY-4.0"),
    }
    for name, mutate in mutants.items():
        mm = copy.deepcopy(m)
        mutate(next(c for c in mm["cues"] if c["id"] == sample["id"]))
        check(bool(manifest_problems(mm)), f"mutant passed: {name}")
    big = copy.deepcopy(m)
    big["cues"][0]["bytes"] = B.PACK_BUDGET_BYTES + 1
    check(any("over" in p for p in manifest_problems(big)), "mutant passed: a pack over budget")
    row = copy.deepcopy(spec["sources"][0])
    row.pop("evidence")
    check(B.row_refusal(row) == "no evidence", "mutant passed: a source row with no evidence")
    row = copy.deepcopy(spec["sources"][0])
    row["license"] = "CC-BY-3.0"
    check(B.row_refusal(row) == "license CC-BY-3.0", "mutant passed: a CC-BY source row")
    row = copy.deepcopy(spec["sources"][0])
    row["url"] = "https://cdn.freesound.org/previews/1/1.mp3"
    check(B.row_refusal(row) == "refused host cdn.freesound.org", "mutant passed: a source row from a refused host")

    if failures:
        print(f"test_sound_pack: {len(failures)} failure(s) over {os.path.relpath(path, ROOT)}")
        for f in failures:
            print("  " + f)
        return 1
    print(f"test_sound_pack: ok ({len(spec['sources'])} source rows; {len(m['cues'])} cues in {os.path.relpath(path, ROOT)}; "
          f"Swift and Kotlin read every key; 8 mutants refused)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
