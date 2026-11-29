"""The cathedral (1931-1935), modeled whole in Blender: cabinet, fretwork cut through the front over grille cloth in
shadow, pilasters, moldings, an inlaid line, a brass escutcheon, three knurled knobs, the dial ground lit and unlit,
and its glass (RADIOS-DESIGN §2.9, §11 R7b). The front is drawn in cathedral_design.py in viewBox units.

Wear is authored, never random per run, and never mirrored: a mask painted from fixed seeds (the finish rubbed
through where one right hand reached the power and tuning knobs, over the shoulder it was lifted by and along the
base's front edges; chips on those edges; grime in the corners; scratches and dings) plus shader wear (rubbed
edges, checking along the grain, blush, hairlines, dust, uneven sheen). Nothing cracked through, nothing broken.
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
    """RGBA over the viewBox at 2 px a unit: R rubbed finish, G grime, B scratches, A dings.

    Nothing here is mirrored: a hand reaches the power knob far more than the tone knob and from the lower
    right, the cabinet was lifted by one shoulder, the base took its knocks where it met the shelf's edge.
    """
    rng = np.random.default_rng(1931)
    MW, MH = 2000, 2240
    U = (np.arange(MW, dtype=np.float32) + 0.5) / 2
    V = (np.arange(MH, dtype=np.float32) + 0.5) / 2
    UU, VV = np.meshgrid(U, V)
    rub = np.zeros((MH, MW), np.float32)
    grime = np.zeros_like(rub)
    n1 = R.fbm((MH, MW), 80, rng, 4)
    n2 = R.fbm((MH, MW), 20, rng, 4)
    n3 = R.fbm((MH, MW), 220, rng, 3)
    breakup = np.clip(1.5 * n1 - 0.22, 0, 1) * (0.6 + 0.4 * n2)
    use = {"power": (1.0, 2.5, 0.9, 0.7), "tune": (0.8, 2.1, 0.5, 0.9), "tone": (0.42, 1.8, -0.3, 0.8)}
    for kid, (u, v, r) in C.KNOBS.items():
        amt, reach, lean, drop = use[kid]
        d = np.hypot(UU - u, VV - v)
        ring = np.minimum(1.0, 1.3 * R.smoothstep(r * 0.95, r * 1.15, d) * (1 - R.smoothstep(r * 1.35, r * reach, d)))
        # where the fingers land: below the knob and to one side of it
        side = np.clip(((UU - u) * lean + (VV - v) * drop) / r * 0.55 + 0.45, 0.12, 1)
        rub = np.maximum(rub, ring * side * amt)
        halo = R.smoothstep(r * 1.7, r * 2.3, d) * (1 - R.smoothstep(r * 2.3, r * (reach + 1.0), d))
        grime = np.maximum(grime, halo * (0.3 + 0.4 * amt) * np.clip(side + 0.25, 0, 1))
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
    top = (1 - R.smoothstep(6, 44, dist)) * (1 - R.smoothstep(150, 600, VV))
    # heavier over the left shoulder and the crown, lighter on the right
    lift = 0.35 + 0.65 * np.exp(-((UU - 250) / 150) ** 2) + 0.45 * np.exp(-((UU - 560) / 90) ** 2)
    rub = np.maximum(rub, top * np.clip(lift, 0, 1) * 0.95)
    # the base's and plinth's front edges: worst right of center and at the corners
    along = 0.25 + 0.75 * np.exp(-((UU - 610) / 210) ** 2) + 0.8 * (R.smoothstep(900, 975, UU) + 1 - R.smoothstep(25, 90, UU))
    for v0, v1, amt in ((986, 1000, 0.8), (1034, 1046, 0.9), (1078, 1088, 0.6)):
        rub = np.maximum(rub, R.smoothstep(v0 - 4, v0, VV) * (1 - R.smoothstep(v1, v1 + 6, VV)) * np.clip(along, 0, 1) * amt)
    # the face under the knobs, palm-worn under the power and tuning knobs
    palm = np.exp(-((VV - 958) / 34) ** 2) * (0.75 * np.exp(-((UU - 670) / 120) ** 2) + 0.4 * np.exp(-((UU - 470) / 90) ** 2))
    rub = np.maximum(rub, palm * 0.75)
    rub *= breakup
    # chips through the finish on the edges that meet the world: small, bare, not broken up
    chips = [(rng.uniform(40, 960), v + rng.normal(0, 1.5), rng.uniform(1.2, 4.5)) for v in (992, 992, 992, 1040, 1040, 1040, 1040, 1082, 1082)]
    chips += [(40 + rng.uniform(0, 14), rng.uniform(994, 1040), rng.uniform(2, 5)), (960 - rng.uniform(0, 14), rng.uniform(994, 1040), rng.uniform(2, 6)),
              (22 + rng.uniform(0, 10), rng.uniform(1040, 1084), rng.uniform(2.5, 6)), (978 - rng.uniform(0, 10), rng.uniform(1040, 1084), rng.uniform(2, 5))]
    outline = C.front()["body"]
    for _ in range(9):
        q = outline[int(rng.integers(0, len(outline)))]
        if q[1] < 980:
            chips.append((q[0] + (500 - q[0]) * 0.012, q[1] + 3, rng.uniform(1.2, 3.6)))
    for cu, cv, r in chips:
        i0, i1 = int(max(0, (cv - r - 2) * 2)), int(min(MH, (cv + r + 2) * 2))
        j0, j1 = int(max(0, (cu - 3 * r - 2) * 2)), int(min(MW, (cu + 3 * r + 2) * 2))
        if i1 <= i0 or j1 <= j0:
            continue
        sq = rng.uniform(1.0, 4.5)   # chips on a horizontal edge run along it
        dd = np.hypot((UU[i0:i1, j0:j1] - cu) / sq, VV[i0:i1, j0:j1] - cv) + 2.4 * (n2[i0:i1, j0:j1] - 0.5) * r
        rub[i0:i1, j0:j1] = np.maximum(rub[i0:i1, j0:j1], 1 - R.smoothstep(r * 0.55, r, dd))
    grime = np.maximum(grime, R.smoothstep(930, 985, VV) * (VV < 990) * 0.45)
    # the lower corners of the face and the feet of the pilasters, where a cloth never reaches
    for cu in (150, 850):
        grime = np.maximum(grime, (1 - R.smoothstep(20, 150, np.hypot((UU - cu) * 0.8, VV - 985))) * (0.75 if cu < 500 else 0.5))
    grime = np.maximum(grime, R.smoothstep(780, 985, VV) * (VV < 992) * ((UU < 150) | (UU > 850)) * np.where(UU < 500, 0.7, 0.45))
    grime *= np.clip(1.5 * R.fbm((MH, MW), 30, rng, 4) - 0.25, 0, 1) * (0.55 + 0.9 * n3)

    def stroke(dst, x0, y0, x1, y1, w, s, bow=0.0):
        i0, i1 = int(max(0, (min(y0, y1) - 3 - abs(bow)) * 2)), int(min(MH, (max(y0, y1) + 3 + abs(bow)) * 2))
        j0, j1 = int(max(0, (min(x0, x1) - 3 - abs(bow)) * 2)), int(min(MW, (max(x0, x1) + 3 + abs(bow)) * 2))
        if i1 <= i0 or j1 <= j0:
            return
        uu, vv = UU[i0:i1, j0:j1], VV[i0:i1, j0:j1]
        dx, dy = x1 - x0, y1 - y0
        L2 = dx * dx + dy * dy
        t = np.clip(((uu - x0) * dx + (vv - y0) * dy) / L2, 0, 1)
        L = math.sqrt(L2)
        off = bow * np.sin(np.pi * t)   # a scratch is never a ruled line
        dd = np.hypot(uu - (x0 + t * dx) + off * dy / L, vv - (y0 + t * dy) - off * dx / L)
        line = (1 - R.smoothstep(w * 0.4, w, dd)) * np.clip(np.sin(np.pi * t), 0, 1) ** 0.6 * s
        line *= 0.55 + 0.45 * (n2[i0:i1, j0:j1] > 0.42)   # it skips
        dst[i0:i1, j0:j1] = np.maximum(dst[i0:i1, j0:j1], line)

    scratch = np.zeros_like(rub)
    made = 0
    while made < 26:
        cu, cv = rng.uniform(80, 920), rng.uniform(120, 1080)
        if (abs(cu - 500) < 120 and 700 < cv < 870) or (232 < cu < 768 and 228 < cv < 690):
            continue
        made += 1
        low = cv > 700
        L = rng.uniform(8, 34) if rng.random() < 0.6 else rng.uniform(40, 110)
        a = math.radians(rng.normal(0, 28) + (180 if rng.random() < 0.5 else 0)) if low else rng.uniform(0, math.pi)
        stroke(scratch, cu - math.cos(a) * L / 2, cv - math.sin(a) * L / 2, cu + math.cos(a) * L / 2, cv + math.sin(a) * L / 2,
               rng.uniform(0.22, 0.5), rng.uniform(0.2, 0.6) * (1.0 if L < 40 else 0.6), bow=rng.normal(0, L * 0.04))
    # two long drags along the base, where it was slid across a shelf, and a key's arc beside the power knob
    stroke(scratch, 300, 1016, 640, 1022, 0.5, 0.5, bow=3)
    stroke(scratch, 520, 1064, 900, 1060, 0.45, 0.4, bow=-2)
    stroke(scratch, 745, 880, 790, 968, 0.4, 0.55, bow=9)
    ding = np.zeros_like(rub)
    spots = [(rng.uniform(80, 920), rng.uniform(150, 1080)) for _ in range(60)]
    kept = 0
    for cu, cv in spots:
        inside_grille = 232 < cu < 768 and 228 < cv < 690
        on_parts = (395 < cu < 605 and 715 < cv < 855) or any(math.hypot(cu - u, cv - v) < r * 1.3 for u, v, r in C.KNOBS.values())
        if inside_grille or on_parts or kept >= 19:
            continue
        kept += 1
        r = rng.uniform(1.2, 4.6) if kept % 6 else rng.uniform(5, 8)
        i0, i1 = int(max(0, (cv - r - 2) * 2)), int(min(MH, (cv + r + 2) * 2))
        j0, j1 = int(max(0, (cu - r - 2) * 2)), int(min(MW, (cu + r + 2) * 2))
        if i1 <= i0 or j1 <= j0:
            continue
        dd = np.hypot(UU[i0:i1, j0:j1] - cu, (VV[i0:i1, j0:j1] - cv) * rng.uniform(0.7, 1.4))
        ding[i0:i1, j0:j1] = np.maximum(ding[i0:i1, j0:j1], (1 - R.smoothstep(0, r, dd)) ** 1.4 * (1.0 if r < 5 else 0.5))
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


def lacquered(name, F, tex, prefix, mask, tint, darken=1.0, book=False, grain="v", off=(0.0, 0.0), sat=0.78,
              seed=0.0, coat_tint=(0.96, 0.89, 0.78), figure=1.0, toner=None, tscale=1.35, age=1.0, patchy=0.0):
    """Stained wood under ninety-year-old nitrocellulose lacquer.

    The scan gives the figure (a metre square; tscale draws it a little finer, as a small cabinet's veneer reads); the
    rest is the finish: open pores, shading toner, sun fade, blush, checking along the grain, hairlines from
    dusting, greasy handled patches, dust, and the painted mask's rubbed-through wood, scratches and dings.
    `age` scales the checking and blush (the inlay takes less).
    """
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    xx = m.math("ABSOLUTE", x) if book else x
    xx = m.math("ADD", xx, off[0])
    zz = m.math("ADD", z, off[1])
    # a front projection (the camera only sees fronts and the ledges' tops); depth runs into the grain so a
    # ledge's top shows grain rather than one streak. Grain runs along the scan's u, so "v" puts u on height.
    zy = m.math("SUBTRACT", zz, y)
    along, across = (zy, xx) if grain == "v" else (xx, zy)
    vec = m.comb(m.math("MULTIPLY", along, tscale), m.math("MULTIPLY", across, tscale), 0.0)
    diff = m.image(os.path.join(tex, f"{prefix}_diff.jpg"), vec)
    nor = m.image(os.path.join(tex, f"{prefix}_nor_gl.jpg"), vec, noncolor=True)
    # the finish's own marks never mirror with a book-matched veneer
    zr = m.math("SUBTRACT", z, y)
    f_along, f_across = (zr, x) if grain == "v" else (x, zr)
    muv = front_uv(m, F)
    mk = m.node("ShaderNodeTexImage", extension="EXTEND", interpolation="Linear")
    mk.image = mask
    m.link(muv, mk.inputs["Vector"])
    msep = m.node("ShaderNodeSeparateColor")
    m.link(mk.outputs["Color"], msep.inputs[0])
    g = m.geo()
    nx, ny, nz = m.sep(g.outputs["Normal"])
    nfront = m.math("MULTIPLY", ny, -1.0)
    front = m.smooth(nfront, 0.3, 0.8)
    loose = m.smooth(nfront, 0.02, 0.45)       # the mask's rub and chips wrap onto a rounded edge
    rub_m = m.math("MULTIPLY", msep.outputs[0], loose)
    grime_m = m.math("MULTIPLY", msep.outputs[1], front)
    scr_m = m.math("MULTIPLY", msep.outputs[2], front)
    ding_m = m.math("MULTIPLY", mk.outputs["Alpha"], front)
    # rubbed edges: where the shading normal turns from the front to the side; bare in stretches, intact in others
    aNy = m.math("ABSOLUTE", ny)
    e = m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", m.math("SUBTRACT", m.math("MULTIPLY", aNy, 2.0), 1.0)))
    brk = m.smooth(m.noise(380.0, 3.0, 0.6, seed + 0.3), 0.42, 0.62)
    stretch = m.smooth(m.noise(9.0, 3.0, 0.55, seed + 0.9), 0.40, 0.68)
    edge = m.mul(m.smooth(e, 0.3, 0.85), brk, m.math("ADD", 0.10, m.math("MULTIPLY", stretch, 0.9)))
    rub = m.math("MINIMUM", m.math("ADD", rub_m, m.math("MULTIPLY", edge, 0.9)), 1.0)
    lac = m.math("SUBTRACT", 1.0, rub)          # where the lacquer is still on

    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = sat
    m.link(diff.outputs["Color"], hsv.inputs["Color"])
    raw = hsv.outputs["Color"]
    gam = m.node("ShaderNodeGamma")
    gam.inputs["Gamma"].default_value = 1.0 + 0.35 * figure
    m.link(raw, gam.inputs["Color"])
    stained = m.mix(gam.outputs["Color"], tint, 1.0, "MULTIPLY")
    stained = m.mix(stained, (darken, darken, darken), 1.0, "MULTIPLY")
    blot = m.smooth(m.noise(5.0, 3.0, 0.5, seed + 1.7), 0.38, 0.72)
    stained = m.mix(stained, m.mix(stained, (0.74, 0.72, 0.70), 1.0, "MULTIPLY"), blot)
    if patchy:      # an inlaid line dulls in stretches as dirt and toner build over it
        dull = m.smooth(m.noise(22.0, 3.0, 0.6, seed + 11.0), 0.36, 0.66)
        stained = m.mix(stained, m.mix(stained, (0.50, 0.46, 0.42), 1.0, "MULTIPLY"), m.math("MULTIPLY", dull, patchy))
    amber = m.smooth(m.noise(3.4, 2.0, 0.5, seed + 12.0), 0.35, 0.7)
    stained = m.mix(stained, m.mix(stained, (1.0, 0.90, 0.74), 1.0, "MULTIPLY"), m.math("MULTIPLY", amber, 0.7))
    top_z = (F.ground_v - 40) * S
    fz = m.smooth(z, top_z * 0.45, top_z)
    faded = m.node("ShaderNodeHueSaturation")
    faded.inputs["Saturation"].default_value = 0.85
    faded.inputs["Value"].default_value = 1.18
    m.link(stained, faded.inputs["Color"])
    stained = m.mix(stained, faded.outputs["Color"], m.math("MULTIPLY", fz, 0.55))
    if toner is not None:
        tn = m.node("ShaderNodeTexImage", extension="EXTEND", interpolation="Linear")
        tn.image = toner
        m.link(muv, tn.inputs["Vector"])
        shade = m.mix(stained, (0.36, 0.33, 0.28), 1.0, "MULTIPLY")
        uneven = m.math("ADD", 0.7, m.math("MULTIPLY", m.noise(11.0, 3.0, 0.5, seed + 13.0), 0.6))
        stained = m.mix(stained, shade, m.mul(tn.outputs["Color"], front, uneven))
    # open pores: short dark dashes along the grain, half filled by the finish
    pore = m.smooth(m.noise(1.0, 2.0, 0.5, seed + 20.0, coord=m.comb(m.math("MULTIPLY", along, 230.0),
                                                                     m.math("MULTIPLY", across, 1900.0), 0.0)), 0.57, 0.68)
    stained = m.mix(stained, m.mix(stained, (0.46, 0.41, 0.36), 1.0, "MULTIPLY"), m.math("MULTIPLY", pore, 0.75))
    bare = m.node("ShaderNodeHueSaturation")      # bare walnut is a dry grey-tan, never orange
    bare.inputs["Saturation"].default_value = 0.42
    m.link(diff.outputs["Color"], bare.inputs["Color"])
    worn = m.mix(bare.outputs["Color"], (0.66, 0.56, 0.45), 1.0, "MULTIPLY")
    col = m.mix(stained, worn, m.math("MULTIPLY", rub, 0.8))
    ao = m.node("ShaderNodeAmbientOcclusion", samples=2, only_local=True)
    ao.inputs["Distance"].default_value = 0.010
    col = m.mix(col, m.ramp(ao.outputs["AO"], [(0.25, 0.42), (0.9, 1.0)]), 1.0, "MULTIPLY")
    col = m.mix(col, m.mix(col, (0.58, 0.56, 0.53), 1.0, "MULTIPLY"), grime_m)
    # checking: the lacquer shrank across the grain, so the checks are hairlines along it, in fields, worst
    # toward the top; a finer net of cross breaks joins them where it is oldest. Color and sheen only: at a
    # pixel wide they have no relief to see, and relief made them read as tiles
    field = m.smooth(m.noise(9.0, 3.0, 0.5, seed + 4.1), 0.40, 0.62)
    cc = m.comb(m.math("MULTIPLY", f_across, 300.0), m.math("MULTIPLY", f_along, 26.0), 0.0)
    seg = m.smooth(m.noise(1.0, 1.0, 0.5, seed + 4.4, coord=m.comb(m.math("MULTIPLY", f_across, 120.0),
                                                                   m.math("MULTIPLY", f_along, 15.0), 0.0)), 0.44, 0.60)
    c1 = m.mul(m.lines(cc, 0.075, seed + 4.2), seg, m.math("ADD", 0.35, m.math("MULTIPLY", field, 0.65)))
    net = m.cracks(m.comb(m.math("MULTIPLY", f_across, 420.0), m.math("MULTIPLY", f_along, 190.0), 0.0), 0.12)
    c2 = m.mul(net, field, m.smooth(fz, 0.2, 0.85), 0.62)
    crk = m.mul(m.math("MAXIMUM", c1, c2), lac, age)
    col = m.mix(col, m.mix(col, (0.36, 0.35, 0.34), 1.0, "MULTIPLY"), m.math("MULTIPLY", crk, 0.85))
    # blush: the milky bloom old lacquer takes where damp sat on it
    hz = m.mul(m.smooth(m.noise(6.0, 3.0, 0.6, seed + 15.0), 0.50, 0.78), lac, age)
    col = m.mix(col, (0.36, 0.33, 0.28), m.math("MULTIPLY", hz, 0.08))
    col = m.mix(col, (0.50, 0.43, 0.34), m.math("MULTIPLY", scr_m, 0.6))
    col = m.mix(col, m.mix(col, (0.42, 0.40, 0.38), 1.0, "MULTIPLY"), m.math("MULTIPLY", ding_m, 0.65))
    up = m.smooth(nz, 0.55, 0.95)
    dust = m.math("ADD", m.math("MULTIPLY", m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.55), m.math("MULTIPLY", up, 0.6))
    dust = m.math("MULTIPLY", dust, m.smooth(m.noise(130.0, 3.0, 0.6, seed + 6.0), 0.35, 0.7))
    col = m.mix(col, (0.33, 0.31, 0.28), m.math("MULTIPLY", dust, 0.45))
    speck = m.smooth(m.noise(2000.0, 1.0, 0.5, seed + 6.6), 0.76, 0.82)
    col = m.mix(col, (0.46, 0.44, 0.40), m.mul(speck, m.math("ADD", 0.14, m.math("MULTIPLY", up, 0.6))))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.6

    # the surface: grain telegraphing through, dents, and a slow unevenness no machine leaves
    warp = m.noise(13.0, 2.0, 0.5, seed + 30.0)
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.4
    m.link(nor.outputs["Color"], nm.inputs["Color"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 0.0006
    height = m.add(m.math("MULTIPLY", warp, 0.5), m.math("MULTIPLY", ding_m, -1.0))
    m.link(height, bump.inputs["Height"])
    m.link(nm.outputs["Normal"], bump.inputs["Normal"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])

    # the coat: gone where rubbed through, dull where handled, blushed or checked, glossier where nothing touches it
    smudge = m.smooth(m.noise(14.0, 3.0, 0.55, seed + 2.2), 0.45, 0.78)
    slow = m.smooth(m.noise(4.0, 2.0, 0.5, seed + 2.9), 0.3, 0.75)
    hair = m.smooth(m.noise(1.0, 2.0, 0.5, seed + 40.0, distortion=0.5,
                            coord=m.comb(m.math("MULTIPLY", x, 26.0), m.math("MULTIPLY", zr, 2800.0), 0.0)), 0.68, 0.76)
    m.link(m.math("SUBTRACT", 1.0, m.math("MINIMUM", m.math("ADD", m.math("MULTIPLY", rub, 0.92),
                                                         m.math("MULTIPLY", ding_m, 0.5)), 1.0)), m.bs.inputs["Coat Weight"])
    cr = m.add(0.09, m.math("MULTIPLY", smudge, 0.26), m.math("MULTIPLY", slow, 0.12), m.math("MULTIPLY", hz, 0.22),
               m.math("MULTIPLY", grime_m, 0.25), m.math("MULTIPLY", scr_m, 0.35), m.math("MULTIPLY", crk, 0.32),
               m.math("MULTIPLY", hair, 0.12), m.math("MULTIPLY", rub, 0.3), clamp=True)
    m.link(cr, m.bs.inputs["Coat Roughness"])
    m.link(m.mix(coat_tint, (1, 1, 1), rub), m.bs.inputs["Coat Tint"])
    peel = m.node("ShaderNodeBump")
    peel.inputs["Strength"].default_value = 1.0
    peel.inputs["Distance"].default_value = 0.0006
    ch = m.add(m.math("MULTIPLY", warp, 0.5), m.math("MULTIPLY", m.noise(1500.0, 1.0, 0.5, seed + 8.0), 0.012),
               m.math("MULTIPLY", ding_m, -1.0), m.math("MULTIPLY", scr_m, -0.08))
    m.link(ch, peel.inputs["Height"])
    m.link(peel.outputs["Normal"], m.bs.inputs["Coat Normal"])
    return m.mat


def bakelite(name, base=(0.022, 0.013, 0.009), seed=0.0):
    """Molded phenolic, ninety years handled: browned and dulled where the air got at it, polished back on the
    grip by fingers, dust packed into the knurling."""
    m = R.NT(name)
    mot = m.noise(3000.0, 6.0, 0.6, seed)
    col = m.ramp(mot, [(0.35, tuple(c * 0.75 for c in base)), (0.7, tuple(c * 1.35 for c in base))])
    brown = m.smooth(m.noise(90.0, 3.0, 0.55, seed + 7.0), 0.4, 0.75)
    col = m.mix(col, (0.050, 0.030, 0.017), m.math("MULTIPLY", brown, 0.55))
    ao = m.node("ShaderNodeAmbientOcclusion", samples=2, only_local=True)
    ao.inputs["Distance"].default_value = 0.0025
    cav = m.math("SUBTRACT", 1.0, ao.outputs["AO"])
    dust = m.math("MULTIPLY", m.smooth(cav, 0.12, 0.55), m.smooth(m.noise(2200.0, 4.0, 0.6, seed + 1), 0.36, 0.66))
    col = m.mix(col, (0.20, 0.18, 0.15), m.math("MULTIPLY", dust, 0.42))
    m.link(col, m.bs.inputs["Base Color"])
    g = m.geo()
    nx, ny, nz = m.sep(g.outputs["Normal"])
    edge = m.smooth(m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", ny)), 0.5, 0.95)
    r = m.add(0.24, m.math("MULTIPLY", dust, 0.45), m.math("MULTIPLY", brown, 0.14),
              m.math("MULTIPLY", m.smooth(m.noise(260.0, 3.0, 0.5, seed + 3), 0.45, 0.8), 0.14))
    r = m.math("SUBTRACT", r, m.math("MULTIPLY", edge, 0.13))
    # hairlines from a lifetime of turning, around the axis
    px, py, pz = m.sep(m.node("ShaderNodeTexCoord").outputs["Object"])
    rad = m.math("SQRT", m.math("ADD", m.math("POWER", px, 2.0), m.math("POWER", pz, 2.0)))
    swirl = m.smooth(m.noise(1.0, 2.0, 0.5, seed + 9.0, coord=m.comb(m.math("MULTIPLY", rad, 3500.0), 0.0, 0.0)), 0.6, 0.72)
    r = m.math("ADD", r, m.math("MULTIPLY", swirl, 0.10), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.2
    bump.inputs["Distance"].default_value = 0.0001
    m.link(m.math("ADD", m.noise(12000.0, 2.0, 0.5, seed + 5), m.math("MULTIPLY", swirl, -0.4)), bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def pointer_paint(name):
    m = R.NT(name)
    flake = m.smooth(m.noise(5000.0, 3.0, 0.6, 2.0), 0.30, 0.46)
    m.link(m.mix((0.03, 0.02, 0.015), (0.50, 0.42, 0.28), flake), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.55
    return m.mat


def brass(name, seed=0.0):
    """Stamped sheet brass, lacquered once: brown tarnish in the field and the corners, bright where a thumb and
    a polishing cloth reach the raised rim, a fine stipple in the stamping, a few green-black spots."""
    m = R.NT(name)
    m.bs.inputs["Metallic"].default_value = 1.0
    ao = m.node("ShaderNodeAmbientOcclusion", samples=2, only_local=True)
    ao.inputs["Distance"].default_value = 0.003
    cav = m.smooth(m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.05, 0.45)
    g = m.geo()
    nx, ny, nz = m.sep(g.outputs["Normal"])
    hi = m.smooth(m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", m.math("ADD", m.math("MULTIPLY", m.math("ABSOLUTE", ny), 2.0), -1.0))), 0.4, 0.9)
    cloud = m.smooth(m.noise(70.0, 4.0, 0.6, seed), 0.3, 0.7)
    base = m.mix((0.20, 0.135, 0.062), (0.095, 0.066, 0.036), cloud)
    col = m.mix(base, (0.055, 0.042, 0.024), m.math("MULTIPLY", cav, 0.9))
    polish = m.math("MULTIPLY", hi, m.smooth(m.noise(500.0, 4.0, 0.6, seed + 1), 0.30, 0.6))
    col = m.mix(col, (0.52, 0.38, 0.17), polish)
    spots = m.smooth(m.noise(1700.0, 3.0, 0.5, seed + 4), 0.68, 0.76)
    col = m.mix(col, (0.05, 0.06, 0.04), m.math("MULTIPLY", spots, 0.7))
    m.link(col, m.bs.inputs["Base Color"])
    x, y, z = m.sep(m.obj())
    brush = m.noise(1.0, 2.0, 0.5, seed + 6.0, coord=m.comb(m.math("MULTIPLY", x, 40.0), m.math("MULTIPLY", z, 3000.0), 0.0))
    r = m.add(0.34, m.math("MULTIPLY", cloud, 0.22), m.math("MULTIPLY", brush, 0.10), m.math("MULTIPLY", spots, 0.2),
              m.math("MULTIPLY", cav, 0.25))
    r = m.math("SUBTRACT", r, m.math("MULTIPLY", polish, 0.16), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.00012
    m.link(m.add(m.noise(4200.0, 2.0, 0.5, seed + 8.0), m.math("MULTIPLY", brush, 0.3), m.math("MULTIPLY", spots, 0.5)),
           bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def steel_black(name):
    m = R.NT(name)
    m.bs.inputs["Metallic"].default_value = 0.85
    m.link(m.mix((0.045, 0.042, 0.04), (0.10, 0.07, 0.045), m.noise(2500.0, 3.0, 0.6, 1.0)), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.48
    return m.mat


def cloth(name, tex):
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    # the scan is 267 mm square; grille cloth is woven finer than corduroy
    vec = m.comb(m.math("MULTIPLY", x, 5.0), m.math("MULTIPLY", z, 5.0), 0.0)
    diff = m.image(os.path.join(tex, "cloth_diff.jpg"), vec, ext="REPEAT")
    nor = m.image(os.path.join(tex, "cloth_nor_gl.jpg"), vec, noncolor=True, ext="REPEAT")
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 0.0
    hsv.inputs["Value"].default_value = 1.5
    m.link(diff.outputs["Color"], hsv.inputs["Color"])
    col = m.mix(hsv.outputs["Color"], (0.86, 0.60, 0.24), 1.0, "MULTIPLY")
    stain = m.smooth(m.noise(60.0, 4.0, 0.6, 3.0), 0.52, 0.8)
    col = m.mix(col, m.mix(col, (0.50, 0.45, 0.40), 1.0, "MULTIPLY"), stain)
    fade = m.smooth(m.noise(14.0, 2.0, 0.5, 7.0), 0.4, 0.7)
    col = m.mix(col, m.mix(col, (1.0, 0.94, 0.84), 1.0, "MULTIPLY"), m.math("MULTIPLY", fade, 0.5))
    # dust settles from the top of each opening; a water mark runs down one side
    top = m.smooth(z, (C.GROUND_V - 640) * S, (C.GROUND_V - 240) * S)
    col = m.mix(col, m.mix(col, (0.70, 0.68, 0.66), 1.0, "MULTIPLY"), m.math("MULTIPLY", top, 0.45))
    run = m.smooth(m.noise(1.0, 3.0, 0.6, 5.0, coord=m.comb(m.math("MULTIPLY", x, 55.0), m.math("MULTIPLY", z, 5.0), 0.0)), 0.58, 0.72)
    col = m.mix(col, m.mix(col, (0.60, 0.52, 0.42), 1.0, "MULTIPLY"), m.mul(run, m.smooth(x, 0.01, 0.12)))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.92
    m.bs.inputs["Sheen Weight"].default_value = 0.3
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.2
    m.link(nor.outputs["Color"], nm.inputs["Color"])
    m.link(nm.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def dial_ground(name, lit):
    """Aged celluloid: browned unevenly from one corner and in toward the middle from every edge, foxed, with a
    tide line where damp once stood; lit from behind by the pilot lamp at about 2,600 K."""
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    cx, cz = 0.0, (C.GROUND_V - 789) * S
    dx = m.math("DIVIDE", m.math("SUBTRACT", x, cx), 80 * S)
    dz = m.math("DIVIDE", m.math("SUBTRACT", z, cz), 41 * S)
    d = m.math("SQRT", m.math("ADD", m.math("POWER", dx, 2.0), m.math("POWER", dz, 2.0)))
    wob = m.math("MULTIPLY", m.math("SUBTRACT", m.noise(45.0, 3.0, 0.6, 21.0), 0.5), 0.5)
    edge = m.smooth(m.math("ADD", d, wob), 0.50, 1.15)
    corner = m.smooth(m.add(m.math("MULTIPLY", dx, -0.55), m.math("MULTIPLY", dz, 0.45), wob), 0.15, 1.0)   # upper left
    stain = m.smooth(m.noise(260.0, 5.0, 0.6, 9.0), 0.48, 0.75)
    col = m.mix((0.66, 0.54, 0.33), (0.40, 0.28, 0.14), m.math("MULTIPLY", edge, 0.85))
    col = m.mix(col, (0.36, 0.25, 0.12), m.math("MULTIPLY", corner, 0.6))
    col = m.mix(col, (0.47, 0.36, 0.21), m.math("MULTIPLY", stain, 0.5))
    tide = m.smooth(m.math("ABSOLUTE", m.math("SUBTRACT", m.add(d, m.math("MULTIPLY", wob, 1.4), m.math("MULTIPLY", dx, 0.25)), 0.86)), 0.0, 0.11)
    col = m.mix(col, m.mix(col, (0.84, 0.80, 0.74), 1.0, "MULTIPLY"), m.math("SUBTRACT", 1.0, tide))
    fox = m.smooth(m.noise(1500.0, 2.0, 0.5, 13.0), 0.70, 0.76)
    col = m.mix(col, (0.24, 0.15, 0.07), m.math("MULTIPLY", fox, 0.55))
    grain = m.noise(9000.0, 2.0, 0.5, 3.0)
    col = m.mix(col, m.mix(col, (0.90, 0.90, 0.90), 1.0, "MULTIPLY"), m.math("MULTIPLY", grain, 0.5))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.5
    m.bs.inputs["Subsurface Weight"].default_value = 0.15
    if lit:
        bulb = m.math("SUBTRACT", 1.0, m.smooth(d, 0.0, 1.35))
        through = m.mix((1.0, 0.60, 0.26), (0.55, 0.26, 0.08), m.math("MAXIMUM", m.math("MULTIPLY", stain, 0.5), m.math("MULTIPLY", corner, 0.6)))
        m.link(through, m.bs.inputs["Emission Color"])
        m.link(m.math("ADD", 0.45, m.math("MULTIPLY", bulb, 1.5)), m.bs.inputs["Emission Strength"])
    return m.mat


def glass(name):
    m = R.NT(name)
    m.bs.inputs["Transmission Weight"].default_value = 1.0
    m.bs.inputs["IOR"].default_value = 1.52
    x, y, z = m.sep(m.obj())
    low = m.math("SUBTRACT", 1.0, m.smooth(z, (C.GROUND_V - 830) * S, (C.GROUND_V - 806) * S))   # dust banks on the lower edge
    dust = m.math("MULTIPLY", m.smooth(m.noise(5000.0, 3.0, 0.6, 4.0), 0.52, 0.8), m.math("ADD", 0.6, m.math("MULTIPLY", low, 0.8)))
    prints = m.smooth(m.noise(130.0, 5.0, 0.65, 11.0, distortion=0.6), 0.52, 0.75)
    r = m.add(0.02, m.math("MULTIPLY", dust, 0.13), m.math("MULTIPLY", prints, 0.18), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    return m.mat


def ink(name):
    """The museum frame's sample scale: sepia now, thinned and flaked."""
    m = R.NT(name)
    flake = m.smooth(m.noise(7000.0, 3.0, 0.6, 5.0), 0.24, 0.40)
    thin = m.smooth(m.noise(300.0, 3.0, 0.6, 6.0), 0.3, 0.7)
    m.link(m.mix((0.40, 0.29, 0.16), m.mix((0.10, 0.065, 0.04), (0.17, 0.11, 0.06), thin), flake), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.7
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
    # the right-hand pilaster was cut from another board
    m_dark_r = straight("molding_r", (0.43, 0.34, 0.29), 0.27, 2.6, "v", (0.83, 0.47))
    m_base = straight("base", (0.40, 0.33, 0.30), 0.32, 3.0, "h", (0.55, 0.4))
    m_plinth = straight("plinth", (0.42, 0.35, 0.32), 0.36, 3.5, "h", (0.71, 0.1))
    m_face = lacquered("face", F, tex, "figured", mask, (0.44, 0.41, 0.37), 0.46, True, "v", (0.06, 0.18), seed=4.0, figure=1.5, toner=toner)
    m_inlay = lacquered("inlay", F, tex, "walnut", mask, (1.0, 0.84, 0.58), 1.15, False, "v", (0.3, 0.6), sat=0.3, seed=5.0, age=0.6, patchy=0.85)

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
            rod.data.materials.append(m_dark if side < 0 else m_dark_r)
            ob_fixed.append(rod)
        for v0, v1 in ((626, 646), (976, 992)):
            u0, u1 = (100, 148) if side < 0 else (852, 900)
            blk = R.prism(f"cap{side}{v0}", F, G.rounded_rect(u0, v0, u1, v1, 3), YF - 0.0042, 0.0045)
            R.bevel(blk, 0.0011, 3, 40)
            blk.data.materials.append(m_dark if side < 0 else m_dark_r)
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
    # stamped, not cast: a raised rim round the plate and a raised lip round the window, the field between them sunk
    rim = R.slab("esc_rim", F, f["esc"], [G.resample(G.offset(f["esc"], -6, miter=1.0), 120)], YM - 0.0050, 0.0010, 0.0008, 4)
    lip = R.slab("esc_lip", F, G.offset(f["window"], 5), [f["window"]], YM - 0.0050, 0.0010, 0.0008, 4)
    for o in (rim, lip):
        o.data.materials.append(m_brass)
    esc_parts = [esc, rim, lip]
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
