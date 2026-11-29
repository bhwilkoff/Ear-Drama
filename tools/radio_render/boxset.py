"""The battery set (1923-1927): a mahogany box with a lifting lid on a plinth, a black phenolic panel carrying three
graduated dials, a rheostat, a bat-handled switch and two jacks, and a gooseneck horn speaker standing on the lid
(RADIOS-DESIGN §2.9, R7c). Our own form: no maker, badge or lettering. The front is read from design-radios.json.
No pilot lamp and no dial glass: the scale is engraved in the panel, so the dial ground is the panel itself.

Wear, never mirrored: the middle dial was the one tuned, so the panel is greasy and scratched round it; the lid was
lifted at its left to change tubes; the plinth's front edge took the knocks right of center; the horn's rim is
rubbed where it was carried.
"""
import math

import bpy

import radio_common as R
import radio_geom as G
import radio_kit as K
from cathedral import lacquered

S = R.S
SP = K.Spec("boxset")
VIEW = SP.view
GROUND_V = 876
AIM_V = 520
YM = K.YF
DEPTH = 0.20


def graduated(name, F, r, seed=0.0):
    """A molded black dial: fifty engraved divisions over its upper half, filled white once and yellowed since."""
    m = R.NT(name)
    px, py, pz = m.sep(m.node("ShaderNodeTexCoord").outputs["Object"])
    rad = m.math("DIVIDE", m.math("SQRT", m.math("ADD", m.math("POWER", px, 2.0), m.math("POWER", pz, 2.0))), r)
    a = m.math("ARCTAN2", px, pz)
    t = m.math("MULTIPLY", a, 50.0 / (math.pi / 2) / 2)
    near = lambda v, lo, hi: m.math("SUBTRACT", 1.0, m.smooth(m.math("ABSOLUTE", m.math("SUBTRACT", m.math("FRACT", v), 0.5)), lo, hi))
    minor = near(m.math("ADD", t, 1000.5), 0.10, 0.17)
    major = near(m.math("ADD", m.math("DIVIDE", t, 5.0), 200.5), 0.035, 0.05)
    band = lambda lo, hi: m.math("MULTIPLY", m.smooth(rad, lo, lo + 0.012), m.math("SUBTRACT", 1.0, m.smooth(rad, hi, hi + 0.012)))
    arc = m.math("SUBTRACT", 1.0, m.smooth(m.math("ABSOLUTE", a), math.pi / 2 + 0.02, math.pi / 2 + 0.04))
    marks = m.math("MULTIPLY", m.math("MAXIMUM", m.math("MULTIPLY", minor, band(0.84, 0.95)), m.math("MULTIPLY", major, band(0.76, 0.95))), arc)
    worn = m.smooth(m.noise(700.0, 3.0, 0.6, seed + 1.0), 0.30, 0.55)
    mott = m.noise(3000.0, 4.0, 0.6, seed)
    col = m.mix((0.010, 0.009, 0.008), (0.022, 0.019, 0.016), mott)
    brown = m.smooth(m.noise(90.0, 3.0, 0.55, seed + 7.0), 0.4, 0.75)
    col = m.mix(col, (0.045, 0.030, 0.018), m.math("MULTIPLY", brown, 0.5))
    ao = m.node("ShaderNodeAmbientOcclusion", samples=2, only_local=True)
    ao.inputs["Distance"].default_value = 0.0025
    dust = m.math("MULTIPLY", m.smooth(m.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.12, 0.55), m.smooth(m.noise(2200.0, 4.0, 0.6, seed + 2.0), 0.36, 0.66))
    col = m.mix(col, (0.20, 0.18, 0.15), m.math("MULTIPLY", dust, 0.45))
    col = m.mix(col, (0.62, 0.55, 0.40), m.math("MULTIPLY", marks, m.math("ADD", 0.45, m.math("MULTIPLY", worn, 0.55))))
    m.link(col, m.bs.inputs["Base Color"])
    swirl = m.smooth(m.noise(1.0, 2.0, 0.5, seed + 9.0, coord=m.comb(m.math("MULTIPLY", rad, 160.0), 0.0, 0.0)), 0.6, 0.72)
    rr = m.add(0.22, m.math("MULTIPLY", dust, 0.45), m.math("MULTIPLY", brown, 0.14), m.math("MULTIPLY", swirl, 0.10), m.math("MULTIPLY", marks, 0.3), clamp=True)
    m.link(rr, m.bs.inputs["Roughness"])
    bump = m.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.4
    bump.inputs["Distance"].default_value = 0.0002
    m.link(m.add(m.math("MULTIPLY", marks, -1.0), m.math("MULTIPLY", swirl, -0.2), m.math("MULTIPLY", m.noise(9000.0, 2.0, 0.5, seed + 5.0), 0.2)), bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bs.inputs["Normal"])
    return m.mat


def dial_disc(name, r_units, H=0.020, teeth=48):
    """A skirted dial: a thin disc with a beveled, graduated rim and a knurled knob at its center. Front at y = 0."""
    r = r_units * S
    prof = [(0.0, H), (r, H), (r, H - 0.0012), (r * 0.97, H - 0.0022), (r * 0.74, H - 0.0058), (r * 0.56, H - 0.0062), (r * 0.52, H - 0.0068),
            (r * 0.50, H - 0.0085), (r * 0.49, 0.0045), (r * 0.47, 0.0026), (r * 0.42, 0.0012), (r * 0.30, 0.0003), (r * 0.12, 0.0), (0.0, 0.0)]
    return K.lathe(name, prof, teeth * 4, mod=lambda i, a: (1 - 0.03 * abs(math.sin(a * teeth / 2)) ** 0.7) if i in (7, 8, 9) else 1.0)


def build(F, tex, fonts, work):
    C = SP.controls
    tu, tv = C["tune"]["at"]
    gu, gv = C["power"]["at"]
    Ls = SP.layers
    trims = [(Ls[k]["at"][0], Ls[k]["at"][1], Ls[k]["r"], Ls[k]["deg"]) for k in ("trim-l", "trim-r")]
    rh = Ls["rheostat"]
    mask = K.wear_mask(
        "boxset_wear", VIEW, 1925,
        knobs=[(tu, tv, 96, 0.9, 1.5, 0.6, 0.7), (gu, gv, 24, 1.0, 2.4, 0.5, 0.8), (rh["at"][0], rh["at"][1], 32, 0.5, 1.9, -0.4, 0.8),
               (trims[1][0], trims[1][1], 96, 0.35, 1.5, 0.5, 0.6)],
        edges=[(462, 471, 0.85, 240, 240), (816, 828, 0.85, 660, 220), (866, 877, 0.6, 420, 300), (428, 436, 0.6, 300, 260)],
        palms=[(300, 448, 190, 9, 0.75), (500, 720, 110, 22, 0.45)],
        chips=[(972, 462, 4, 1.4), (34, 440, 3.5, 1.6), (978, 824, 4.5, 1.3), (24, 868, 4, 1.5), (520, 820, 3, 4.0), (760, 874, 3, 3.5),
               (48, 600, 2.5, 0.8), (952, 700, 3, 0.8), (640, 468, 2.5, 3.5)],
        corners=[(86, 796, 60, 0.6), (914, 796, 55, 0.45), (86, 492, 45, 0.4), (50, 826, 80, 0.55), (950, 826, 70, 0.4)],
        keep_out=[(tu - 100, tv - 100, tu + 100, tv + 100), (125, 540, 325, 740), (675, 540, 875, 740)],
        drags=[(140, 846, 560, 852, 0.5, 0.55, 3), (590, 560, 664, 610, 0.35, 0.5, 6), (330, 520, 410, 600, 0.3, 0.45, -5), (700, 772, 880, 790, 0.3, 0.4, 2)],
        n_scratch=40, n_ding=22, low_v=810, bounds=(40, 436, 960, 870))

    wood = lambda n, dk, seed, off: lacquered(n, F, tex, "walnut", mask, (0.50, 0.31, 0.24), dk, False, "h", off, seed=seed, sat=0.9, coat_tint=(0.97, 0.86, 0.74))
    m_frame, m_lid, m_plinth = wood("frame", 0.46, 61.0, (0.11, 0.2)), wood("lid", 0.42, 62.0, (0.47, 0.6)), wood("plinth", 0.40, 63.0, (0.73, 0.1))
    m_panel = K.plastic("phenolic", F, mask, (0.016, 0.014, 0.012), (2.4, 2.0, 1.5), seed=64.0, rough=0.24, sun=(0.3, 0.3), yellow=0.45, mottle=0.3,
                        chip=(0.16, 0.13, 0.10), grime_col=(0.55, 0.5, 0.42))
    m_nickel = K.metal("nickel", (0.62, 0.60, 0.55), seed=65.0, rough=0.2, tarnish=(0.20, 0.17, 0.12), amount=0.65)
    m_horn = K.plastic("horn", F, None, (0.022, 0.018, 0.015), (2.0, 1.8, 1.5), seed=66.0, rough=0.26, yellow=0.5, mottle=0.4, grime_col=(0.5, 0.45, 0.38))
    fixed = []

    fo = K.wobble(SP.outline("frame", 200), 0.6, 51)
    pb = SP.bbox("panel")
    front = R.slab("frame", F, fo, [G.rounded_rect(pb[0] + 2, pb[1] + 2, pb[2] - 2, pb[3] - 2, 4)], YM - 0.006 + 0.007, 0.007, 0.003, 4)
    front.data.materials.append(m_frame)
    body = R.prism("body", F, fo, YM + 0.008, DEPTH - 0.008)
    body.data.materials.append(m_frame)
    fixed += [front, body]
    for nm, proud, mat, bev in (("lid", 0.013, m_lid, 0.004), ("plinth", 0.016, m_plinth, 0.0045)):
        b = SP.bbox(nm)
        o = R.prism(nm, F, K.wobble(G.resample(G.rounded_rect(b[0], b[1], b[2], b[3], 5), 120), 0.5, 52 + len(nm)), YM - proud, DEPTH + 2 * proud)
        R.bevel(o, bev, 5, 40)
        o.data.materials.append(mat)
        fixed.append(o)

    panel = R.prism("panel", F, G.rounded_rect(pb[0] - 3, pb[1] - 3, pb[2] + 3, pb[3] + 3, 4), YM, 0.004)
    panel.data.materials.append(m_panel)
    fixed.append(panel)
    for i, s in enumerate(SP.subs("screws")):
        b = SP.bbox("screws", i)
        fixed += K.screw(f"screw{i}", F, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 6.5, YM, m_nickel, slot_deg=(20, -35, 70, 5, -60)[i])
    m_fill = K.flat("engrave_fill", (0.60, 0.54, 0.40), 0.7)
    for i, tri in enumerate(SP.subs("index")):
        ix = R.prism(f"index{i}", F, tri, YM - 0.00005, 0.0001)
        ix.data.materials.append(m_fill)
        fixed.append(ix)
    for k in ("jack-l", "jack-r"):
        j = Ls[k]
        jr = K.bezel(k, F, j["cx"], j["cy"], j["rx"], 7, YM, 0.003, n=48)
        jr.data.materials.append(m_nickel)
        jh = K.disc(k + "_hole", F, j["cx"], j["cy"], 7.5, YM - 0.0002, 0.0003, n=24)
        jh.data.materials.append(K.flat("hole_" + k, (0.006, 0.006, 0.006), 0.8))
        fixed += [jr, jh]

    m_disc = graduated("dial_black", F, 96 * S)
    for i, (u, v, r, deg) in enumerate(trims):
        d = dial_disc(f"trim{i}", r)
        K.put(F, d, u, v, YM - 0.020)
        d.rotation_euler = (0, math.radians(deg), 0)
        d.data.materials.append(graduated(f"trim_black{i}", F, r * S, seed=3.0 + i))
        fixed.append(d)
    rk = K.round_knob("rheostat", rh["r"], 0.015, face=0.72, dish=0.0004)
    K.put(F, rk, rh["at"][0], rh["at"][1], YM - 0.015)
    rk.rotation_euler = (0, math.radians(rh["deg"]), 0)
    rk.data.materials.append(K.plastic("knob_black", F, None, (0.014, 0.012, 0.011), (2.0, 1.7, 1.3), seed=67.0, rough=0.2, yellow=0.4, mottle=0.3))
    rb = K.bar("rheostat_bar", rk, -rh["r"] * S * 0.15, rh["r"] * S * 0.92, rh["r"] * S * 0.13, y=-0.0002, thick=0.0006)
    rb.data.materials.append(m_fill)
    fixed += [rk, rb]

    # the switch: washer and nut stay; the bat is the live part, drawn up (on) and turned by the client
    wz = K.disc("washer", F, gu, gv, 24, YM - 0.0012, 0.0012, n=64)
    nut = K.lathe("nut", [(0.0, 0.0), (15.6 * S, 0.0), (15.6 * S, 0.0030), (0.0, 0.0030)], 6)
    x, z = F.xz(gu, gv)
    nut.location = (x, YM - 0.0042, z)
    nut.rotation_euler = (0, math.radians(17), 0)
    for p in nut.data.polygons:
        p.use_smooth = False
    for o in (wz, nut):
        o.data.materials.append(m_nickel)
    fixed += [wz, nut]
    Lb = 0.0205
    bat = K.lathe("bat", [(0.0, -Lb - 0.0034), (0.0020, -Lb - 0.0028), (0.0032, -Lb - 0.0012), (0.0035, -Lb + 0.0006), (0.0031, -Lb + 0.0026),
                          (0.0026, -Lb * 0.5), (0.0021, -0.0006), (0.0021, 0.0004), (0.0, 0.0004)], 48)
    bat.rotation_euler = (math.radians(-56), 0, 0)
    bat.data.materials.append(K.metal("nickel_bat", (0.62, 0.60, 0.55), seed=68.0, rough=0.16, tarnish=(0.20, 0.17, 0.12), amount=0.5))
    bc = K.put(F, bat, gu, gv, YM - 0.0042)
    td = dial_disc("tune_disc", C["tune"]["r"])
    td.data.materials.append(m_disc)
    tc = K.put(F, td, tu, tv, YM - 0.020)
    knobs = {"tune": {"objects": [td], "center": tc, "r": C["tune"]["r"]}, "power": {"objects": [bat], "center": bc, "r": 44}}

    # the horn: a flared bell turned toward the listener's left, a neck, a weighted foot on the lid
    bell = Ls["bell"]
    Rm, r0, Lh = bell["ry"] * S, 0.011, 0.13
    kx = math.log(Rm / r0)
    prof = [(r0 * math.exp(kx * (i / 28) ** 0.8), Lh * (1 - i / 28)) for i in range(29)]
    prof += [(Rm * 1.012, -0.0022), (Rm * 1.0, -0.0042), (Rm * 0.985, -0.0026)]
    hb = K.lathe("bell", prof, 160)
    hb.rotation_euler = (math.radians(-9), 0, math.radians(-30))
    yb = YM + 0.045
    hx, hz = F.at_depth(bell["cx"], bell["cy"], yb)
    hb.location = (hx, yb, hz)
    hb.data.materials.append(m_horn)
    yn = YM + 0.150
    ft = Ls["foot"]
    fb = SP.bbox("foot")
    fu = (fb[0] + fb[2]) / 2
    neck = R.tube("neck", F, [(fu, fb[1] + 4), (fu + 2, 345), (fu + 8, 292), (fu + 14, 258)], yn, 13 * S, res=8)
    neck.data.materials.append(m_horn)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=(fb[2] - fb[0]) / 2 * S)
    foot = bpy.context.active_object
    foot.name = "horn_foot"
    x, z = F.xz(fu, fb[3])
    foot.location = (x, yn, z)
    foot.scale = (1, 1, 0.56)
    foot.data.materials.append(m_horn)
    R.smooth(foot)
    cb = SP.bbox("collar")
    col = R.tube("collar", F, [(fu, cb[1]), (fu, cb[3])], yn, 16 * S, res=8)
    col.data.materials.append(m_nickel)
    fixed += [hb, neck, foot, col]

    sc = SP.scale
    prints = K.print_scale(F, sc, YM - 0.00006, fonts + "/league-gothic-dial.ttf", m_fill, needle_mat=m_nickel)
    return {
        "fixed": fixed, "knobs": knobs, "dial": panel, "dial_mats": (m_panel, m_panel), "lamp": False, "prints": prints,
        "boxes": {"dial": (tu - 154, pb[1] + 4, tu + 154, 712)},
    }
