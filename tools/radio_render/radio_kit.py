"""What the six radios after the cathedral share (RADIOS-DESIGN §2.9, R7c): the front read from design-radios.json so
every sprite registers, a molded front as a height field (plastic and Bakelite sets), turned parts on a lathe, the
painted wear mask, and the finishes that are not lacquered wood. Blender 4.2 LTS in CI only, never on the Mac.
"""
import json
import math
import os

import bmesh
import bpy
import numpy as np

import radio_common as R
import radio_geom as G
from cathedral import front_uv

S = R.S
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
YF = -0.115          # every set's front plane, as the cathedral's


class Spec:
    """One radio's entry in design-radios.json: outlines in viewBox units, controls by id."""

    def __init__(self, rid):
        with open(os.path.join(ROOT, "design-radios.json")) as f:
            d = json.load(f)
        self.r = d["radios"][rid]
        self.view = tuple(self.r["viewBox"])
        self.layers = {L["id"]: L for L in self.r["layers"]}
        self.controls = {c["id"]: c for c in self.r["controls"]}
        self.scale = next(L for L in self.r["layers"] if L["kind"] == "scale")

    def subs(self, lid, steps=16):
        L = self.layers[lid]
        if "d" in L:
            return G.svg_path(L["d"], steps)
        if "cx" in L:
            return [G.circle(L["cx"], L["cy"], L["rx"], 96)]
        return [G.rounded_rect(L["x"], L["y"], L["x"] + L["w"], L["y"] + L["h"], max(L.get("rx", 0), 0.05))]

    def outline(self, lid, n=None, sub=0):
        p = self.subs(lid)[sub]
        return G.resample(p, n) if n else p

    def bbox(self, lid, sub=0):
        p = self.subs(lid)[sub]
        return (min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p))


def wobble(pts, amp, seed):
    """A hand-built outline is never true: move each point by a slow sum of sines (amp in units)."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * math.pi, (2, 4))
    n = len(pts)
    out = []
    for i, (u, v) in enumerate(pts):
        t = 2 * math.pi * i / n
        du = sum(math.sin((k + 1) * t + ph[0][k]) / (k + 1) for k in range(4))
        dv = sum(math.sin((k + 1) * t + ph[1][k]) / (k + 1) for k in range(4))
        out.append((u + amp * du * 0.6, v + amp * dv * 0.6))
    return out


# ------------------------------------------------------------------ signed distances (units; negative inside)


def sd_rrect(U, V, x0, y0, x1, y1, r):
    """A rounded rectangle; r is one radius or (top-left, top-right, bottom-right, bottom-left)."""
    px, py = U - (x0 + x1) / 2, V - (y0 + y1) / 2
    if isinstance(r, (tuple, list)):
        tl, tr, br, bl = r
        rr = np.where(px < 0, np.where(py < 0, tl, bl), np.where(py < 0, tr, br)).astype(np.float32)
    else:
        rr = r
    qx, qy = np.abs(px) - (x1 - x0) / 2 + rr, np.abs(py) - (y1 - y0) / 2 + rr
    return np.minimum(np.maximum(qx, qy), 0) + np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - rr


def sd_circle(U, V, cx, cy, r):
    return np.hypot(U - cx, V - cy) - r


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid(view, cell, margin=6):
    W, H = view
    U = np.arange(-margin, W + margin + cell, cell, dtype=np.float32)
    V = np.arange(-margin, H + margin + cell, cell, dtype=np.float32)
    return np.meshgrid(U, V)


def roundover(d, r):
    """How far (units) a quarter-round of radius r has fallen back at distance d inside the edge."""
    dd = np.clip(d, 0, r)
    return r - np.sqrt(np.maximum(r * r - (r - dd) ** 2, 0))


def relief(name, F, U, V, h, sd, ym, cell):
    """A molded front: h is each grid point's height out of the mapping plane (metres, toward the camera), sd the
    body's signed distance. Points just outside are drawn back onto the outline so the silhouette is a clean curve."""
    gy, gx = np.gradient(sd, cell)
    n = np.sqrt(gx * gx + gy * gy) + 1e-6
    out = sd > 0
    U2 = np.where(out, U - sd * gx / n, U)
    V2 = np.where(out, V - sd * gy / n, V)
    x = (U2 - F.W / 2) * S
    z = (F.ground_v - V2) * S
    y = ym - h
    ok = sd < 1.5 * cell
    q = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    idx = np.arange(U.size).reshape(U.shape)
    quads = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1)[q]
    used = np.unique(quads)
    remap = np.zeros(U.size, np.int64)
    remap[used] = np.arange(len(used))
    co = np.stack([x.ravel()[used], y.ravel()[used], z.ravel()[used]], -1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(co.astype(float).tolist(), [], remap[quads].tolist())
    for p in me.polygons:
        p.use_smooth = True
    me.update()
    print(f"relief {name}: {len(used)} verts, {len(quads)} quads", flush=True)
    return R.link(bpy.data.objects.new(name, me))


# ------------------------------------------------------------------ turned parts


def lathe(name, prof, n=96, closed=False, mod=None):
    """Revolve [(radius m, y m)] about the Y axis through the object's origin. A row at radius 0 is one vertex.
    closed joins the last row to the first (a ring). mod(i, angle) scales row i's radius (flutes, knurling)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rows = []
    for i, (r, y) in enumerate(prof):
        if r <= 1e-9:
            rows.append([bm.verts.new((0, y, 0))])
        else:
            row = []
            for k in range(n):
                a = 2 * math.pi * k / n
                mm = mod(i, a) if mod else 1.0
                row.append(bm.verts.new((r * mm * math.cos(a), y, r * mm * math.sin(a))))
            rows.append(row)
    pairs = list(zip(rows[:-1], rows[1:])) + ([(rows[-1], rows[0])] if closed else [])
    for a, b in pairs:
        if len(a) == 1 and len(b) == 1:
            continue
        for k in range(n):
            j = (k + 1) % n
            if len(a) == 1:
                bm.faces.new([a[0], b[j], b[k]])
            elif len(b) == 1:
                bm.faces.new([a[k], a[j], b[0]])
            else:
                bm.faces.new([a[k], a[j], b[j], b[k]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return R.link(bpy.data.objects.new(name, me))


def fillet(pts, steps=4):
    """Round a lathe profile's corners a little: each inner point becomes a short quadratic arc."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]
        la, lc = math.hypot(b[0] - a[0], b[1] - a[1]), math.hypot(c[0] - b[0], c[1] - b[1])
        t = min(0.3, 0.0012 / max(la, 1e-9)), min(0.3, 0.0012 / max(lc, 1e-9))
        p0 = (b[0] + (a[0] - b[0]) * t[0], b[1] + (a[1] - b[1]) * t[0])
        p1 = (b[0] + (c[0] - b[0]) * t[1], b[1] + (c[1] - b[1]) * t[1])
        for k in range(steps + 1):
            s = k / steps
            out.append(((1 - s) ** 2 * p0[0] + 2 * s * (1 - s) * b[0] + s * s * p1[0],
                        (1 - s) ** 2 * p0[1] + 2 * s * (1 - s) * b[1] + s * s * p1[1]))
    out.append(pts[-1])
    return out


def bezel(name, F, u, v, r_out, r_in, y_back, proud, n=160, lip=0.35):
    """A turned ring standing proud of a face: a rounded outer shoulder, a crown, a step down to the glass."""
    ro, ri = r_out * S, r_in * S
    w = ro - ri
    prof = fillet([(ro, 0.0), (ro, -proud * 0.55), (ro - w * 0.22, -proud * 0.92), (ro - w * 0.5, -proud),
                   (ri + w * 0.2, -proud * 0.9), (ri, -proud * lip), (ri, 0.0)], 5)
    ob = lathe(name, prof, n, closed=True)
    x, z = F.xz(u, v)
    ob.location = (x, y_back, z)
    return ob


def disc(name, F, u, v, r, y_front, depth, n=128, dome=0.0):
    """A flat or slightly domed disc facing the camera."""
    rr = r * S
    prof = [(0.0, -dome)] + [(rr * t, -dome * (1 - t * t)) for t in (0.25, 0.5, 0.7, 0.85, 0.95, 1.0)] + [(rr, depth), (0.0, depth)]
    ob = lathe(name, prof, n)
    x, z = F.xz(u, v)
    ob.location = (x, y_front, z)
    return ob


def put(F, ob, u, v, y_front):
    """Place a part whose front face is at its own y = 0 so that face projects onto (u, v)."""
    x, z = F.at_depth(u, v, y_front)
    ob.location = (x, y_front, z)
    return (x, y_front, z)


def round_knob(name, r_units, depth, flutes=0, flute_depth=0.06, face=0.72, dish=0.0006, n=192, taper=0.94):
    """A molded knob: a skirt against the panel, a grip (fluted or plain), a flat or dished face. Front at y = 0."""
    r = r_units * S
    H = depth
    prof = [(0.0, H), (r, H), (r, H - 0.0012), (r * 0.99, H - 0.002), (r * taper, 0.0022), (r * (taper - 0.03), 0.0009),
            (r * (taper - 0.09), 0.0002), (r * face, 0.0), (r * face * 0.96, dish * 0.6), (r * face * 0.5, dish), (0.0, dish)]
    grip = (3, 4, 5)

    def mod(i, a):
        if flutes and i in grip:
            return 1 - flute_depth * (0.5 + 0.5 * math.cos(a * flutes)) ** 3
        return 1.0

    return lathe(name, prof, n, mod=mod if flutes else None)


def bar(name, parent, r0, r1, w, y=-0.00015, thick=0.0006):
    """A pointer line on a knob's face, from radius r0 to r1 (metres) toward twelve o'clock."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for vv in bm.verts:
        vv.co.x *= w
        vv.co.z = r0 + (vv.co.z + 0.5) * (r1 - r0)
        vv.co.y = y + (vv.co.y + 0.5) * thick
    bm.to_mesh(me)
    bm.free()
    ob = R.link(bpy.data.objects.new(name, me))
    ob.parent = parent
    return ob


def child(ob, parent):
    ob.parent = parent
    return ob


def screw(name, F, u, v, r_units, y, mat, slot_deg=20.0):
    """A round-head slotted screw: a flattened dome and a dark slot."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r_units * S)
    sc = bpy.context.active_object
    sc.name = name
    x, z = F.xz(u, v)
    sc.location = (x, y, z)
    sc.scale = (1, 0.4, 1)
    sc.data.materials.append(mat)
    R.smooth(sc)
    a = math.radians(slot_deg)
    L, w = r_units * 0.95, r_units * 0.16
    c, s = math.cos(a), math.sin(a)
    pts = [(u - L * c + w * s, v - L * s - w * c), (u + L * c + w * s, v + L * s - w * c),
           (u + L * c - w * s, v + L * s + w * c), (u - L * c - w * s, v - L * s + w * c)]
    sl = R.prism(name + "_slot", F, pts, y - r_units * S * 0.42, r_units * S * 0.2)
    sl.data.materials.append(flat("slot_" + name, (0.01, 0.009, 0.008), 0.8))
    return [sc, sl]


# ------------------------------------------------------------------ the painted wear mask


def _dist_pts(UU, VV, pts, rows=None):
    p = np.array(pts, np.float32)
    out = np.full(UU.shape, 1e9, np.float32)
    r0, r1 = rows if rows else (0, UU.shape[0])
    for a in range(r0, r1, 48):
        sl = slice(a, min(a + 48, r1))
        du = UU[sl, :, None] - p[None, None, :, 0]
        dv = VV[sl, :, None] - p[None, None, :, 1]
        out[sl] = np.sqrt(du * du + dv * dv).min(axis=2)
    return out


def wear_mask(name, view, seed, knobs=(), edges=(), palms=(), chips=(), corners=(), keep_out=(), drags=(),
              lift=None, n_scratch=26, n_ding=19, low_v=None, bounds=None):
    """RGBA over the viewBox at 2 px a unit: R rubbed or handled, G grime, B scratches, A dings. Never mirrored: each
    argument says who used the set.

      knobs    (u, v, r, amount, reach, lean, drop): the worn ring round a control and where the fingers landed
      edges    (v0, v1, amount, focus_u, spread): a horizontal edge rubbed worst near focus_u
      palms    (u, v, su, sv, amount): a patch a palm or a sleeve polished
      chips    (u, v, r, squash): small bare chips
      corners  (u, v, radius, amount): grime where a cloth never reached
      keep_out (u0, v0, u1, v1): no scratch or ding starts here (grilles, dials)
      drags    (u0, v0, u1, v1, width, strength, bow): long scratches with a cause
      lift     (outline points, falloff units, [(center_u, spread, amount)]): the top edge it was carried by
    """
    rng = np.random.default_rng(seed)
    W, H = view
    MW, MH = W * 2, H * 2
    U = (np.arange(MW, dtype=np.float32) + 0.5) / 2
    V = (np.arange(MH, dtype=np.float32) + 0.5) / 2
    UU, VV = np.meshgrid(U, V)
    rub = np.zeros((MH, MW), np.float32)
    grime = np.zeros_like(rub)
    n1 = R.fbm((MH, MW), 80, rng, 4)
    n2 = R.fbm((MH, MW), 20, rng, 4)
    n3 = R.fbm((MH, MW), 220, rng, 3)
    breakup = np.clip(1.5 * n1 - 0.22, 0, 1) * (0.6 + 0.4 * n2)
    for u, v, r, amt, reach, lean, drop in knobs:
        d = np.hypot(UU - u, VV - v)
        ring = np.minimum(1.0, 1.3 * R.smoothstep(r * 0.95, r * 1.15, d) * (1 - R.smoothstep(r * 1.35, r * reach, d)))
        side = np.clip(((UU - u) * lean + (VV - v) * drop) / r * 0.55 + 0.45, 0.12, 1)
        rub = np.maximum(rub, ring * side * amt)
        halo = R.smoothstep(r * 1.7, r * 2.3, d) * (1 - R.smoothstep(r * 2.3, r * (reach + 1.0), d))
        grime = np.maximum(grime, halo * (0.3 + 0.4 * amt) * np.clip(side + 0.25, 0, 1))
    if lift:
        pts, fall, humps = lift
        vmax = max(q[1] for q in pts) + fall
        rows = (0, int(min(MH, vmax * 2)))
        dist = _dist_pts(UU, VV, pts, rows)
        along = sum(a * np.exp(-((UU - c) / s) ** 2) for c, s, a in humps)
        rub = np.maximum(rub, (1 - R.smoothstep(fall * 0.14, fall, dist)) * np.clip(0.3 + along, 0, 1) * 0.95)
    for v0, v1, amt, cu, spread in edges:
        along = 0.25 + 0.75 * np.exp(-((UU - cu) / spread) ** 2)
        rub = np.maximum(rub, R.smoothstep(v0 - 4, v0, VV) * (1 - R.smoothstep(v1, v1 + 6, VV)) * np.clip(along, 0, 1) * amt)
    for u, v, su, sv, amt in palms:
        rub = np.maximum(rub, np.exp(-((VV - v) / sv) ** 2 - ((UU - u) / su) ** 2) * amt)
    rub *= breakup
    for cu, cv, r, sq in chips:
        i0, i1 = int(max(0, (cv - r - 2) * 2)), int(min(MH, (cv + r + 2) * 2))
        j0, j1 = int(max(0, (cu - sq * r - 2) * 2)), int(min(MW, (cu + sq * r + 2) * 2))
        if i1 <= i0 or j1 <= j0:
            continue
        dd = np.hypot((UU[i0:i1, j0:j1] - cu) / sq, VV[i0:i1, j0:j1] - cv) + 2.4 * (n2[i0:i1, j0:j1] - 0.5) * r
        rub[i0:i1, j0:j1] = np.maximum(rub[i0:i1, j0:j1], 1 - R.smoothstep(r * 0.55, r, dd))
    for cu, cv, rad, amt in corners:
        grime = np.maximum(grime, (1 - R.smoothstep(rad * 0.13, rad, np.hypot(UU - cu, VV - cv))) * amt)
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
        off = bow * np.sin(np.pi * t)
        dd = np.hypot(uu - (x0 + t * dx) + off * dy / L, vv - (y0 + t * dy) - off * dx / L)
        line = (1 - R.smoothstep(w * 0.4, w, dd)) * np.clip(np.sin(np.pi * t), 0, 1) ** 0.6 * s
        line *= 0.55 + 0.45 * (n2[i0:i1, j0:j1] > 0.42)
        dst[i0:i1, j0:j1] = np.maximum(dst[i0:i1, j0:j1], line)

    b = bounds or (60, 60, W - 60, H - 60)
    inside = lambda u, v: any(x0 < u < x1 and y0 < v < y1 for x0, y0, x1, y1 in keep_out)
    scratch = np.zeros_like(rub)
    made = tries = 0
    while made < n_scratch and tries < 4000:
        tries += 1
        cu, cv = rng.uniform(b[0], b[2]), rng.uniform(b[1], b[3])
        if inside(cu, cv):
            continue
        made += 1
        low = low_v is not None and cv > low_v
        L = rng.uniform(8, 34) if rng.random() < 0.6 else rng.uniform(40, 110)
        a = math.radians(rng.normal(0, 28) + (180 if rng.random() < 0.5 else 0)) if low else rng.uniform(0, math.pi)
        stroke(scratch, cu - math.cos(a) * L / 2, cv - math.sin(a) * L / 2, cu + math.cos(a) * L / 2, cv + math.sin(a) * L / 2,
               rng.uniform(0.22, 0.5), rng.uniform(0.2, 0.6) * (1.0 if L < 40 else 0.6), bow=rng.normal(0, L * 0.04))
    for x0, y0, x1, y1, w, s, bow in drags:
        stroke(scratch, x0, y0, x1, y1, w, s, bow)
    ding = np.zeros_like(rub)
    kept = tries = 0
    while kept < n_ding and tries < 4000:
        tries += 1
        cu, cv = rng.uniform(b[0], b[2]), rng.uniform(b[1], b[3])
        if inside(cu, cv) or any(math.hypot(cu - k[0], cv - k[1]) < k[2] * 1.3 for k in knobs):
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
    return R.write_mask(name, arr)


def toner_mask(name, view, outlines):
    """Shading lacquer feathered in from each outline: [(points, reach units, strength)], 1 px to 2 units."""
    W, H = view
    h, w = H // 2, W // 2
    U = (np.arange(w, dtype=np.float32) + 0.5) * 2
    V = (np.arange(h, dtype=np.float32) + 0.5) * 2
    UU, VV = np.meshgrid(U, V)
    t = np.zeros((h, w), np.float32)
    for pts, reach, amt in outlines:
        t = np.maximum(t, (1 - R.smoothstep(0, reach, _dist_pts(UU, VV, pts))) * amt)
    t = np.kron(t, np.ones((2, 2), np.float32))
    return R.write_mask(name, np.stack([t, t, t, np.ones_like(t)], -1))


# ------------------------------------------------------------------ finishes


def _mask(m, F, mask):
    mk = m.node("ShaderNodeTexImage", extension="EXTEND", interpolation="Linear")
    mk.image = mask
    m.link(front_uv(m, F), mk.inputs["Vector"])
    sp = m.node("ShaderNodeSeparateColor")
    m.link(mk.outputs["Color"], sp.inputs[0])
    nx, ny, nz = m.sep(m.geo().outputs["Normal"])
    front = m.smooth(m.math("MULTIPLY", ny, -1.0), 0.15, 0.7)
    return [m.math("MULTIPLY", s, front) for s in (sp.outputs[0], sp.outputs[1], sp.outputs[2], mk.outputs["Alpha"])]


def flat(name, col, rough=0.6, metallic=0.0):
    m = R.NT(name)
    m.bs.inputs["Base Color"].default_value = tuple(col) + (1,)
    m.bs.inputs["Roughness"].default_value = rough
    m.bs.inputs["Metallic"].default_value = metallic
    return m.mat


def plastic(name, F, mask, base, aged, seed=0.0, k=1.0, rough=0.2, sss=0.0, sun=(0.5, 0.35), yellow=0.8,
            deep_y=None, deep_col=(0.012, 0.011, 0.010), grime_col=(0.20, 0.15, 0.10), chip=None, mottle=0.25,
            swirl=None, coat=0.0):
    """Molded plastic or Bakelite, decades handled: yellowed or browned unevenly (worst where the sun reached), dirt in
    every recess, greasy where fingers went, scuffed dull in fields, hairlines, specks, small chips.

    deep_y: anything molded deeper than this world y is a dark opening (louvers over the speaker).
    swirl (color, amount): the filler's marbling, as in brown Bakelite and catalin.
    """
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    rub_m, grime_m, scr_m, ding_m = _mask(m, F, mask) if mask is not None else (0.0, 0.0, 0.0, 0.0)
    mott = m.noise(1400.0 * k, 4.0, 0.6, seed)
    dk = tuple(c * (1 - mottle) for c in base)
    col = m.mix(dk, base, mott)
    if swirl:
        sw = m.smooth(m.noise(38.0 * k, 5.0, 0.62, seed + 3.0, distortion=2.2), 0.42, 0.62)
        col = m.mix(col, swirl[0], m.math("MULTIPLY", sw, swirl[1]))
    top = F.ground_v * S
    grad = m.add(m.math("MULTIPLY", m.math("DIVIDE", z, top), sun[0]), m.math("MULTIPLY", m.math("DIVIDE", x, 0.23), sun[1]), 0.25)
    cloud = m.smooth(m.noise(7.0 * k, 3.0, 0.55, seed + 1.0), 0.28, 0.76)
    yel = m.math("MULTIPLY", m.math("ADD", m.math("MULTIPLY", grad, 0.55), m.math("MULTIPLY", cloud, 0.6), clamp=True), yellow)
    col = m.mix(col, m.mix(col, aged, 1.0, "MULTIPLY"), yel)
    ao = m.node("ShaderNodeAmbientOcclusion", samples=3, only_local=True)
    ao.inputs["Distance"].default_value = 0.006
    cav = m.smooth(m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.08, 0.6)
    dirt = m.math("MULTIPLY", cav, m.math("ADD", 0.45, m.math("MULTIPLY", m.smooth(m.noise(240.0 * k, 4.0, 0.6, seed + 2.0), 0.3, 0.7), 0.75)))
    dirt = m.math("ADD", m.math("MULTIPLY", dirt, 0.75), m.math("MULTIPLY", grime_m, 0.7), clamp=True)
    col = m.mix(col, m.mix(col, grime_col, 1.0, "MULTIPLY"), dirt)
    col = m.mix(col, m.mix(col, (0.80, 0.72, 0.60), 1.0, "MULTIPLY"), m.math("MULTIPLY", rub_m, 0.6))
    scuff = m.smooth(m.noise(11.0 * k, 4.0, 0.6, seed + 5.0), 0.50, 0.74)
    hair = m.smooth(m.noise(1.0, 2.0, 0.5, seed + 6.0, distortion=0.4,
                            coord=m.comb(m.math("MULTIPLY", x, 30.0), m.math("MULTIPLY", z, 2600.0), 0.0)), 0.66, 0.75)
    hair2 = m.smooth(m.noise(1.0, 2.0, 0.5, seed + 6.5, distortion=0.4,
                             coord=m.comb(m.math("MULTIPLY", m.math("ADD", x, z), 1900.0), m.math("MULTIPLY", m.math("SUBTRACT", x, z), 24.0), 0.0)), 0.70, 0.78)
    hairs = m.math("MAXIMUM", hair, hair2)
    light = chip or tuple(min(1.0, c * 1.5 + 0.05) for c in base)
    col = m.mix(col, light, m.math("MULTIPLY", scr_m, 0.5))
    col = m.mix(col, light, m.math("MULTIPLY", m.smooth(ding_m, 0.35, 0.8), 0.55))
    speck = m.smooth(m.noise(2600.0 * k, 1.0, 0.5, seed + 7.0), 0.75, 0.81)
    col = m.mix(col, (0.10, 0.075, 0.05), m.math("MULTIPLY", speck, 0.45))
    deep = None
    if deep_y is not None:
        deep = m.smooth(y, deep_y, deep_y + 0.0015)
        col = m.mix(col, deep_col, deep)
    m.link(col, m.bs.inputs["Base Color"])
    r = m.add(rough, m.math("MULTIPLY", scuff, 0.20), m.math("MULTIPLY", dirt, 0.42), m.math("MULTIPLY", scr_m, 0.3),
              m.math("MULTIPLY", hairs, 0.14), m.math("MULTIPLY", ding_m, 0.3), m.math("MULTIPLY", yel, 0.06))
    r = m.math("SUBTRACT", r, m.math("MULTIPLY", rub_m, 0.08), clamp=True)
    if deep is not None:
        r = m.math("MAXIMUM", r, m.math("MULTIPLY", deep, 0.95))
    m.link(r, m.bs.inputs["Roughness"])
    if coat:
        # the molding's own skin: on a flat front seen straight on it mirrors only the cards beside the lens, and that
        # veil is what shows every smudge and scuff
        m.bs.inputs["Coat Weight"].default_value = coat
        cr = m.add(0.05, m.math("MULTIPLY", scuff, 0.26), m.math("MULTIPLY", dirt, 0.4), m.math("MULTIPLY", hairs, 0.16),
                   m.math("MULTIPLY", scr_m, 0.3), m.math("MULTIPLY", rub_m, 0.10), clamp=True)
        m.link(cr, m.bs.inputs["Coat Roughness"])
    if sss:
        m.bs.inputs["Subsurface Weight"].default_value = sss
        m.bs.inputs["Subsurface Radius"].default_value = (0.004, 0.003, 0.002)
        m.bs.inputs["Subsurface Scale"].default_value = 0.4
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    bump.inputs["Distance"].default_value = 0.0002
    hgt = m.add(m.math("MULTIPLY", m.noise(2600.0 * k, 2.0, 0.5, seed + 8.0), 0.10), m.math("MULTIPLY", m.noise(60.0 * k, 2.0, 0.5, seed + 9.0), 0.8),
                m.math("MULTIPLY", ding_m, -2.2), m.math("MULTIPLY", scr_m, -0.5), m.math("MULTIPLY", hairs, -0.06))
    m.link(hgt, bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def metal(name, col, seed=0.0, rough=0.16, tarnish=(0.10, 0.07, 0.04), amount=0.5, k=1.0, pit=(0.05, 0.035, 0.02)):
    """Plated or anodized trim: bright where it is wiped, clouded and pitted where it is not, dirt in the corners."""
    m = R.NT(name)
    m.bs.inputs["Metallic"].default_value = 1.0
    ao = m.node("ShaderNodeAmbientOcclusion", samples=2, only_local=True)
    ao.inputs["Distance"].default_value = 0.003
    cav = m.smooth(m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.06, 0.5)
    cloud = m.smooth(m.noise(70.0 * k, 4.0, 0.6, seed), 0.34, 0.74)
    t = m.math("ADD", m.math("MULTIPLY", cloud, amount), m.math("MULTIPLY", cav, 0.8), clamp=True)
    c = m.mix(col, tarnish, m.math("MULTIPLY", t, 0.85))
    pits = m.smooth(m.noise(1900.0 * k, 2.0, 0.5, seed + 4.0), 0.70 - 0.05 * amount, 0.78)
    c = m.mix(c, pit, m.math("MULTIPLY", pits, min(1.0, 0.4 + amount)))
    m.link(c, m.bs.inputs["Base Color"])
    x, y, z = m.sep(m.obj())
    brush = m.noise(1.0, 2.0, 0.5, seed + 6.0, coord=m.comb(m.math("MULTIPLY", x, 40.0), m.math("MULTIPLY", z, 3000.0), 0.0))
    r = m.add(rough, m.math("MULTIPLY", cloud, 0.24 * amount), m.math("MULTIPLY", brush, 0.07), m.math("MULTIPLY", pits, 0.3),
              m.math("MULTIPLY", cav, 0.3), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.3
    bump.inputs["Distance"].default_value = 0.0001
    m.link(m.add(m.math("MULTIPLY", pits, -1.0), m.math("MULTIPLY", brush, 0.2)), bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def cloth(name, tex, tint, z_lo, z_hi, scale=5.0, stain_x=0.01):
    """Grille cloth from the corduroy scan, dyed; dust settles from the top, a water mark runs down one side."""
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    vec = m.comb(m.math("MULTIPLY", x, scale), m.math("MULTIPLY", z, scale), 0.0)
    diff = m.image(os.path.join(tex, "cloth_diff.jpg"), vec, ext="REPEAT")
    nor = m.image(os.path.join(tex, "cloth_nor_gl.jpg"), vec, noncolor=True, ext="REPEAT")
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 0.0
    hsv.inputs["Value"].default_value = 1.5
    m.link(diff.outputs["Color"], hsv.inputs["Color"])
    col = m.mix(hsv.outputs["Color"], tint, 1.0, "MULTIPLY")
    stain = m.smooth(m.noise(60.0, 4.0, 0.6, 3.0), 0.52, 0.8)
    col = m.mix(col, m.mix(col, (0.50, 0.45, 0.40), 1.0, "MULTIPLY"), stain)
    fade = m.smooth(m.noise(14.0, 2.0, 0.5, 7.0), 0.4, 0.7)
    col = m.mix(col, m.mix(col, (1.0, 0.94, 0.84), 1.0, "MULTIPLY"), m.math("MULTIPLY", fade, 0.5))
    top = m.smooth(z, z_lo, z_hi)
    col = m.mix(col, m.mix(col, (0.70, 0.68, 0.66), 1.0, "MULTIPLY"), m.math("MULTIPLY", top, 0.45))
    run = m.smooth(m.noise(1.0, 3.0, 0.6, 5.0, coord=m.comb(m.math("MULTIPLY", x, 55.0), m.math("MULTIPLY", z, 5.0), 0.0)), 0.58, 0.72)
    col = m.mix(col, m.mix(col, (0.60, 0.52, 0.42), 1.0, "MULTIPLY"), m.mul(run, m.smooth(x, stain_x, stain_x + 0.11)))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.92
    m.bs.inputs["Sheen Weight"].default_value = 0.3
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.2
    m.link(nor.outputs["Color"], nm.inputs["Color"])
    m.link(nm.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def dial_ground(name, F, lit, cu, cv, ru, rv, lamp=None, base=(0.50, 0.42, 0.27), edge_col=(0.30, 0.21, 0.11),
                seed=0.0, glow=1.0):
    """Aged celluloid or printed card: browned in from the edge and from one corner, foxed, a tide line where damp
    stood; lit from behind by a pilot lamp near `lamp` (u, v) at about 2,600 K."""
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    cx, cz = F.xz(cu, cv)
    dx = m.math("DIVIDE", m.math("SUBTRACT", x, cx), ru * S)
    dz = m.math("DIVIDE", m.math("SUBTRACT", z, cz), rv * S)
    d = m.math("SQRT", m.math("ADD", m.math("POWER", dx, 2.0), m.math("POWER", dz, 2.0)))
    wob = m.math("MULTIPLY", m.math("SUBTRACT", m.noise(45.0, 3.0, 0.6, 21.0 + seed), 0.5), 0.5)
    edge = m.smooth(m.math("ADD", d, wob), 0.50, 1.12)
    corner = m.smooth(m.add(m.math("MULTIPLY", dx, -0.55), m.math("MULTIPLY", dz, 0.45), wob), 0.15, 1.0)
    stain = m.smooth(m.noise(260.0, 5.0, 0.6, 9.0 + seed), 0.48, 0.75)
    col = m.mix(base, edge_col, m.math("MULTIPLY", edge, 0.85))
    col = m.mix(col, tuple(c * 0.88 for c in edge_col), m.math("MULTIPLY", corner, 0.55))
    col = m.mix(col, tuple((a + b) / 2 for a, b in zip(base, edge_col)), m.math("MULTIPLY", stain, 0.4))
    tide = m.smooth(m.math("ABSOLUTE", m.math("SUBTRACT", m.add(d, m.math("MULTIPLY", wob, 1.4), m.math("MULTIPLY", dx, 0.25)), 0.80)), 0.0, 0.09)
    col = m.mix(col, m.mix(col, (0.86, 0.82, 0.76), 1.0, "MULTIPLY"), m.math("SUBTRACT", 1.0, tide))
    fox = m.smooth(m.noise(1500.0, 2.0, 0.5, 13.0 + seed), 0.70, 0.76)
    col = m.mix(col, (0.24, 0.15, 0.07), m.math("MULTIPLY", fox, 0.5))
    grain = m.noise(9000.0, 2.0, 0.5, 3.0)
    col = m.mix(col, m.mix(col, (0.90, 0.90, 0.90), 1.0, "MULTIPLY"), m.math("MULTIPLY", grain, 0.5))
    m.link(col, m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.5
    m.bs.inputs["Subsurface Weight"].default_value = 0.15
    if lit:
        lu, lv = lamp or (cu, cv)
        lx, lz = F.xz(lu, lv)
        ld = m.math("SQRT", m.math("ADD", m.math("POWER", m.math("DIVIDE", m.math("SUBTRACT", x, lx), ru * S), 2.0),
                                   m.math("POWER", m.math("DIVIDE", m.math("SUBTRACT", z, lz), rv * S), 2.0)))
        bulb = m.math("SUBTRACT", 1.0, m.smooth(ld, 0.0, 1.5))
        through = m.mix((1.0, 0.62, 0.28), (0.55, 0.27, 0.09), m.math("MAXIMUM", m.math("MULTIPLY", stain, 0.5), m.math("MULTIPLY", edge, 0.6)))
        m.link(through, m.bs.inputs["Emission Color"])
        # gentle: under AgX a stronger lamp washes the celluloid to white and the scale printed over it loses its ground
        m.link(m.math("MULTIPLY", m.math("ADD", 0.20, m.math("MULTIPLY", bulb, 0.7)), glow), m.bs.inputs["Emission Strength"])
    return m.mat


def clear(ob):
    """A crystal lets the key through: path-traced refraction would leave the dial under it in the dark."""
    ob.visible_shadow = False
    return ob


def glass(name, z_low0, z_low1, seed=0.0):
    """Window glass: dust banked on the lower edge, fingerprints. z_low0..z_low1 (world) is where the bank fades."""
    m = R.NT(name)
    m.bs.inputs["Transmission Weight"].default_value = 1.0
    m.bs.inputs["IOR"].default_value = 1.52
    x, y, z = m.sep(m.obj())
    low = m.math("SUBTRACT", 1.0, m.smooth(z, z_low0, z_low1))
    dust = m.math("MULTIPLY", m.smooth(m.noise(5000.0, 3.0, 0.6, 4.0 + seed), 0.52, 0.8), m.math("ADD", 0.6, m.math("MULTIPLY", low, 0.8)))
    prints = m.smooth(m.noise(130.0, 5.0, 0.65, 11.0 + seed, distortion=0.6), 0.52, 0.75)
    r = m.add(0.02, m.math("MULTIPLY", dust, 0.13), m.math("MULTIPLY", prints, 0.18), clamp=True)
    m.link(r, m.bs.inputs["Roughness"])
    return m.mat


def rubber(name):
    m = R.NT(name)
    m.link(m.mix((0.02, 0.018, 0.016), (0.06, 0.055, 0.05), m.smooth(m.noise(900.0, 3.0, 0.6, 2.0), 0.4, 0.8)), m.bs.inputs["Base Color"])
    m.bs.inputs["Roughness"].default_value = 0.85
    return m.mat


# ------------------------------------------------------------------ the museum frame's sample scale (never shipped)


def print_scale(F, sc, y, font_path, mat, marks=7, at=0.38, needle_mat=None, hub_mat=None):
    """A 30-minute item's Episode band as §2.6 prints it: ticks and numerals, the needle, and its hub."""
    font = bpy.data.fonts.load(font_path)
    out = []

    def label(k, u, v):
        cu = bpy.data.curves.new(f"num{k}", "FONT")
        cu.body = str(k * 5)
        cu.font = font
        cu.size = sc["size"] * S
        cu.space_character = 1.06
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        tx = R.link(bpy.data.objects.new(f"num{k}", cu))
        x, z = F.xz(u, v)
        tx.location = (x, y, z)
        tx.rotation_euler = (math.pi / 2, 0, 0)
        tx.data.materials.append(mat)
        out.append(tx)

    def quad(nm, pts, yy, m):
        o = R.prism(nm, F, pts, yy, 0.00004)
        o.data.materials.append(m)
        out.append(o)

    nd = sc["needle"]
    nm_ = needle_mat or mat
    if sc["shape"] == "arc":
        c = sc["c"]

        def pt(t, rr):
            a = math.radians(sc["fromDeg"] + (sc["toDeg"] - sc["fromDeg"]) * t)
            return c[0] + rr * math.sin(a), c[1] - rr * math.cos(a), a

        for k in range(marks):
            t = k / (marks - 1)
            u0, v0, a = pt(t, sc["r"])
            u1, v1, _ = pt(t, sc["r"] + sc["tick"])
            nx, nv = math.cos(a) * 1.4, math.sin(a) * 1.4
            quad(f"tick{k}", [(u0 - nx, v0 - nv), (u0 + nx, v0 + nv), (u1 + nx, v1 + nv), (u1 - nx, v1 - nv)], y, mat)
            ut, vt, _ = pt(t, sc["textR"])
            label(k, ut, vt)
        a = math.radians(sc["fromDeg"] + (sc["toDeg"] - sc["fromDeg"]) * at)
        pu, pv = nd["pivot"]
        tu, tv = pu + nd["len"] * math.sin(a), pv - nd["len"] * math.cos(a)
        nx, nv = math.cos(a) * nd["width"] / 2, math.sin(a) * nd["width"] / 2
        quad("needle", [(pu - nx, pv - nv), (pu + nx, pv + nv), (tu + nx, tv + nv), (tu - nx, tv - nv)], y - 0.0003, nm_)
        if nd.get("hub"):
            quad("hub", G.circle(pu, pv, nd["hub"], 32), y - 0.0004, hub_mat or nm_)
    else:
        (u0, v0), (u1, v1) = sc["from"], sc["to"]
        for k in range(marks):
            t = k / (marks - 1)
            u = u0 + (u1 - u0) * t
            quad(f"tick{k}", [(u - 1.4, v0), (u + 1.4, v0), (u + 1.4, v0 + sc["tick"]), (u - 1.4, v0 + sc["tick"])], y, mat)
            label(k, u, v0 + sc["textDy"])
        u = u0 + (u1 - u0) * at
        w, yy, ln = nd["width"] / 2, nd["y"], nd["len"] / 2
        quad("needle", [(u - w, yy - ln), (u + w, yy - ln), (u + w, yy + ln), (u - w, yy + ln)], y - 0.0003, nm_)
    return out


def perforated(name, F, col, box, pitch=9.0, hole=0.34, seed=0.0, tarnish=(0.16, 0.11, 0.05)):
    """Punched sheet metal: staggered round holes inside box (u0, v0, u1, v1), a plain border outside it; lint in the
    holes, a dulled field, pits."""
    m = R.NT(name)
    m.bs.inputs["Metallic"].default_value = 1.0
    x, y, z = m.sep(m.obj())
    p = pitch * S
    row = m.math("DIVIDE", z, p * 0.866)
    odd = m.math("MODULO", m.math("FLOOR", row), 2.0)
    fx = m.math("SUBTRACT", m.math("FRACT", m.add(m.math("DIVIDE", x, p), m.math("MULTIPLY", odd, 0.5), 200.0)), 0.5)
    fz = m.math("MULTIPLY", m.math("SUBTRACT", m.math("FRACT", row), 0.5), 0.866)
    d = m.math("SQRT", m.math("ADD", m.math("POWER", fx, 2.0), m.math("POWER", fz, 2.0)))
    (x0, z1), (x1, z0) = F.xz(box[0], box[1]), F.xz(box[2], box[3])
    e = 2 * S
    inb = m.mul(m.smooth(x, x0, x0 + e), m.math("SUBTRACT", 1.0, m.smooth(x, x1 - e, x1)),
                m.smooth(z, z0, z0 + e), m.math("SUBTRACT", 1.0, m.smooth(z, z1 - e, z1)))
    holes = m.math("MULTIPLY", m.math("SUBTRACT", 1.0, m.smooth(d, hole * 0.82, hole)), inb)
    cloud = m.smooth(m.noise(55.0, 4.0, 0.6, seed), 0.34, 0.74)
    c = m.mix(col, tarnish, m.math("MULTIPLY", cloud, 0.6))
    pits = m.smooth(m.noise(1700.0, 2.0, 0.5, seed + 4.0), 0.70, 0.78)
    c = m.mix(c, (0.06, 0.04, 0.02), m.math("MULTIPLY", pits, 0.7))
    lint = m.smooth(m.noise(900.0, 3.0, 0.6, seed + 5.0), 0.45, 0.75)
    c = m.mix(c, m.mix((0.008, 0.007, 0.006), (0.10, 0.09, 0.075), m.math("MULTIPLY", lint, 0.6)), holes)
    m.link(c, m.bs.inputs["Base Color"])
    m.link(m.math("SUBTRACT", 1.0, holes), m.bs.inputs["Metallic"])
    m.link(m.add(0.24, m.math("MULTIPLY", cloud, 0.2), m.math("MULTIPLY", pits, 0.3), m.math("MULTIPLY", holes, 0.6), clamp=True),
           m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 0.0006
    dent = m.noise(26.0, 2.0, 0.5, seed + 9.0)
    m.link(m.add(m.math("MULTIPLY", m.smooth(d, hole * 0.7, hole * 1.25), 1.0), m.math("MULTIPLY", dent, 0.5), m.math("MULTIPLY", pits, -0.1)),
           bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def leather(name, col=(0.11, 0.05, 0.025), seed=0.0):
    """A leather handle: pebbled grain, darkened and polished where a hand carried it, pale and dry at the edges."""
    m = R.NT(name)
    x, y, z = m.sep(m.obj())
    grain = m.noise(1500.0, 3.0, 0.6, seed)
    vor = m.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
    vor.inputs["Scale"].default_value = 900.0
    m.link(m.obj(), vor.inputs["Vector"])
    crease = m.math("SUBTRACT", 1.0, m.smooth(vor.outputs["Distance"], 0.0, 0.12))
    nx, ny, nz = m.sep(m.geo().outputs["Normal"])
    edge = m.smooth(m.math("SUBTRACT", 1.0, m.math("ABSOLUTE", m.math("ADD", m.math("MULTIPLY", m.math("ABSOLUTE", ny), 2.0), -1.0))), 0.35, 0.9)
    hand = m.math("SUBTRACT", 1.0, m.smooth(m.math("ABSOLUTE", m.math("ADD", x, 0.02)), 0.03, 0.11))
    c = m.mix(tuple(v * 0.7 for v in col), col, grain)
    c = m.mix(c, tuple(v * 0.45 for v in col), m.math("MULTIPLY", hand, 0.7))
    c = m.mix(c, (0.30, 0.19, 0.11), m.mul(edge, m.smooth(m.noise(300.0, 3.0, 0.6, seed + 2.0), 0.35, 0.65), 0.8))
    c = m.mix(c, tuple(v * 0.5 for v in col), m.math("MULTIPLY", crease, 0.6))
    m.link(c, m.bs.inputs["Base Color"])
    m.link(m.add(0.62, m.math("MULTIPLY", hand, -0.3), m.math("MULTIPLY", edge, 0.2), clamp=True), m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.7
    bump.inputs["Distance"].default_value = 0.0003
    m.link(m.add(m.math("MULTIPLY", crease, -1.0), m.math("MULTIPLY", grain, 0.4), m.math("MULTIPLY", m.noise(40.0, 2.0, 0.5, seed + 3.0), 1.5)),
           bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def wheel(name, r_units, thick=0.007, teeth=60, rings=(0.34, 0.5, 0.66)):
    """A thumbwheel facing the camera: a knurled rim, a face turned with shallow rings, a raised cap. Front at y = 0.
    Returns (rim, face, cap): three objects so each takes its own metal."""
    r = r_units * S
    rim = lathe(name + "_rim", [(r * 0.80, thick), (r, thick), (r, 0.0012), (r * 0.985, 0.0004), (r * 0.86, 0.0002), (r * 0.80, 0.0007)], teeth * 4, closed=True,
                mod=lambda i, a: (1 - 0.022 * abs(math.sin(a * teeth / 2)) ** 0.7) if i in (1, 2, 3) else 1.0)
    prof = [(0.0, 0.0006)]
    for t in rings:
        prof += [(r * (t - 0.03), 0.0006), (r * (t - 0.012), 0.0011), (r * (t + 0.012), 0.0011), (r * (t + 0.03), 0.0006)]
    prof += [(r * 0.81, 0.0006), (r * 0.81, thick), (0.0, thick)]
    face = child(lathe(name + "_face", prof, 128), rim)
    cap = child(lathe(name + "_cap", [(0.0, -0.0012), (r * 0.10, -0.0011), (r * 0.17, -0.0006), (r * 0.20, 0.0002), (r * 0.20, 0.0008), (0.0, 0.0008)], 48), rim)
    return rim, face, cap
