"""Render one period radio's museum frame and layered sprites (RADIOS-DESIGN §2.9). CI only, never on the Mac:

  blender -b --factory-startup -noaudio --python-exit-code 1 --python render_radio.py -- \
      --radio cathedral --tex DIR --fonts DIR --out DIR --pass museum|body|parts [--w 2160] [--samples 128]

  museum   the whole set on a grey sweep, unpowered, with a sample scale printed (never shipped)
  body     everything fixed on transparency, every live part out, its contact shadow in alpha
  parts    escutcheon, each knob, dial ground unlit and lit, glass, and the two halves of the glow

Every pass uses the same camera, light and seed, so the layers stack into the museum frame. Each writes
<layer>.png at the pass width and layout-<pass>.json: each layer's box in viewBox units and pixels.
"""
import argparse
import importlib
import json
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import radio_common as R  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--radio", default="cathedral")
ap.add_argument("--tex", required=True)
ap.add_argument("--fonts", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--pass", dest="pass_", required=True, choices=["museum", "body", "parts"])
ap.add_argument("--w", type=int, default=2160)
ap.add_argument("--samples", type=int, default=128)
A = ap.parse_args(argv)
os.makedirs(A.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
model = importlib.import_module(A.radio)
try:
    design = importlib.import_module(f"{A.radio}_design")
except ModuleNotFoundError:
    design = model   # the six after the cathedral read their fronts from design-radios.json (radio_kit.Spec)

F = R.Frame(design.VIEW, design.GROUND_V, model.YM)
# the museum frame is for reading beside a photograph, never shipped: 1400 px is plenty
W = min(A.w, 1400) if A.pass_ == "museum" else A.w
H = round(W * F.H / F.W)
R.render_settings(A.samples)
cam = R.camera(F, W, H)
work = os.path.join(A.out, "_work")
os.makedirs(work, exist_ok=True)
M = model.build(F, A.tex, A.fonts, work)
sweep = R.studio(F, os.path.join(A.tex, "studio.hdr"), (design.GROUND_V - getattr(model, "AIM_V", 560)) * R.S)
px = W / F.W   # pixels per viewBox unit


def renderables():
    return [o for o in sc.objects if o.type in ("MESH", "CURVE", "FONT") and o is not sweep and not o.get("cutter")]


def show(visible, prints=False):
    vis = set(visible)
    for o in renderables():
        if o in M["prints"]:
            o.hide_render = not prints
            o.visible_camera = True
        else:
            o.hide_render = False
            o.visible_camera = o in vis


def box_px(box):
    """A viewBox box snapped outward to whole pixels, on a 3-pixel grid at 2160 so 1440 and 720 stay whole."""
    g = 3 if W % 3 == 0 else 1
    u0, v0, u1, v1 = box
    x0 = max(0, int(math.floor(u0 * px / g)) * g)
    y0 = max(0, int(math.floor(v0 * px / g)) * g)
    x1 = min(W, int(math.ceil(u1 * px / g)) * g)
    y1 = min(H, int(math.ceil(v1 * px / g)) * g)
    return x0, y0, x1, y1


layout = {"radio": A.radio, "view": list(design.VIEW), "width": W, "height": H, "layers": []}


def shoot(name, box=None, extra=None):
    r = sc.render
    if box:
        x0, y0, x1, y1 = box_px(box)
        r.use_border = True
        r.use_crop_to_border = True
        r.border_min_x, r.border_max_x = x0 / W, x1 / W
        r.border_min_y, r.border_max_y = 1 - y1 / H, 1 - y0 / H
    else:
        x0, y0, x1, y1 = 0, 0, W, H
        r.use_border = False
    path = os.path.join(A.out, name + ".png")
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    bpy.data.images.remove(img)
    if (w, h) != (x1 - x0, y1 - y0):
        print(f"note: {name} came out {w}x{h}, asked {x1 - x0}x{y1 - y0}", flush=True)
        x1, y1 = x0 + w, y0 + h
    e = {"id": name, "px": [x0, y0, x1 - x0, y1 - y0],
         "box": [round(x0 / px, 3), round(y0 / px, 3), round((x1 - x0) / px, 3), round((y1 - y0) / px, 3)]}
    e.update(extra or {})
    layout["layers"].append(e)
    print("wrote", path, e, flush=True)


if A.pass_ == "museum":
    sc.render.film_transparent = False
    sweep.is_shadow_catcher = False
    show([o for o in renderables()], prints=True)
    shoot("museum")
elif A.pass_ == "body":
    sc.render.film_transparent = True
    sweep.is_shadow_catcher = True
    show(M["fixed"])
    shoot("body")
else:
    sc.render.film_transparent = True
    sweep.is_shadow_catcher = False
    sweep.visible_camera = False
    if M.get("esc"):
        show(M["esc"])
        shoot("esc", M["boxes"]["esc"])
    for kid, k in M["knobs"].items():
        u, v = F.uv(k["center"])
        r = k["r"] + k.get("pad", 8)
        show(k["objects"])
        # a knob's sprite turns, so nothing fixed may shade it: the escutcheon's rim over the tuning knob's skirt
        # printed a black band that would have turned with the knob
        others = [o for o in renderables() if o not in k["objects"] and o.visible_shadow]
        for o in others:
            o.visible_shadow = False
        shoot(f"knob-{kid}", (u - r, v - r, u + r, v + r), {"control": kid, "pivot": [round(u, 3), round(v, 3)]})
        for o in others:
            o.visible_shadow = True
    show([M["dial"]])
    unlit, lit = M["dial_mats"]
    lamp = M.get("lamp", True)
    dx = {"shape": M["dial_shape"]} if M.get("dial_shape") else None
    shoot("dial-unlit", M["boxes"]["dial"], dx)
    if lamp:
        M["dial"].data.materials[0] = lit
        shoot("dial-lit", M["boxes"]["dial"], dx)
        M["dial"].data.materials[0] = unlit
    else:
        # a set with no pilot lamp (the battery set, the transistor): the lit ground is the unlit one, so every
        # client stacks all seven the same way
        import shutil
        shutil.copy(os.path.join(A.out, "dial-unlit.png"), os.path.join(A.out, "dial-lit.png"))
        layout["layers"].append(dict(layout["layers"][-1], id="dial-lit"))
    sc.cycles.film_transparent_glass = True
    sc.cycles.film_transparent_roughness = 0.12
    # the glass alone in the scene, so its transmission sees the backdrop (transparent) and only its reflections
    # and dust remain; a camera-invisible dial would still show through it
    if M.get("glass"):
        keep = {M["glass"]}
        hidden = [o for o in renderables() if o not in keep and not o.hide_render]
        for o in hidden:
            o.hide_render = True
        M["glass"].visible_camera = True
        shoot("glass", M["boxes"]["glass"])
        for o in hidden:
            o.hide_render = False
    sc.cycles.film_transparent_glass = False
    # the glow: the lit dial's light on the escutcheon and the face, as the difference of two frames
    if lamp:
        sc.render.film_transparent = False
        show(M["fixed"] + M.get("esc", []))
        shoot("glow-off", M["boxes"]["glow"])
        M["dial"].data.materials[0] = lit
        shoot("glow-on", M["boxes"]["glow"])
        M["dial"].data.materials[0] = unlit

with open(os.path.join(A.out, f"layout-{A.pass_}.json"), "w") as f:
    json.dump(layout, f, indent=1)
print("done", flush=True)
