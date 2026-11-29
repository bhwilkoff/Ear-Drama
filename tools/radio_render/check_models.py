#!/usr/bin/env python3
"""Build every radio's model against a stand-in for Blender, off the render job (RADIOS-DESIGN §2.9, R7c).

    python3 tools/radio_render/check_models.py [radio ...]      # needs numpy; run from the repo root

A CI render costs minutes before a Python mistake shows. This runs each model's build() with `bpy`, `bmesh` and
`mathutils` replaced by an object that accepts anything, so the plain-Python and numpy parts run for real: the wear
mask is painted, the molded front's height field is computed, design-radios.json is read. It then checks what the
driver and tools/test_radio_art.py will ask of the render: a sprite for every knob, wheel and toggle, each one's
center projecting onto its control's `at`, and every crop box inside the viewBox. It cannot check Blender's API.
"""
import importlib
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


class Fake:
    def __init__(self, *a, **k):
        pass

    def __getattr__(self, n):
        if n.startswith("__"):
            raise AttributeError(n)
        return Fake if n == "BMVert" else Fake()

    def __call__(self, *a, **k):
        return Fake()

    def __getitem__(self, k):
        return Fake()

    def __setitem__(self, k, v):
        pass

    def __iter__(self):
        return iter([Fake(), Fake(), Fake()])

    def __len__(self):
        return 3

    def _n(self, *a):
        return 0.5

    __mul__ = __rmul__ = __imul__ = __add__ = __radd__ = __sub__ = __rsub__ = __truediv__ = __rtruediv__ = __neg__ = _n

    def __float__(self):
        return 0.5


def main():
    for n in ("bpy", "bmesh", "mathutils"):
        sys.modules[n] = Fake()
    sys.path.insert(0, HERE)
    import radio_common as R

    data = json.load(open(os.path.join(ROOT, "design-radios.json")))
    fails = 0
    for rid in sys.argv[1:] or data["set"]:
        t = time.time()
        model = importlib.import_module(rid)
        try:
            design = importlib.import_module(rid + "_design")
        except ModuleNotFoundError:
            design = model
        F = R.Frame(design.VIEW, design.GROUND_V, model.YM)
        M = model.build(F, "tex", "fonts", "work")
        W, H = design.VIEW
        spec = data["radios"][rid]
        bad = [k for k in ("fixed", "knobs", "dial", "dial_mats", "prints", "boxes") if k not in M]
        bad += [f"box {k} {b}" for k, b in M["boxes"].items() if not (0 <= b[0] < b[2] <= W and 0 <= b[1] < b[3] <= H)]
        live = sorted(c["id"] for c in spec["controls"] if c["kind"] in ("knob", "thumbwheel", "toggle"))
        if live != sorted(M["knobs"]):
            bad.append(f"live controls {live}, sprites {sorted(M['knobs'])}")
        for kid, k in M["knobs"].items():
            u, v = F.uv(k["center"])
            at = next(c for c in spec["controls"] if c["id"] == kid)["at"]
            r = k["r"] + k.get("pad", 8)
            if abs(u - at[0]) > 0.01 or abs(v - at[1]) > 0.01:
                bad.append(f"{kid} projects to ({u:.2f}, {v:.2f}), its control is at {at}")
            if u - r < 0 or v - r < 0 or u + r > W or v + r > H:
                bad.append(f"{kid}: its sprite leaves the viewBox")
        fails += len(bad)
        print(f"{'FAIL' if bad else 'ok'} {rid}: {len(M['fixed'])} fixed parts, {len(M['knobs'])} live, {time.time() - t:.1f} s", *bad, sep="\n  " if bad else " ")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
