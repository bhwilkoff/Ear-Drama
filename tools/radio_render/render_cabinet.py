"""Path-traced cathedral radio cabinet, built by script (R7a spike, RADIOS-DESIGN §2.9).

Runs inside Blender 4.2 LTS in CI only (never on the owner's Mac):
  blender -b --factory-startup -noaudio --python render_cabinet.py -- \
      --tex DIR --out DIR [--samples 96] [--w 880] [--h 1000]

Writes:
  museum.png        the whole set on a grey sweep, lit like a museum record
  sprite_body.png   the cabinet alone on transparency with its contact shadow (knobs out)
  sprite_knob.png   one knob alone on transparency (a live layer the client turns)

An original period form: no maker, badge, model or lettering. Wear is authored
in the shaders (rubbed edges, grime in recesses, lacquer crazing, smudges, sun
fade) from fixed seeds, so every run is identical.
"""
import argparse
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--tex", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--samples", type=int, default=96)
ap.add_argument("--w", type=int, default=880)
ap.add_argument("--h", type=int, default=1000)
A = ap.parse_args(argv)
os.makedirs(A.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- geometry

W = 0.40          # cabinet width (m)
SIDE = 0.235      # height of the straight sides above the plinth
ARCH = 0.215      # rise of the arch
DEPTH = 0.24
PLINTH = 0.026


def arch_profile(w, side, rise, n=48, z0=0.0):
    """Closed outline (x, z) of a rounded cathedral arch, counter-clockwise."""
    pts = [(-w / 2, z0), (w / 2, z0), (w / 2, z0 + side)]
    for i in range(1, n):
        t = i / n * math.pi
        x = math.cos(t) * w / 2
        # a slightly pointed, shouldered arch: superellipse in z
        s = math.sin(t)
        z = z0 + side + rise * (s ** 0.82)
        pts.append((x, z))
    pts.append((-w / 2, z0 + side))
    return pts


def prism(name, outline, y_front, depth):
    """Extrude a closed (x, z) outline back from y_front by depth."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y_front, z)) for x, z in outline]
    f = bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=[f])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def bevel(ob, width, segs=4, angle=35):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = False
    return m


def smooth(ob):
    for p in ob.data.polygons:
        p.use_smooth = True
    try:
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
        ob.select_set(False)
    except Exception:
        pass


def offset_outline(outline, d):
    """Shrink a convex-ish outline toward its centroid by d (good enough for these shapes)."""
    cx = sum(p[0] for p in outline) / len(outline)
    cz = sum(p[1] for p in outline) / len(outline)
    out = []
    for x, z in outline:
        vx, vz = x - cx, z - cz
        L = math.hypot(vx, vz) or 1
        out.append((x - vx / L * d, z - vz / L * d))
    return out


def ring(name, outer, inner, y, thick):
    """A flat annulus between two equal-length outlines, given thickness by Solidify."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vo = [bm.verts.new((x, y, z)) for x, z in outer]
    vi = [bm.verts.new((x, y, z)) for x, z in inner]
    n = len(vo)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([vo[i], vo[j], vi[j], vi[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    s = ob.modifiers.new("solid", "SOLIDIFY")
    s.thickness = thick
    s.offset = 0.0
    return ob


def resample(outline, n):
    """Resample a closed polyline to n points evenly by length."""
    segs = []
    tot = 0
    for i in range(len(outline)):
        a, b = outline[i], outline[(i + 1) % len(outline)]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        segs.append((a, b, L))
        tot += L
    out, acc, k = [], 0, 0
    for i in range(n):
        target = tot * i / n
        while acc + segs[k][2] < target:
            acc += segs[k][2]
            k += 1
        a, b, L = segs[k]
        t = (target - acc) / L if L else 0
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


yF = -DEPTH / 2  # front plane of the cabinet

body = prism("body", arch_profile(W, SIDE, ARCH, z0=PLINTH), yF, DEPTH)
bevel(body, 0.012, 5)
smooth(body)

plinth = prism("plinth", [(-W / 2 - 0.012, 0), (W / 2 + 0.012, 0), (W / 2 + 0.012, PLINTH),
                          (-W / 2 - 0.012, PLINTH)], yF - 0.012, DEPTH + 0.02)
bevel(plinth, 0.007, 4)
smooth(plinth)

# the raised grille panel: the arch's upper part, standing 9 mm proud
gw, gz0 = W - 0.086, PLINTH + 0.150
grille_outline = arch_profile(gw, SIDE - 0.150 - 0.02, ARCH - 0.040, n=40, z0=gz0)
panel = prism("grille_panel", grille_outline, yF - 0.009, 0.010)
bevel(panel, 0.004, 3)

# gothic slots cut through the panel
cutters = bpy.data.collections.new("cutters")
scene.collection.children.link(cutters)


def gothic_slot(cx, z0, w, h, n=10):
    """A lancet: straight sides, then two curves meeting in a point."""
    pts = [(cx - w / 2, z0), (cx + w / 2, z0), (cx + w / 2, z0 + h)]
    for i in range(1, n):
        f = i / n
        pts.append((cx + w / 2 * (1 - f), z0 + h + w * 0.95 * math.sin(math.pi / 2 * f)))
    pts.append((cx, z0 + h + w * 0.95))
    for i in range(n - 1, 0, -1):
        f = i / n
        pts.append((cx - w / 2 * (1 - f), z0 + h + w * 0.95 * math.sin(math.pi / 2 * f)))
    pts.append((cx - w / 2, z0 + h))
    return pts


slot_specs = [(-0.105, 0.055, 0.020, 0.075), (-0.063, 0.048, 0.022, 0.12), (-0.021, 0.040, 0.024, 0.15),
              (0.021, 0.040, 0.024, 0.15), (0.063, 0.048, 0.022, 0.12), (0.105, 0.055, 0.020, 0.075)]
for i, (cx, dz, w, h) in enumerate(slot_specs):
    c = prism(f"slot{i}", gothic_slot(cx, gz0 + dz, w, h), yF - 0.03, 0.06)
    scene.collection.objects.unlink(c)
    cutters.objects.link(c)
    c.hide_render = True
    c.hide_viewport = True
bo = panel.modifiers.new("slots", "BOOLEAN")
bo.operation = "DIFFERENCE"
bo.operand_type = "COLLECTION"
bo.collection = cutters
bo.solver = "EXACT"

# grille cloth just behind the panel
cloth_outline = offset_outline(grille_outline, 0.004)
cloth = prism("cloth", cloth_outline, yF - 0.0015, 0.001)

# a round bead molding framing the front arch
bead_pts = offset_outline(arch_profile(W, SIDE, ARCH, n=60, z0=PLINTH), 0.020)
cu = bpy.data.curves.new("bead", "CURVE")
cu.dimensions = "3D"
cu.bevel_depth = 0.0032
cu.bevel_resolution = 4
sp = cu.splines.new("POLY")
open_pts = [p for p in bead_pts if p[1] > PLINTH + 0.03]
sp.points.add(len(open_pts) - 1)
for i, (x, z) in enumerate(open_pts):
    sp.points[i].co = (x, yF - 0.0015, z, 1)
bead = bpy.data.objects.new("bead", cu)
scene.collection.objects.link(bead)

# dial escutcheon: an arched window in a cast frame
dz = PLINTH + 0.112
win = resample(arch_profile(0.058, 0.026, 0.020, n=24, z0=dz - 0.023), 64)
frame_out = resample(offset_outline(arch_profile(0.058, 0.026, 0.020, n=24, z0=dz - 0.023), -0.009), 64)
esc = ring("escutcheon", frame_out, win, yF - 0.0065, 0.005)
bevel(esc, 0.0016, 3, angle=30)
smooth(esc)
dial = prism("dial_face", offset_outline(win, -0.004), yF - 0.0008, 0.0005)
glass = prism("glass", offset_outline(win, -0.002), yF - 0.003, 0.0015)

# two inlaid stripes of lighter wood running down from the grille
stripes = []
for sx in (-0.012, 0.012):
    st = prism(f"inlay{sx}", [(sx - 0.0012, PLINTH + 0.012), (sx + 0.0012, PLINTH + 0.012),
                               (sx + 0.0012, gz0 - 0.004), (sx - 0.0012, gz0 - 0.004)], yF - 0.0003, 0.0004)
    stripes.append(st)

# fluted knobs


def knob(name, cx, cz, r=0.017, depth=0.019, flutes=20):
    outline = []
    for i in range(flutes * 2):
        a = math.pi * 2 * i / (flutes * 2)
        rr = r if i % 2 == 0 else r * 0.91
        outline.append((cx + rr * math.cos(a), cz + rr * math.sin(a)))
    ob = prism(name, outline, yF - depth, depth)
    bevel(ob, 0.0045, 5, angle=60)
    notch = prism(name + "_notch", [(cx - 0.0011, cz + r * 0.25), (cx + 0.0011, cz + r * 0.25),
                                     (cx + 0.0011, cz + r * 1.1), (cx - 0.0011, cz + r * 1.1)],
                  yF - depth - 0.01, 0.0115)
    notch.hide_render = True
    notch.hide_viewport = True
    b = ob.modifiers.new("notch", "BOOLEAN")
    b.operation = "DIFFERENCE"
    b.object = notch
    b.solver = "EXACT"
    smooth(ob)
    return ob


kz = PLINTH + 0.058
knobs = [knob("knob_power", -0.105, kz), knob("knob_tune", 0.0, kz - 0.004, r=0.020),
         knob("knob_tone", 0.105, kz)]

# ---------------------------------------------------------------- materials


def tex_path(n):
    return os.path.join(A.tex, n)


def node_tree(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


def img_node(nt, file, noncolor=False, box=True, coord=None, scale=1.0, rot=0.0):
    tc = coord
    if tc is None:
        t = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale, scale, scale)
        mp.inputs["Rotation"].default_value = (0, rot, 0)
        nt.links.new(t.outputs["Object"], mp.inputs["Vector"])
        tc = mp.outputs["Vector"]
    im = nt.nodes.new("ShaderNodeTexImage")
    im.image = bpy.data.images.load(tex_path(file))
    if noncolor:
        im.image.colorspace_settings.name = "Non-Color"
    if box:
        im.projection = "BOX"
        im.projection_blend = 0.25
    nt.links.new(tc, im.inputs["Vector"])
    return im


def mix(nt, a, b, fac, blend="MIX"):
    m = nt.nodes.new("ShaderNodeMix")
    m.data_type = "RGBA"
    m.blend_type = blend
    m.clamp_result = True
    for sock, v in ((m.inputs[0], fac), (m.inputs[6], a), (m.inputs[7], b)):
        if isinstance(v, (int, float)):
            sock.default_value = v
        elif isinstance(v, tuple):
            sock.default_value = v
        else:
            nt.links.new(v, sock)
    return m.outputs[2]


def ramp(nt, src, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    els = r.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], stops[0][1]
    els[1].position, els[1].color = stops[-1][0], stops[-1][1]
    for pos, col in stops[1:-1]:
        e = els.new(pos)
        e.color = col
    nt.links.new(src, r.inputs["Fac"])
    return r.outputs["Color"]


def math_node(nt, op, a, b=None):
    m = nt.nodes.new("ShaderNodeMath")
    m.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            nt.links.new(v, m.inputs[i])
    return m.outputs[0]


def gray(v):
    return (v, v, v, 1)


def wear_masks(nt, seed=0.0):
    """edge (rubbed convex edges), cavity (grime), smudge (finger and cloth marks)."""
    ao_in = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao_in.inside = True
    ao_in.only_local = True
    ao_in.samples = 8
    ao_in.inputs["Distance"].default_value = 0.006
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 90.0
    noise.inputs["Detail"].default_value = 8.0
    noise.noise_dimensions = "4D"
    noise.inputs["W"].default_value = seed
    edge_raw = math_node(nt, "SUBTRACT", 1.0, ao_in.outputs["AO"])
    edge_n = math_node(nt, "MULTIPLY", edge_raw, noise.outputs["Fac"])
    edge = ramp(nt, edge_n, [(0.09, gray(0)), (0.22, gray(1))])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.only_local = True
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.025
    cavity = ramp(nt, ao.outputs["AO"], [(0.35, gray(0.3)), (0.95, gray(1))])

    sm = nt.nodes.new("ShaderNodeTexNoise")
    sm.inputs["Scale"].default_value = 7.0
    sm.inputs["Detail"].default_value = 3.0
    sm.noise_dimensions = "4D"
    sm.inputs["W"].default_value = seed + 3.1
    smudge = ramp(nt, sm.outputs["Fac"], [(0.45, gray(0)), (0.7, gray(1))])
    return edge, cavity, smudge


def crazing(nt, scale=120.0):
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.feature = "DISTANCE_TO_EDGE"
    v.inputs["Scale"].default_value = scale
    v.inputs["Randomness"].default_value = 0.9
    return ramp(nt, v.outputs["Distance"], [(0.0, gray(0.72)), (0.025, gray(1))])


def lacquered_wood(name, prefix, tint, darken=1.0, rot=math.pi / 2, seed=0.0):
    mat = bpy.data.materials.new(name)
    nt = node_tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    diff = img_node(nt, f"{prefix}_diff.jpg", rot=rot)
    nor = img_node(nt, f"{prefix}_nor_gl.jpg", noncolor=True, rot=rot)
    rough = img_node(nt, f"{prefix}_rough.jpg", noncolor=True, rot=rot)
    edge, cavity, smudge = wear_masks(nt, seed)
    # aged lacquer: amber over the wood, deeper in the pores
    aged = mix(nt, diff.outputs["Color"], tint, 1.0, "MULTIPLY")
    aged = mix(nt, aged, gray(darken), 1.0, "MULTIPLY")
    worn = mix(nt, diff.outputs["Color"], (0.80, 0.62, 0.42, 1), 0.55, "MULTIPLY")  # rubbed through to lighter wood
    col = mix(nt, aged, worn, edge)
    col = mix(nt, col, cavity, 1.0, "MULTIPLY")
    col = mix(nt, col, crazing(nt), 0.6, "MULTIPLY")
    # sun fade toward the top of the arch
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    fade = math_node(nt, "MULTIPLY", math_node(nt, "SUBTRACT", sep.outputs["Z"], 0.30), 2.2)
    fade = math_node(nt, "MAXIMUM", math_node(nt, "MINIMUM", fade, 0.35), 0.0)
    col = mix(nt, col, (0.62, 0.48, 0.34, 1), fade, "SCREEN")
    nt.links.new(col, bs.inputs["Base Color"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.6
    nt.links.new(nor.outputs["Color"], nm.inputs["Color"])
    bvl = nt.nodes.new("ShaderNodeBevel")
    bvl.inputs["Radius"].default_value = 0.0015
    nt.links.new(nm.outputs["Normal"], bvl.inputs["Normal"])
    nt.links.new(bvl.outputs["Normal"], bs.inputs["Normal"])
    r = math_node(nt, "MULTIPLY", rough.outputs["Color"], 0.9)
    nt.links.new(r, bs.inputs["Roughness"])
    # the lacquer coat: thinner where rubbed, smudged in places
    coat_w = math_node(nt, "SUBTRACT", 0.85, math_node(nt, "MULTIPLY", edge, 0.7))
    nt.links.new(coat_w, bs.inputs["Coat Weight"])
    coat_r = math_node(nt, "ADD", 0.10, math_node(nt, "MULTIPLY", smudge, 0.28))
    nt.links.new(coat_r, bs.inputs["Coat Roughness"])
    nt.links.new(bvl.outputs["Normal"], bs.inputs["Coat Normal"])
    return mat


def bakelite(name, base, seed=0.0):
    mat = bpy.data.materials.new(name)
    nt = node_tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    edge, cavity, smudge = wear_masks(nt, seed)
    mott = nt.nodes.new("ShaderNodeTexNoise")
    mott.inputs["Scale"].default_value = 160.0
    mott.inputs["Detail"].default_value = 6.0
    mcol = ramp(nt, mott.outputs["Fac"], [(0.35, (base[0] * 0.8, base[1] * 0.8, base[2] * 0.8, 1)),
                                          (0.65, (base[0] * 1.25, base[1] * 1.2, base[2] * 1.1, 1))])
    col = mix(nt, mcol, (base[0] * 2.2, base[1] * 1.9, base[2] * 1.6, 1), edge)
    col = mix(nt, col, cavity, 1.0, "MULTIPLY")
    nt.links.new(col, bs.inputs["Base Color"])
    r = math_node(nt, "ADD", 0.16, math_node(nt, "MULTIPLY", smudge, 0.25))
    r = math_node(nt, "SUBTRACT", r, math_node(nt, "MULTIPLY", edge, 0.08))
    nt.links.new(r, bs.inputs["Roughness"])
    bvl = nt.nodes.new("ShaderNodeBevel")
    bvl.inputs["Radius"].default_value = 0.0008
    nt.links.new(bvl.outputs["Normal"], bs.inputs["Normal"])
    return mat


def brass(name):
    mat = bpy.data.materials.new(name)
    nt = node_tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    bs.inputs["Metallic"].default_value = 1.0
    edge, cavity, smudge = wear_masks(nt, 7.0)
    tarnish = mix(nt, (0.55, 0.42, 0.22, 1), (0.22, 0.20, 0.12, 1), math_node(nt, "SUBTRACT", 1.0, cavity))
    col = mix(nt, tarnish, (0.85, 0.68, 0.40, 1), edge)
    nt.links.new(col, bs.inputs["Base Color"])
    r = math_node(nt, "ADD", 0.28, math_node(nt, "MULTIPLY", smudge, 0.25))
    nt.links.new(r, bs.inputs["Roughness"])
    return mat


def cloth_mat():
    mat = bpy.data.materials.new("cloth")
    nt = node_tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    diff = img_node(nt, "cloth_diff.jpg", scale=6.0)
    nor = img_node(nt, "cloth_nor_gl.jpg", noncolor=True, scale=6.0)
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 0.0
    nt.links.new(diff.outputs["Color"], hsv.inputs["Color"])
    col = mix(nt, hsv.outputs["Color"], (0.72, 0.55, 0.22, 1), 1.0, "MULTIPLY")
    # a woven stripe, as period grille cloth carried
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 28.0
    wave.inputs["Distortion"].default_value = 1.5
    stripe = ramp(nt, wave.outputs["Fac"], [(0.3, gray(0.78)), (0.7, gray(1))])
    col = mix(nt, col, stripe, 1.0, "MULTIPLY")
    nt.links.new(col, bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = 0.95
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.4
    nt.links.new(nor.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    return mat


def dial_mat(lit=0.25):
    mat = bpy.data.materials.new("dial")
    nt = node_tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    base = (0.80, 0.66, 0.40, 1)
    bs.inputs["Base Color"].default_value = base
    bs.inputs["Roughness"].default_value = 0.5
    bs.inputs["Emission Color"].default_value = (1.0, 0.62, 0.28, 1)  # about 2,600 K
    bs.inputs["Emission Strength"].default_value = lit
    return mat


def glass_mat():
    mat = bpy.data.materials.new("glass")
    nt = node_tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    bs.inputs["Transmission Weight"].default_value = 1.0
    bs.inputs["IOR"].default_value = 1.5
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 400.0
    r = ramp(nt, n.outputs["Fac"], [(0.5, gray(0.02)), (0.75, gray(0.25))])  # dust
    nt.links.new(r, bs.inputs["Roughness"])
    return mat


def assign(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)


walnut = lacquered_wood("walnut", "walnut", (0.85, 0.42, 0.16, 1), 0.42, seed=1.0)
figured = lacquered_wood("figured", "figured", (0.80, 0.40, 0.15, 1), 0.36, seed=2.0)
dark = lacquered_wood("walnut_dark", "walnut", (0.60, 0.30, 0.13, 1), 0.22, seed=3.0)
inlay = lacquered_wood("inlay", "figured", (1.0, 0.85, 0.55, 1), 1.0, rot=0.0, seed=5.0)
assign(body, walnut)
assign(plinth, dark)
for st in stripes:
    assign(st, inlay)
assign(panel, figured)
bead.data.materials.append(dark)
assign(cloth, cloth_mat())
assign(esc, brass("brass"))
assign(dial, dial_mat())
assign(glass, glass_mat())
knob_mat = bakelite("bakelite", (0.055, 0.032, 0.018), seed=4.0)
for k in knobs:
    assign(k, knob_mat)

# ---------------------------------------------------------------- studio

# a seamless grey sweep, as museum records are shot
sweep = bpy.data.meshes.new("sweep")
bm = bmesh.new()
prof = [(y, 0.0) for y in (-3.0, 0.2)]
for i in range(1, 12):
    a = math.pi / 2 * i / 12
    prof.append((0.2 + 0.5 * math.sin(a), 0.5 - 0.5 * math.cos(a)))
prof += [(0.7, 0.5), (0.7, 3.0)]
row0 = [bm.verts.new((-3, y, z)) for y, z in prof]
row1 = [bm.verts.new((3, y, z)) for y, z in prof]
for i in range(len(prof) - 1):
    bm.faces.new([row0[i], row0[i + 1], row1[i + 1], row1[i]])
bm.to_mesh(sweep)
bm.free()
sweep_ob = bpy.data.objects.new("sweep", sweep)
scene.collection.objects.link(sweep_ob)
for p in sweep.polygons:
    p.use_smooth = True
sm = bpy.data.materials.new("sweep")
sm.use_nodes = True
sm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.18, 0.18, 0.175, 1)
sm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
sweep.materials.append(sm)


def area(name, loc, power, size, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = power
    ld.size = size
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(ob)
    ob.location = loc
    d = Vector((0, 0, 0.22)) - Vector(loc)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return ob


area("key", (-1.1, -1.4, 1.2), 95, 1.4, (1.0, 0.95, 0.88))
area("fill", (1.3, -1.2, 0.5), 10, 1.6, (0.92, 0.95, 1.0))
area("top", (0.2, 0.5, 1.6), 40, 1.0)

world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
wn = world.node_tree
env = wn.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(tex_path("studio.hdr"))
wn.links.new(env.outputs["Color"], wn.nodes["Background"].inputs["Color"])
wn.nodes["Background"].inputs["Strength"].default_value = 0.12

cam_d = bpy.data.cameras.new("cam")
cam_d.lens = 135
cam_d.sensor_fit = "AUTO"
cam = bpy.data.objects.new("cam", cam_d)
scene.collection.objects.link(cam)
cam.location = (0, -2.7, 0.27)
cam.rotation_euler = (Vector((0, 0, 0.255)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = A.samples
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
scene.render.resolution_x = A.w
scene.render.resolution_y = A.h
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"


def render(path):
    scene.render.filepath = os.path.join(A.out, path)
    bpy.ops.render.render(write_still=True)
    print("wrote", scene.render.filepath, flush=True)


# 1. the museum record
scene.render.film_transparent = False
render("museum.png")

# 2. the body layer: transparent, contact shadow kept, knobs out
scene.render.film_transparent = True
sweep_ob.is_shadow_catcher = True
for k in knobs:
    k.hide_render = True
render("sprite_body.png")

# 3. one knob alone, as the client turns it
for ob in scene.objects:
    if ob.type == "MESH" or ob.type == "CURVE":
        ob.hide_render = ob.name != "knob_tune"
scene.render.resolution_x = scene.render.resolution_y = 256
cam_d.lens = 3.4 * 36 / 0.056
cam.location = (0.0, -3.4, kz - 0.004)
cam.rotation_euler = (math.pi / 2, 0, 0)
render("sprite_knob.png")
print("done", flush=True)
