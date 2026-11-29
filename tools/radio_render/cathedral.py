"""The cathedral (1931-1935), modeled whole in Blender: cabinet, fretwork cut through the front over grille cloth in
shadow, pilasters, moldings, an inlaid line, a brass escutcheon, three knurled knobs, the dial ground lit and unlit,
and its glass (RADIOS-DESIGN §2.9, §11 R7b). The front is drawn in cathedral_design.py in viewBox units.

Wear is authored, never random per run: a mask painted from fixed seeds (rubbed finish around the knobs and along
the top of the arch and the base's edges, grime halos, a few scratches and dings) plus shader wear (rubbed edges,
crazing heavier toward the sunlit top, dust in recesses, smudged lacquer). Restrained: no cracks, nothing broken.
"""
import math
import os

import bpy
import numpy as np

import cathedral_design as C
import radio_common as R
import radio_geom as G

S = R.S
YF = -0.115          # the cabinet's front plane
PT = 0.006           # the front panel's thickness: its face is the mapping plane
YM = YF - PT
DEPTH = 0.235


# ------------------------------------------------------------------ the painted wear mask


def wear_mask(path):
    """RGBA over the viewBox at 2 px a unit: R rubbed finish, G grime, B scratches, A dings."""
    rng = np.random.default_rng(1931)
    MW, MH = 2000, 2240
    U = (np.arange(MW, dtype=np.float32) + 0.5) / 2
    V = (np.arange(MH, dtype=np.float32) + 0.5) / 2
    UU, VV = np.meshgrid(U, V)
    rub = np.zeros((MH, MW), np.float32)
    grime = np.zeros_like(rub)
    n1 = R.fbm((MH, MW), 80, rng, 4)
    n2 = R.fbm((MH, MW), 20, rng, 4)
    breakup = np.clip(1.3 * n1 - 0.15, 0, 1) * (0.75 + 0.25 * n2)
    for u, v, r in C.KNOBS.values():
        d = np.hypot(UU - u, VV - v)
        ring = np.minimum(1.0, 1.3 * R.smoothstep(r * 0.95, r * 1.15, d) * (1 - R.smoothstep(r * 1.4, r * 2.1, d)))
        below = 0.35 + 0.65 * np.clip((VV - v) / r + 0.5, 0, 1)
        rub = np.maximum(rub, ring * below)
        halo = R.smoothstep(r * 1.9, r * 2.4, d) * (1 - R.smoothstep(r * 2.4, r * 3.2, d))
        grime = np.maximum(grime, halo * 0.55)
    # the top of the arch, where it is lifted and dusted: distance to the body's outline, top half only
    body = [p for p in C.front()["body"] if p[1] < 620]
    pts = np.array(body, np.float32)
    dist = np.full((MH, MW), 1e9, np.float32)
    rows = np.where(V < 640)[0]
    for r0 in range(rows[0], rows[-1] + 1, 64):
        sl = slice(r0, min(r0 + 64, rows[-1] + 1))
        du = UU[sl, :, None] - pts[None, None, :, 0]
        dv = VV[sl, :, None] - pts[None, None, :, 1]
        dist[sl] = np.sqrt(du * du + dv * dv).min(axis=2)
    top = (1 - R.smoothstep(6, 40, dist)) * (1 - R.smoothstep(150, 600, VV))
    rub = np.maximum(rub, top * 0.95)
    # the base's and plinth's front edges, and a hand-worn band along the bottom of the face
    for v0, v1 in ((986, 1000), (1034, 1046), (1078, 1088)):
        rub = np.maximum(rub, R.smoothstep(v0 - 4, v0, VV) * (1 - R.smoothstep(v1, v1 + 6, VV)) * 0.8)
    rub = np.maximum(rub, np.exp(-((VV - 935) / 75) ** 2) * ((UU > 170) & (UU < 830)) * 0.5)
    rub *= breakup
    grime = np.maximum(grime, R.smoothstep(930, 985, VV) * (VV < 990) * 0.45)
    grime *= np.clip(1.5 * R.fbm((MH, MW), 30, rng, 4) - 0.25, 0, 1)

    scratch = np.zeros_like(rub)
    for _ in range(9):
        cu, cv = rng.uniform(170, 830), rng.uniform(700, 990)
        if abs(cu - 500) < 120 and cv < 870:
            continue
        L = rng.uniform(8, 34)
        a = math.radians(rng.normal(0, 28) + (180 if rng.random() < 0.5 else 0))
        w = rng.uniform(0.25, 0.5)
        s = rng.uniform(0.25, 0.55)
        x0, y0 = cu - math.cos(a) * L / 2, cv - math.sin(a) * L / 2
        x1, y1 = cu + math.cos(a) * L / 2, cv + math.sin(a) * L / 2
        i0, i1 = int(max(0, (min(y0, y1) - 3) * 2)), int(min(MH, (max(y0, y1) + 3) * 2))
        j0, j1 = int(max(0, (min(x0, x1) - 3) * 2)), int(min(MW, (max(x0, x1) + 3) * 2))
        uu, vv = UU[i0:i1, j0:j1], VV[i0:i1, j0:j1]
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((uu - x0) * dx + (vv - y0) * dy) / (dx * dx + dy * dy), 0, 1)
        dd = np.hypot(uu - (x0 + t * dx), vv - (y0 + t * dy))
        line = (1 - R.smoothstep(w * 0.4, w, dd)) * np.clip(np.sin(np.pi * t), 0, 1) ** 0.6 * s
        scratch[i0:i1, j0:j1] = np.maximum(scratch[i0:i1, j0:j1], line)
    ding = np.zeros_like(rub)
    spots = [(rng.uniform(80, 920), rng.uniform(150, 1000)) for _ in range(30)]
    kept = 0
    for cu, cv in spots:
        inside_grille = 232 < cu < 768 and 228 < cv < 690
        on_parts = (395 < cu < 605 and 715 < cv < 855) or any(math.hypot(cu - u, cv - v) < r * 1.3 for u, v, r in C.KNOBS.values())
        if inside_grille or on_parts or kept >= 11:
            continue
        kept += 1
        r = rng.uniform(1.4, 4.2)
        i0, i1 = int(max(0, (cv - r - 2) * 2)), int(min(MH, (cv + r + 2) * 2))
        j0, j1 = int(max(0, (cu - r - 2) * 2)), int(min(MW, (cu + r + 2) * 2))
        dd = np.hypot(UU[i0:i1, j0:j1] - cu, (VV[i0:i1, j0:j1] - cv) * rng.uniform(0.8, 1.3))
        ding[i0:i1, j0:j1] = np.maximum(ding[i0:i1, j0:j1], (1 - R.smoothstep(0, r, dd)) ** 1.4)
    arr = np.stack([np.clip(rub, 0, 1), np.clip(grime, 0, 1), np.clip(scratch, 0, 1), np.clip(ding, 0, 1)], -1)
    return R.write_mask(os.path.basename(path), arr)


def toner_mask(name):
    """Shading lacquer, as 1930s finishers sprayed it: a darker toner feathered in from the cabinet's edge and along
    the front panel's edge. One channel over the viewBox at 1 px a unit."""
    f = C.front()
    h, w = 560, 500
    U = (np.arange(w, dtype=np.float32) + 0.5) * 2
    V = (np.arange(h, dtype=np.float32) + 0.5) * 2
    UU, VV = np.meshgrid(U, V)

    def dist(pts):
        p = np.array(pts, np.float32)
        out = np.empty((h, w), np.float32)
        for r0 in range(0, h, 40):
            du = UU[r0:r0 + 40, :, None] - p[None, None, :, 0]
            dv = VV[r0:r0 + 40, :, None] - p[None, None, :, 1]
            out[r0:r0 + 40] = np.sqrt(du * du + dv * dv).min(axis=2)
        return out

    body = [q for q in G.resample(f["body"], 420) if q[1] < 1000]
    face = [q for q in G.resample(f["face"], 360) if q[1] < 980]
    t = np.maximum((1 - R.smoothstep(0, 75, dist(body))) * 0.85, (1 - R.smoothstep(0, 38, dist(face))) * 0.55)
    t = np.kron(t, np.ones((2, 2), np.float32))
    arr = np.stack([t, t, t, np.ones_like(t)], -1)
    return R.write_mask(name, arr)


# ------------------------------------------------------------------ materials


def front_uv(m, F):
    """Object coordinates (world, since every cabinet part sits at the origin) to the mask's front projection."""
    x, y, z = m.sep(m.obj())
    u = m.math("ADD", m.math("DIVIDE", x, F.W * S), 0.5)
    v = m.math("DIVIDE", m.math("ADD", m.math("DIVIDE", z, S), F.H - F.ground_v), F.H)
    return m.comb(u, v, 0.0)


def lacquered(name, F, tex, prefix, mask, tint, darken=1.0, book=False, grain="v", off=(0.0, 0.0), sat=0.62,
              seed=0.0, coat_tint=(0.96, 0.89, 0.78), figure=1.0, toner=None):
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    xx = m.math("ABSOLUTE", x) if book else x
    xx = m.math("ADD", xx, off[0])
    zz = m.math("ADD", z, off[1])
    # a front projection (the camera only sees fronts and the ledges' tops); depth runs into the grain so a
    # ledge's top shows grain rather than one streak. Grain runs along the scan's u, so "v" puts u on height.
    zy = m.math("SUBTRACT", zz, y)
    vec = m.comb(zy, xx, 0.0) if grain == "v" else m.comb(xx, zy, 0.0)
    diff = m.image(os.path.join(tex, f"{prefix}_diff.jpg"), vec)
    nor = m.image(os.path.join(tex, f"{prefix}_nor_gl.jpg"), vec, noncolor=True)
    muv = front_uv(m, F)
    mk = m.node("ShaderNodeTexImage", extension="EXTEND", interpolation="Linear")
    mk.image = mask
    m.link(muv, mk.inputs["Vector"])
    msep = m.node("ShaderNodeSeparateColor")
    m.link(mk.outputs["Color"], msep.inputs[0])
    g = m.geo()
    nx, ny, nz = m.sep(g.outputs["Normal"])
    front = m.smooth(m.math("MULTIPLY", ny, -1.0), 0.3, 0.8)
    rub_m = m.math("MULTIPLY", msep.outputs[0], front)
    grime_m = m.math("MULTIPLY", msep.outputs[1], front)
    scr_m = m.math("MULTIPLY", msep.outputs[2], front)
    ding_m = m.math("MULTIPLY", mk.outputs["Alpha"], front)
    # rubbed edges: where the shading normal turns from the front to the side, broken up
    aNy = m.math("ABSOLUTE", ny)
    e = m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", m.math("SUBTRACT", m.math("MULTIPLY", aNy, 2.0), 1.0)))
    brk = m.smooth(m.noise(160.0, 6.0, 0.6, seed + 0.3), 0.42, 0.62)
    edge = m.math("MULTIPLY", m.smooth(e, 0.3, 0.85), brk)
    rub = m.math("MINIMUM", m.math("ADD", rub_m, m.math("MULTIPLY", edge, 0.9)), 1.0)

    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = sat
    m.link(diff.outputs["Color"], hsv.inputs["Color"])
    raw = hsv.outputs["Color"]
    gam = m.node("ShaderNodeGamma")
    gam.inputs["Gamma"].default_value = 1.0 + 0.35 * figure
    m.link(raw, gam.inputs["Color"])
    stained = m.mix(gam.outputs["Color"], tint, 1.0, "MULTIPLY")
    stained = m.mix(stained, (darken, darken, darken), 1.0, "MULTIPLY")
    blot = m.smooth(m.noise(3.2, 3.0, 0.5, seed + 1.7), 0.38, 0.72)
    stained = m.mix(stained, m.mix(stained, (0.80, 0.78, 0.76), 1.0, "MULTIPLY"), blot)
    top_z = (F.ground_v - 40) * S
    fz = m.smooth(z, top_z * 0.45, top_z)
    faded = m.node("ShaderNodeHueSaturation")
    faded.inputs["Saturation"].default_value = 0.72
    faded.inputs["Value"].default_value = 1.28
    m.link(stained, faded.inputs["Color"])
    stained = m.mix(stained, faded.outputs["Color"], m.math("MULTIPLY", fz, 0.55))
    if toner is not None:
        tn = m.node("ShaderNodeTexImage", extension="EXTEND", interpolation="Linear")
        tn.image = toner
        m.link(muv, tn.inputs["Vector"])
        shade = m.mix(stained, (0.36, 0.33, 0.28), 1.0, "MULTIPLY")
        stained = m.mix(stained, shade, m.math("MULTIPLY", tn.outputs["Color"], front))
    worn = m.mix(raw, (0.55, 0.43, 0.31), 1.0, "MULTIPLY")
    col = m.mix(stained, worn, m.math("MULTIPLY", rub, 0.8))
    ao = m.node("ShaderNodeAmbientOcclusion", samples=4, only_local=True)
    ao.inputs["Distance"].default_value = 0.010
    col = m.mix(col, m.ramp(ao.outputs["AO"], [(0.25, 0.42), (0.9, 1.0)]), 1.0, "MULTIPLY")
    col = m.mix(col, m.mix(col, (0.62, 0.60, 0.58), 1.0, "MULTIPLY"), grime_m)
    vor = m.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
    vor.inputs["Scale"].default_value = 330.0
    vor.inputs["Randomness"].default_value = 0.85
    crack = m.math("SUBTRACT", 1.0, m.smooth(vor.outputs["Distance"], 0.0, 0.05))
    cs = m.math("MULTIPLY", m.math("ADD", 0.25, m.math("MULTIPLY", fz, 0.75)),
                m.smooth(m.noise(9.0, 3.0, 0.5, seed + 4.1), 0.35, 0.65))
    crk = m.math("MULTIPLY", crack, cs)
    col = m.mix(col, m.mix(col, (0.5, 0.5, 0.5), 1.0, "MULTIPLY"), m.math("MULTIPLY", crk, 0.7))
    col = m.mix(col, (0.46, 0.39, 0.31), m.math("MULTIPLY", scr_m, 0.55))
    col = m.mix(col, m.mix(col, (0.42, 0.40, 0.38), 1.0, "MULTIPLY"), m.math("MULTIPLY", ding_m, 0.85))
    dust = m.math("ADD", m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.55),
                  m.math("MULTIPLY", m.smooth(nz, 0.55, 0.95), 0.6))
    dust = m.math("MULTIPLY", dust, m.smooth(m.noise(60.0, 5.0, 0.6, seed + 6.0), 0.35, 0.7))
    col = m.mix(col, (0.33, 0.31, 0.28), m.math("MULTIPLY", dust, 0.4))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.6
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.4
    m.link(nor.outputs["Color"], nm.inputs["Color"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 0.0006
    m.link(m.math("SUBTRACT", 0.0, m.math("ADD", ding_m, m.math("MULTIPLY", crk, 0.04))), bump.inputs["Height"])
    m.link(nm.outputs["Normal"], bump.inputs["Normal"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    smudge = m.smooth(m.noise(8.0, 4.0, 0.55, seed + 2.2), 0.48, 0.78)
    m.link(m.math("SUBTRACT", 1.0, m.math("MINIMUM", m.math("ADD", m.math("MULTIPLY", rub, 0.9),
                                                         m.math("MULTIPLY", ding_m, 0.5)), 1.0)), m.bs.inputs["Coat Weight"])
    cr = m.math("ADD", 0.12, m.math("MULTIPLY", smudge, 0.16))
    cr = m.math("ADD", cr, m.math("MULTIPLY", scr_m, 0.35))
    cr = m.math("ADD", cr, m.math("MULTIPLY", crk, 0.12))
    cr = m.math("ADD", cr, m.math("MULTIPLY", rub, 0.3), clamp=True)
    m.link(cr, m.bs.inputs["Coat Roughness"])
    m.link(m.mix(coat_tint, (1, 1, 1), rub), m.bs.inputs["Coat Tint"])
    peel = m.node("ShaderNodeBump")
    peel.inputs["Strength"].default_value = 0.25
    peel.inputs["Distance"].default_value = 0.0002
    m.link(m.math("ADD", m.noise(700.0, 2.0, 0.5, seed + 8.0), m.math("MULTIPLY", crk, -0.6)), peel.inputs["Height"])
    m.link(peel.outputs["Normal"], m.bs.inputs["Coat Normal"])
    return m.mat


def bakelite(name, base=(0.016, 0.010, 0.007), seed=0.0):
    m = R.NT(name)
    mot = m.noise(220.0, 6.0, 0.6, seed)
    col = m.ramp(mot, [(0.35, tuple(c * 0.75 for c in base)), (0.7, tuple(c * 1.35 for c in base))])
    ao = m.node("ShaderNodeAmbientOcclusion", samples=4, only_local=True)
    ao.inputs["Distance"].default_value = 0.0025
    cav = m.math("SUBTRACT", 1.0, ao.outputs["AO"])
    dust = m.math("MULTIPLY", m.smooth(cav, 0.15, 0.6), m.smooth(m.noise(400.0, 4.0, 0.6, seed + 1), 0.4, 0.7))
    col = m.mix(col, (0.14, 0.13, 0.12), m.math("MULTIPLY", dust, 0.3))
    m.link(col, m.bs.inputs["Base Color"])
    g = m.geo()
    nx, ny, nz = m.sep(g.outputs["Normal"])
    edge = m.smooth(m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", ny)), 0.5, 0.95)
    r = m.math("ADD", 0.22, m.math("MULTIPLY", dust, 0.45))
    r = m.math("SUBTRACT", r, m.math("MULTIPLY", edge, 0.12))
    r = m.math("ADD", r, m.math("MULTIPLY", m.smooth(m.noise(14.0, 3.0, 0.5, seed + 3), 0.5, 0.8), 0.12), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.15
    bump.inputs["Distance"].default_value = 0.0001
    m.link(m.noise(900.0, 2.0, 0.5, seed + 5), bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def pointer_paint(name):
    m = R.NT(name)
    flake = m.smooth(m.noise(1500.0, 3.0, 0.6, 2.0), 0.3, 0.42)
    m.link(m.mix((0.03, 0.02, 0.015), (0.55, 0.47, 0.33), flake), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.55
    return m.mat


def brass(name, seed=0.0):
    m = R.NT(name)
    m.bs.inputs["Metallic"].default_value = 1.0
    ao = m.node("ShaderNodeAmbientOcclusion", samples=4, only_local=True)
    ao.inputs["Distance"].default_value = 0.003
    cav = m.smooth(m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.05, 0.45)
    g = m.geo()
    nx, ny, nz = m.sep(g.outputs["Normal"])
    hi = m.smooth(m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", m.math("ADD", m.math("MULTIPLY", m.math("ABSOLUTE", ny), 2.0), -1.0))), 0.4, 0.9)
    base = m.mix((0.15, 0.105, 0.055), (0.11, 0.08, 0.045), m.smooth(m.noise(30.0, 4.0, 0.6, seed), 0.3, 0.7))
    col = m.mix(base, (0.07, 0.055, 0.03), m.math("MULTIPLY", cav, 0.9))
    col = m.mix(col, (0.34, 0.25, 0.13), m.math("MULTIPLY", hi, m.smooth(m.noise(90.0, 4.0, 0.6, seed + 1), 0.35, 0.6)))
    spots = m.smooth(m.noise(260.0, 3.0, 0.5, seed + 4), 0.68, 0.76)
    col = m.mix(col, (0.18, 0.16, 0.09), m.math("MULTIPLY", spots, 0.6))
    m.link(col, m.bs.inputs["Base Color"])
    r = m.math("ADD", 0.42, m.math("MULTIPLY", m.smooth(m.noise(12.0, 4.0, 0.6, seed + 2), 0.4, 0.75), 0.2))
    r = m.math("ADD", r, m.math("MULTIPLY", cav, 0.25), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    return m.mat


def steel_black(name):
    m = R.NT(name)
    m.bs.inputs["Metallic"].default_value = 0.85
    m.link(m.mix((0.045, 0.042, 0.04), (0.09, 0.075, 0.055), m.noise(300.0, 3.0, 0.6, 1.0)), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.42
    return m.mat


def cloth(name, tex):
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    vec = m.comb(m.math("MULTIPLY", x, 1.6), m.math("MULTIPLY", z, 1.6), 0.0)
    diff = m.image(os.path.join(tex, "cloth_diff.jpg"), vec, ext="REPEAT")
    nor = m.image(os.path.join(tex, "cloth_nor_gl.jpg"), vec, noncolor=True, ext="REPEAT")
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 0.0
    hsv.inputs["Value"].default_value = 1.15
    m.link(diff.outputs["Color"], hsv.inputs["Color"])
    col = m.mix(hsv.outputs["Color"], (0.70, 0.47, 0.17), 1.0, "MULTIPLY")
    stain = m.smooth(m.noise(18.0, 4.0, 0.6, 3.0), 0.55, 0.8)
    col = m.mix(col, m.mix(col, (0.55, 0.50, 0.45), 1.0, "MULTIPLY"), stain)
    fade = m.smooth(m.noise(4.0, 2.0, 0.5, 7.0), 0.4, 0.7)
    col = m.mix(col, m.mix(col, (1.15, 1.08, 0.95), 1.0, "MULTIPLY"), m.math("MULTIPLY", fade, 0.5))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.92
    m.bs.inputs["Sheen Weight"].default_value = 0.3
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.2
    m.link(nor.outputs["Color"], nm.inputs["Color"])
    m.link(nm.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def dial_ground(name, lit):
    """Aged celluloid: yellowed toward the edges, a few stains; lit from behind by the pilot lamp at about 2,600 K."""
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    cx, cz = 0.0, (C.GROUND_V - 789) * S
    d = m.math("SQRT", m.math("ADD", m.math("POWER", m.math("DIVIDE", m.math("SUBTRACT", x, cx), 80 * S), 2.0),
                                 m.math("POWER", m.math("DIVIDE", m.math("SUBTRACT", z, cz), 41 * S), 2.0)))
    edge = m.smooth(d, 0.55, 1.15)
    stain = m.smooth(m.noise(70.0, 5.0, 0.6, 9.0), 0.5, 0.75)
    col = m.mix((0.80, 0.69, 0.47), (0.60, 0.46, 0.26), m.math("MULTIPLY", edge, 0.8))
    col = m.mix(col, (0.62, 0.50, 0.32), m.math("MULTIPLY", stain, 0.45))
    grain = m.noise(1200.0, 2.0, 0.5, 3.0)
    col = m.mix(col, m.mix(col, (0.93, 0.93, 0.93), 1.0, "MULTIPLY"), m.math("MULTIPLY", grain, 0.5))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.42
    m.bs.inputs["Subsurface Weight"].default_value = 0.15
    if lit:
        bulb = m.math("SUBTRACT", 1.0, m.smooth(d, 0.0, 1.35))
        m.link(m.mix((1.0, 0.60, 0.26), (0.0, 0.0, 0.0), m.math("MULTIPLY", stain, 0.4)), m.bs.inputs["Emission Color"])
        m.link(m.math("ADD", 0.45, m.math("MULTIPLY", bulb, 1.5)), m.bs.inputs["Emission Strength"])
    return m.mat


def glass(name):
    m = R.NT(name)
    m.bs.inputs["Transmission Weight"].default_value = 1.0
    m.bs.inputs["IOR"].default_value = 1.52
    dust = m.smooth(m.noise(500.0, 3.0, 0.6, 4.0), 0.55, 0.8)
    prints = m.smooth(m.noise(60.0, 5.0, 0.65, 11.0, distortion=0.6), 0.55, 0.75)
    r = m.math("ADD", 0.02, m.math("ADD", m.math("MULTIPLY", dust, 0.10), m.math("MULTIPLY", prints, 0.16)), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    return m.mat


def ink(name):
    m = R.NT(name)
    flake = m.smooth(m.noise(2400.0, 3.0, 0.6, 5.0), 0.26, 0.34)
    m.link(m.mix((0.62, 0.50, 0.32), (0.045, 0.03, 0.02), flake), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.6
    return m.mat


# ------------------------------------------------------------------ the model


def build(F, tex, fonts, work):
    f = C.front()
    ob_fixed, prints = [], []
    mask = wear_mask(os.path.join(work, "cathedral_wear.png"))
    toner = toner_mask("cathedral_toner")

    straight = lambda n, tint, dk, seed, grain="v", off=(0, 0): lacquered(n, F, tex, "walnut", mask, tint, dk, False, grain, off, seed=seed, toner=toner)
    m_body = straight("body", (0.42, 0.40, 0.36), 0.44, 1.0, "v", (0.13, 0.0))
    m_dark = straight("molding", (0.40, 0.33, 0.30), 0.30, 2.0, "v", (0.37, 0.21))
    m_base = straight("base", (0.40, 0.33, 0.30), 0.32, 3.0, "h", (0.55, 0.4))
    m_plinth = straight("plinth", (0.42, 0.35, 0.32), 0.36, 3.5, "h", (0.71, 0.1))
    m_face = lacquered("face", F, tex, "figured", mask, (0.44, 0.41, 0.37), 0.46, True, "v", (0.06, 0.18), seed=4.0, figure=1.5, toner=toner)
    m_inlay = lacquered("inlay", F, tex, "walnut", mask, (1.0, 0.86, 0.62), 1.4, False, "v", (0.3, 0.6), sat=0.3, seed=5.0)

    # the cabinet: a front slab with the grille's recess through it, on a solid back
    front = R.slab("front", F, f["body"], [G.offset(f["grille"], 4)], YF + 0.007, 0.007, 0.0068, 5)
    front.data.materials.append(m_body)
    body = R.prism("body", F, f["body"], YF + 0.0135, DEPTH - 0.0135)
    body.data.materials.append(m_body)
    ob_fixed += [front, body]

    panel = R.slab("panel", F, f["face"], f["openings"] + [G.offset(f["window"], 9)], YM + PT / 2, PT / 2 + 0.0004, 0.0016)
    PF = YM - 0.0004  # the panel's face, where the inlay and screws sit
    panel.data.materials.append(m_face)
    ob_fixed.append(panel)

    cl = R.prism("cloth", F, [(220, 216), (780, 216), (780, 702), (220, 702)], YF + 0.012, 0.001)
    cl.data.materials.append(cloth("cloth", tex))
    ob_fixed.append(cl)

    bead = R.tube("bead", F, [p for p in f["bead"] if p[1] <= 994], YF - 0.0013, 4.4 * S)
    bead.data.materials.append(m_dark)
    fbead = R.tube("face_bead", F, [p for p in G.offset(f["face"], 7) if p[1] <= 984], YF - 0.0009, 2.6 * S)
    fbead.data.materials.append(m_dark)
    ob_fixed += [bead, fbead]
    for side in (-1, 1):
        for du in (110.7, 124.0, 137.3):
            u = 500 + side * (500 - du)
            rod = R.tube(f"reed{side}{du}", F, [(u, 646), (u, 976)], YF - 0.0008, 4.3 * S, res=4)
            rod.data.materials.append(m_dark)
            ob_fixed.append(rod)
        for v0, v1 in ((626, 646), (976, 992)):
            u0, u1 = (100, 148) if side < 0 else (852, 900)
            blk = R.prism(f"cap{side}{v0}", F, G.rounded_rect(u0, v0, u1, v1, 3), YF - 0.0042, 0.0045)
            R.bevel(blk, 0.0011, 3, 40)
            blk.data.materials.append(m_dark)
            ob_fixed.append(blk)

    for k, (a, b) in enumerate(((f["inlay_outer"], f["inlay_inner"]),)):
        idx = [i for i in range(len(a)) if a[i][1] <= 968]
        start = next(i for i in idx if (i - 1) % len(a) not in idx)
        run = [(start + j) % len(a) for j in range(len(idx))]
        inl = R.strip(f"inlay{k}", F, [a[i] for i in run], [b[i] for i in run], PF - 0.00012, 0.0003)
        inl.data.materials.append(m_inlay)
        ob_fixed.append(inl)
    # two inlaid lines down the center, stopping under the escutcheon (they never cross the dial's window)
    for u0 in (487.5, 509.5):
        for k, (v0, v1) in enumerate(((662, 722), (848, 984))):
            s = R.prism(f"stripe{u0}_{k}", F, [(u0, v0), (u0 + 3, v0), (u0 + 3, v1), (u0, v1)], PF - 0.00012, 0.0003)
            s.data.materials.append(m_inlay)
            ob_fixed.append(s)

    base = R.prism("base", F, G.rounded_rect(36, 990, 964, 1044, 5), YF - 0.010, DEPTH + 0.02)
    R.bevel(base, 0.0055, 6, 40)
    base.data.materials.append(m_base)
    plinth = R.prism("plinth", F, G.rounded_rect(18, 1036, 982, 1086, 5), YF - 0.018, DEPTH + 0.036)
    R.bevel(plinth, 0.0042, 5, 40)
    plinth.data.materials.append(m_plinth)
    ob_fixed += [base, plinth]

    m_screw = steel_black("screw")
    for u, v in f["screws"][:2]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=6 * S)
        sc = bpy.context.active_object
        x, z = F.xz(u, v)
        sc.location = (x, PF, z)
        sc.scale = (1, 0.38, 1)
        sc.data.materials.append(m_screw)
        R.smooth(sc)
        ob_fixed.append(sc)

    # the escutcheon and its two screws
    m_brass = brass("brass")
    esc = R.slab("escutcheon", F, f["esc"], [f["window"]], YM - 0.0022, 0.0024, 0.0020, 5)
    esc.data.materials.append(m_brass)
    esc_parts = [esc]
    for u, v in f["screws"][2:]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=5.5 * S)
        sc = bpy.context.active_object
        x, z = F.xz(u, v)
        sc.location = (x, YM - 0.0045, z)
        sc.scale = (1, 0.42, 1)
        sc.data.materials.append(m_brass)
        R.smooth(sc)
        esc_parts.append(sc)

    dial = R.prism("dial", F, G.offset(f["window"], 9), YM + 0.0020, 0.0006)
    m_unlit, m_lit = dial_ground("dial_unlit", False), dial_ground("dial_lit", True)
    dial.data.materials.append(m_unlit)
    gl = R.prism("glass", F, G.offset(f["window"], 3), YM - 0.0030, 0.0016)
    gl.data.materials.append(glass("glass"))

    # three knobs on their shafts; each front face projects onto its control's `at`
    m_bak = bakelite("bakelite")
    m_ptr = pointer_paint("pointer")
    knobs = {}
    for kid, (u, v, r) in C.KNOBS.items():
        depth = 0.022 if kid == "tune" else 0.020
        ob, parts = R.knob(f"knob_{kid}", r, depth, flutes=18 if kid == "tune" else 16,
                           teeth=84 if kid == "tune" else 72, pointer=kid != "tune")
        y_front = YM - depth
        x, z = F.at_depth(u, v, y_front)
        ob.location = (x, y_front, z)
        ob.data.materials.append(m_bak)
        for p in parts[1:]:
            p.data.materials.append(m_ptr)
        knobs[kid] = {"objects": parts, "center": (x, y_front, z), "r": r}

    # the museum frame only: the scale as a 30-minute item would print it (§2.6), never in a sprite
    font = bpy.data.fonts.load(os.path.join(fonts, "league-gothic-dial.ttf"))
    m_ink = ink("ink")
    sc = C.SCALE
    yp = YM + 0.0020 - 0.00006

    def arc_pt(t, rr):
        a = math.radians(sc["fromDeg"] + (sc["toDeg"] - sc["fromDeg"]) * t)
        return sc["c"][0] + rr * math.sin(a), sc["c"][1] - rr * math.cos(a), a

    for k in range(7):
        t = k / 6
        u0, v0, a = arc_pt(t, sc["r"])
        u1, v1, _ = arc_pt(t, sc["r"] + sc["tick"])
        nx, nv = math.cos(a) * 1.4, math.sin(a) * 1.4
        tk = R.prism(f"tick{k}", F, [(u0 - nx, v0 - nv), (u0 + nx, v0 + nv), (u1 + nx, v1 + nv), (u1 - nx, v1 - nv)], yp, 0.00004)
        tk.data.materials.append(m_ink)
        prints.append(tk)
        ut, vt, _ = arc_pt(t, sc["textR"])
        cu = bpy.data.curves.new(f"num{k}", "FONT")
        cu.body = str(k * 5)
        cu.font = font
        cu.size = sc["size"] * S * 1.0
        cu.space_character = 1.06
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        tx = R.link(bpy.data.objects.new(f"num{k}", cu))
        x, z = F.xz(ut, vt)
        tx.location = (x, yp, z)
        tx.rotation_euler = (math.pi / 2, 0, 0)
        tx.data.materials.append(m_ink)
        prints.append(tx)
    nd = sc["needle"]
    a = math.radians(sc["fromDeg"] + (sc["toDeg"] - sc["fromDeg"]) * 0.38)
    pu, pv = nd["pivot"]
    tu, tv = pu + nd["len"] * math.sin(a), pv - nd["len"] * math.cos(a)
    nx, nv = math.cos(a) * nd["width"] / 2, math.sin(a) * nd["width"] / 2
    needle = R.prism("needle", F, [(pu - nx, pv - nv), (pu + nx, pv + nv), (tu + nx, tv + nv), (tu - nx, tv - nv)], yp - 0.0003, 0.0001)
    needle.data.materials.append(m_ink)
    prints.append(needle)

    return {
        "fixed": ob_fixed,
        "esc": esc_parts,
        "knobs": knobs,
        "dial": dial,
        "dial_mats": (m_unlit, m_lit),
        "glass": gl,
        "prints": prints,
        "boxes": {  # viewBox crops for each sprite
            "esc": (380, 700, 620, 870),
            "dial": (408, 736, 592, 842),
            "glass": (414, 742, 586, 836),
            "glow": (300, 640, 700, 900),
        },
    }
