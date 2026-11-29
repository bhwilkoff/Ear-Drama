#!/usr/bin/env python3
"""Package one radio's rendered layers for publishing (RADIOS-DESIGN §2.9). Runs in CI after the render jobs.

    python3 tools/radio_render/package_art.py RENDER_DIR OUT_DIR --radio cathedral

RENDER_DIR holds render_radio.py's PNGs at the render width (2160) and its layout-*.json. Writes:

  OUT_DIR/<radio>/<width>/<layer>.webp|png   every layer at 2160, 1440 and 720 px (PNG is Apple's fallback)
  OUT_DIR/<radio>/layout.json                 each layer's box in viewBox units, its role, draw order and blend
  OUT_DIR/manifest-<radio>.json               every file's release asset name, bytes and SHA-256, and the budget
  OUT_DIR/qa/museum.png                       the museum frame (read beside the reference; never published)

The glow is the lit frame less the unlit one, so it adds only the lamp's light. WebP quality steps down from 86
until the 1440 set is inside the 450 KB budget; the run fails if quality 60 still is not.
"""
import argparse
import hashlib
import io
import json
import os
import shutil

import numpy as np
from PIL import Image

WIDTHS = (2160, 1440, 720)
BUDGET_1440 = 450_000
ORDER = ["body", "dial-unlit", "dial-lit", "glass", "esc", "glow", "knob-*"]


def role(lid):
    return "knob" if lid.startswith("knob-") else lid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("render")
    ap.add_argument("out")
    ap.add_argument("--radio", required=True)
    A = ap.parse_args()
    lay = {}
    for name in sorted(os.listdir(A.render)):
        if name.startswith("layout-") and name.endswith(".json"):
            part = json.load(open(os.path.join(A.render, name)))
            lay.setdefault("meta", part)
            for e in part["layers"]:
                lay[e["id"]] = e
    meta = lay.pop("meta")
    W = meta["width"]
    assert W == WIDTHS[0], f"render width {W}, wanted {WIDTHS[0]}"
    os.makedirs(os.path.join(A.out, "qa"), exist_ok=True)
    if "museum" in lay:
        shutil.copy(os.path.join(A.render, "museum.png"), os.path.join(A.out, "qa", "museum.png"))
        lay.pop("museum")

    imgs = {}
    for lid, e in lay.items():
        if lid in ("glow-off", "glow-on"):
            continue
        imgs[lid] = Image.open(os.path.join(A.render, lid + ".png")).convert("RGBA")
    has_glow = "glow-on" in lay   # a set with no pilot lamp has no glow
    if has_glow:
        off = np.asarray(Image.open(os.path.join(A.render, "glow-off.png")).convert("RGB")).astype(np.float32)
        on = np.asarray(Image.open(os.path.join(A.render, "glow-on.png")).convert("RGB")).astype(np.float32)
        g = np.clip(on - off, 0, 255)
        g[g < 2.5] = 0
    # inside the dial's window the glow frame saw the cabinet behind the (hidden) dial: that light belongs to the
    # dial-lit layer, so the glow keeps only what falls outside the window (the dial ground less its 9-unit lip)
    if has_glow and "dial-unlit" in lay:
        pxu = W / meta["view"][0]
        gx, gy = lay["glow-on"]["px"][:2]
        dx, dy, dw, dh = lay["dial-unlit"]["px"]
        lip = int(round(11 * pxu))
        if lay["dial-unlit"].get("shape") == "round":
            yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]]
            cx, cy = dx - gx + dw / 2, dy - gy + dh / 2
            g[np.hypot((xx - cx) / (dw / 2 - lip), (yy - cy) / (dh / 2 - lip)) < 1] = 0
        else:
            g[max(0, dy - gy + lip):max(0, dy - gy + dh - lip), max(0, dx - gx + lip):max(0, dx - gx + dw - lip)] = 0
    if has_glow:
        imgs["glow"] = Image.fromarray(g.astype(np.uint8), "RGB").convert("RGBA")
        lay["glow"] = dict(lay["glow-on"], id="glow")
    # The glass renders over the studio's backdrop (its dust and smudges are too rough for Cycles' transparent-glass
    # film), so keep what glass adds, its reflections: the frame less its own median veil, drawn `screen`.
    if "glass" in imgs:
        ga = np.asarray(imgs["glass"]).astype(np.float32)
        rgb, al = ga[..., :3], ga[..., 3:] / 255
        seen = rgb[al[..., 0] > 0.9]
        veil = np.median(seen, axis=0) if len(seen) else np.zeros(3, np.float32)
        refl = np.clip((rgb - veil) * 1.4, 0, 255) * al
        imgs["glass"] = Image.fromarray(refl.astype(np.uint8), "RGB").convert("RGBA")
    for k in ("glow-off", "glow-on"):
        lay.pop(k, None)

    # The body's shadow catcher also darkens the whole floor around the set (a broad haze up to ~40% that would print
    # as a grey band under the radio). Keep only the contact shadow: under the set's foot, inside its width, feathered
    # out over 40 px at 2160, and lift the haze floor out of it.
    if "body" in imgs:
        a = np.asarray(imgs["body"]).copy()
        al = a[..., 3].astype(np.float32)
        solid = al >= 250
        cols = np.nonzero(solid.any(0))[0]
        foot = int(np.nonzero(solid[:, (cols[0] + cols[-1]) // 2])[0].max()) + 1
        rows = np.arange(al.shape[0], dtype=np.float32)[:, None]
        xs = np.arange(al.shape[1], dtype=np.float32)[None, :]
        below = np.clip(1 - (rows - foot) / 40.0, 0, 1) * (rows >= foot - 2)
        inside = np.clip(1 - np.maximum(cols[0] - xs, xs - cols[-1]) / 20.0, 0, 1)
        shadow = np.clip((al - 45) / (230 - 45), 0, 1) * below * inside * 210
        a[..., 3] = np.where(solid, al, np.minimum(al, shadow)).astype(np.uint8)
        imgs["body"] = Image.fromarray(a, "RGBA")

    # every layer but a knob is cut to what it paints (alpha, or light for the glow), on the 3-pixel grid that keeps
    # 1440 and 720 whole, so no transparent margin reaches the radio's window (RADIOS-DESIGN §1.1, drawn whole)
    for lid in list(imgs):
        if role(lid) == "knob":
            continue
        a = np.asarray(imgs[lid])
        m = (a[..., :3].max(-1) > 3) if lid in ("glow", "glass") else (a[..., 3] > 3)
        ys, xs = np.nonzero(m)
        if not len(xs):
            raise SystemExit(f"{lid}: paints nothing")
        x0, y0, w0, h0 = lay[lid]["px"]
        gx = lambda v, up: int((np.ceil if up else np.floor)((v + x0) / 3) * 3 - x0)
        gy = lambda v, up: int((np.ceil if up else np.floor)((v + y0) / 3) * 3 - y0)
        c0, r0 = max(0, gx(xs.min() - 6, False)), max(0, gy(ys.min() - 6, False))
        c1, r1 = min(w0, gx(xs.max() + 7, True)), min(h0, gy(ys.max() + 7, True))
        imgs[lid] = imgs[lid].crop((c0, r0, c1, r1))
        px = W / meta["view"][0]
        nx, ny, nw, nh = x0 + c0, y0 + r0, c1 - c0, r1 - r0
        lay[lid] = dict(lay[lid], px=[nx, ny, nw, nh], box=[round(nx / px, 3), round(ny / px, 3), round(nw / px, 3), round(nh / px, 3)])

    def order_key(lid):
        r = role(lid)
        return (ORDER.index("knob-*") if r == "knob" else ORDER.index(lid), lid)

    ids = sorted(imgs, key=order_key)
    layers = []
    for lid in ids:
        e = lay[lid]
        x, y, w, h = e["px"]
        L = {"id": lid, "role": role(lid), "file": lid, "box": e["box"],
             "px": {str(wd): [round(w * wd / W), round(h * wd / W)] for wd in WIDTHS}}
        if lid in ("glow", "glass"):
            L["blend"] = "screen"
        if role(lid) == "knob":
            L["control"] = e["control"]
            L["pivot"] = e["pivot"]
        layers.append(L)

    def resized(im, wd):
        if wd == W:
            return im
        size = (round(im.width * wd / W), round(im.height * wd / W))
        return im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")

    def encode(q):
        out = {}
        for wd in WIDTHS:
            for lid in ids:
                im = resized(imgs[lid], wd)
                b = io.BytesIO()
                if lid in ("glow", "glass"):
                    im.convert("RGB").save(b, "WEBP", quality=q, method=6)
                else:
                    im.save(b, "WEBP", quality=q, alpha_quality=90, method=6, exact=False)
                out[(wd, lid, "webp")] = b.getvalue()
        return out

    q = 86
    while True:
        webp = encode(q)
        total = sum(len(v) for (wd, _, _), v in webp.items() if wd == 1440)
        print(f"webp q{q}: 1440 set {total} bytes")
        if total <= BUDGET_1440 or q <= 60:
            break
        q -= 4
    if total > BUDGET_1440:
        raise SystemExit(f"1440 set {total} bytes over the {BUDGET_1440} budget even at q{q}")

    files = []
    rdir = os.path.join(A.out, A.radio)
    for wd in WIDTHS:
        os.makedirs(os.path.join(rdir, str(wd)), exist_ok=True)
        for lid in ids:
            blobs = {"webp": webp[(wd, lid, "webp")]}
            b = io.BytesIO()
            im = resized(imgs[lid], wd)
            (im.convert("RGB") if lid in ("glow", "glass") else im).save(b, "PNG", optimize=True)
            blobs["png"] = b.getvalue()
            for ext, blob in blobs.items():
                rel = f"{A.radio}/{wd}/{lid}.{ext}"
                with open(os.path.join(A.out, rel), "wb") as f:
                    f.write(blob)
                files.append({"path": rel, "asset": rel.replace("/", "-"), "bytes": len(blob),
                              "sha256": hashlib.sha256(blob).hexdigest()})
    layout = {"v": 1, "radio": A.radio, "view": meta["view"], "widths": list(WIDTHS), "formats": ["webp", "png"],
              "layers": layers}
    with open(os.path.join(rdir, "layout.json"), "w") as f:
        json.dump(layout, f, indent=1)
    sums = {f"{ext}@{wd}": sum(x["bytes"] for x in files if x["path"].endswith(ext) and f"/{wd}/" in x["path"])
            for wd in WIDTHS for ext in ("webp", "png")}
    manifest = {"v": 1, "radio": A.radio, "webpQuality": q, "budget": {"webp@1440": BUDGET_1440}, "totals": sums,
                "files": files}
    with open(os.path.join(A.out, f"manifest-{A.radio}.json"), "w") as f:
        json.dump(manifest, f, indent=1)
    print(json.dumps(sums, indent=1))


if __name__ == "__main__":
    main()
