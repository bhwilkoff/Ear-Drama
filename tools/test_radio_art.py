#!/usr/bin/env python3
"""The rendered radios' record (RADIOS-DESIGN §2.9, §9.2; R7b).

    python3 tools/test_radio_art.py                  # the check (offline: art/radios/render/index.json, materials.json)
    python3 tools/test_radio_art.py --release        # also every file's digest on the release, via gh
    python3 tools/test_radio_art.py --control missing-knob|offset|non-cc0   # each must fail

Proves: every radio in design-radios.json's `set` is rendered, and has every layer §2.9 names (body, dial ground
unlit and lit, a glass where the set has one, a glow where it has a pilot lamp, and a sprite for every knob, wheel
and toggle) at each width in WebP and PNG, its
WebP set at 1440 inside 450 KB and all radios at all widths inside 12 MB, each live layer centered on its control's
`at` within 1 unit, every box inside the viewBox; every file's bytes and SHA-256 match the copy on disk when one is
there (tools/fetch_radio_art.py) and the release with --release; the render scripts name only scans listed in
tools/radio_render/materials.json, and each listed scan is CC0 (fonts OFL). The Apple apps' bundled copy
(apple/Resources/RadioArt, R7d) holds exactly the index's WebP files at APPLE_WIDTHS, byte for byte, so a new release
in the index fails here until `tools/fetch_radio_art.py apple/Resources/RadioArt --widths 2160` is run again.
    python3 tools/test_radio_art.py --control apple-stale   # a bundled sprite that differs from the index must fail
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAYERS = ["body", "dial-unlit", "dial-lit"]
LIVE_KINDS = {"knob", "thumbwheel", "toggle"}
BUDGET_1440 = 450_000
BUDGET_ALL = 12_000_000
APPLE_DIR = "apple/Resources/RadioArt"
APPLE_WIDTHS = ["2160"]
APPLE_BUDGET = 2_500_000


def main():
    args = sys.argv[1:]
    control = args[args.index("--control") + 1] if "--control" in args else None
    data = json.load(open(os.path.join(ROOT, "design-radios.json")))
    mats = json.load(open(os.path.join(ROOT, "tools/radio_render/materials.json")))
    idx_path = os.path.join(ROOT, "art/radios/render/index.json")
    idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {"radios": {}, "files": []}
    if control == "missing-knob":
        lay = idx["radios"]["cathedral"]
        lay["layers"] = [L for L in lay["layers"] if L["id"] != "knob-tune"]
    elif control == "offset":
        for L in idx["radios"]["cathedral"]["layers"]:
            if L["id"] == "knob-tone":
                L["box"][0] += 2
                L["pivot"][0] += 2
    elif control == "non-cc0":
        mats["textures"]["walnut"]["license"] = "CC-BY-4.0"
    elif control == "apple-stale":
        pass
    elif control:
        sys.exit(f"unknown control {control}")

    fails = []
    # the scans and fonts
    for key, t in list(mats["textures"].items()) + [("hdri", mats["hdri"])]:
        if t.get("license") != "CC0-1.0":
            fails.append(f"materials.json {key} ({t.get('asset')}) is {t.get('license')!r}, not CC0-1.0")
        if not re.fullmatch(r"[a-z0-9_]+", t.get("asset", "")):
            fails.append(f"materials.json {key}: asset id {t.get('asset')!r}")
    for key, f in mats.get("fonts", {}).items():
        if f.get("license") != "OFL-1.1" or not os.path.exists(os.path.join(ROOT, "tools/radio_render", f["file"])):
            fails.append(f"materials.json font {key}: not an OFL file in the repo")
    src = "\n".join(open(p).read() for p in sorted(glob.glob(os.path.join(ROOT, "tools/radio_render/*.py"))))
    named = set(re.findall(r'"(\w+)_(?:diff|nor_gl|rough)\.jpg"', src))
    named |= set(re.findall(r'lacquered\([^\n]*?tex, "(\w+)", mask', src))
    named |= set(re.findall(r'lambda [^\n]*lacquered\(n, F, tex, "(\w+)"', src))
    for key in sorted(named):
        if key not in mats["textures"]:
            fails.append(f"a render script names the scan {key!r}, which materials.json does not list")
    if "studio.hdr" in src and "hdri" not in mats:
        fails.append("a render script loads the HDRI, which materials.json does not list")
    if not named:
        fails.append("found no scan names in the render scripts (the check itself is broken)")

    # the published layer set
    files = {f["path"]: f for f in idx.get("files", [])}
    total_all = 0
    for rid in data["set"]:
        if rid not in idx.get("radios", {}):
            fails.append(f"{rid}: no published renders in art/radios/render/index.json")
    for rid, lay in idx.get("radios", {}).items():
        if rid not in data["set"]:
            fails.append(f"{rid}: rendered but not in design-radios.json's set")
            continue
        R = data["radios"][rid]
        W, H = R["viewBox"]
        by = {L["id"]: L for L in lay["layers"]}
        want = LAYERS + [f"knob-{c['id']}" for c in R["controls"] if c["kind"] in LIVE_KINDS]
        if any(l["kind"] == "lamp" for l in R["layers"]):
            want.append("glow")
        if any(l["kind"] == "glass" and l["id"] in ("glass", "ring-glass") for l in R["layers"]):
            want.append("glass")
        for lid in want:
            if lid not in by:
                fails.append(f"{rid}: no {lid} layer")
        for L in lay["layers"]:
            x, y, w, h = L["box"]
            if x < -1 or y < -1 or x + w > W + 1 or y + h > H + 1:
                fails.append(f"{rid} {L['id']}: box {L['box']} leaves the viewBox {W} x {H}")
            if L.get("role") == "knob":
                c = next((c for c in R["controls"] if c["id"] == L.get("control")), None)
                if not c:
                    fails.append(f"{rid} {L['id']}: names no control")
                    continue
                cx, cy = x + w / 2, y + h / 2
                if abs(cx - c["at"][0]) > 1 or abs(cy - c["at"][1]) > 1:
                    fails.append(f"{rid} {L['id']}: centered at ({cx:.1f}, {cy:.1f}), its control at {c['at']}")
                px, py = L.get("pivot", [None, None])
                if px is None or abs(px - c["at"][0]) > 1 or abs(py - c["at"][1]) > 1:
                    fails.append(f"{rid} {L['id']}: pivot {L.get('pivot')} is not its control's {c['at']}")
            for wd in lay["widths"]:
                for ext in lay["formats"]:
                    if f"{rid}/{wd}/{L['file']}.{ext}" not in files:
                        fails.append(f"{rid}: no {wd}/{L['file']}.{ext} in the index's files")
        w1440 = sum(f["bytes"] for p, f in files.items() if p.startswith(f"{rid}/1440/") and p.endswith(".webp"))
        if w1440 > BUDGET_1440:
            fails.append(f"{rid}: WebP layers at 1440 are {w1440} bytes, over {BUDGET_1440}")
        total_all += sum(f["bytes"] for p, f in files.items() if p.startswith(f"{rid}/") and p.endswith(".webp"))
        print(f"  {rid}: {len(lay['layers'])} layers x {len(lay['widths'])} widths x {len(lay['formats'])} formats; WebP at 1440 {w1440} bytes")
    if total_all > BUDGET_ALL:
        fails.append(f"all radios' WebP at every width: {total_all} bytes, over {BUDGET_ALL}")
    checked = 0
    for p, f in files.items():
        local = os.path.join(ROOT, "art/radios/render", p)
        if os.path.exists(local):
            blob = open(local, "rb").read()
            checked += 1
            if len(blob) != f["bytes"] or hashlib.sha256(blob).hexdigest() != f["sha256"]:
                fails.append(f"{p}: the copy on disk differs from the index")
    # the Apple bundle's copy (R7d): exactly the index's WebP at APPLE_WIDTHS, nothing else, inside its budget
    apple_root = os.path.join(ROOT, APPLE_DIR)
    if idx.get("radios"):
        want = {p: f for p, f in files.items() if p.endswith(".webp") and p.split("/")[1] in APPLE_WIDTHS}
        have = sorted(os.path.relpath(x, apple_root) for x in glob.glob(os.path.join(apple_root, "**", "*.*"), recursive=True))
        for p in have:
            if p not in want:
                fails.append(f"{APPLE_DIR}/{p}: not in the index at {APPLE_WIDTHS}")
        apple_bytes = 0
        for p, f in sorted(want.items()):
            local = os.path.join(apple_root, p)
            if not os.path.exists(local):
                fails.append(f"{APPLE_DIR}/{p}: missing (run tools/fetch_radio_art.py {APPLE_DIR} --widths {','.join(APPLE_WIDTHS)})")
                continue
            blob = open(local, "rb").read()
            if control == "apple-stale" and p == sorted(want)[0]:
                blob = blob + b"\0"
            apple_bytes += len(blob)
            if len(blob) != f["bytes"] or hashlib.sha256(blob).hexdigest() != f["sha256"]:
                fails.append(f"{APPLE_DIR}/{p}: differs from the index")
        if apple_bytes > APPLE_BUDGET:
            fails.append(f"{APPLE_DIR}: {apple_bytes} bytes, over {APPLE_BUDGET}")
        print(f"  Apple bundle: {len(have)} files, {apple_bytes} bytes at {APPLE_WIDTHS}")
    if "--release" in args and idx.get("release"):
        r = subprocess.run(["gh", "api", f"repos/bhwilkoff/Ear-Drama/releases/tags/{idx['release']}"], capture_output=True, text=True)
        assets = {a["name"]: a for a in json.loads(r.stdout).get("assets", [])} if r.returncode == 0 else {}
        if not assets:
            fails.append(f"release {idx['release']}: not readable")
        for p, f in files.items():
            a = assets.get(f["asset"])
            if not a or a["size"] != f["bytes"] or a.get("digest") != "sha256:" + f["sha256"]:
                fails.append(f"{f['asset']}: the release does not hold it as the index says")
        print(f"  release {idx['release']}: {len(files)} files compared")

    if fails:
        for f in fails[:30]:
            print("FAIL", f)
        print(f"FAIL: {len(fails)} radio-art problems{f' (control: {control})' if control else ''}")
        return 1
    print(f"PASS: radio art: {len(idx.get('radios', {}))} rendered radio(s), {len(files)} files, {checked} checked on disk; scans CC0, fonts OFL")
    return 0


if __name__ == "__main__":
    sys.exit(main())
