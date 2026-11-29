"""The tombstone (1935-1938): an upright walnut cabinet with a stepped top, a book-matched front panel pierced by five
tall grille openings over cloth, reeded pilasters, a tuning eye, a round dial under a domed glass in a brass ring and
four knobs in a row above the base (RADIOS-DESIGN §2.9, R7c). Our own form: no maker, badge or lettering. The front
is read from design-radios.json.

Wear, never mirrored: the volume and tuning knobs took nearly every touch, so the finish is through below and to the
right of them; the set was lifted by its left shoulder; the base's front edge met a table's lip right of center.
"""
import math


import radio_common as R
import radio_geom as G
import radio_kit as K
from cathedral import lacquered, brass, bakelite, pointer_paint, ink

S = R.S
SP = K.Spec("tombstone")
VIEW = SP.view
GROUND_V = 1136
AIM_V = 600
YF = K.YF
PT = 0.006
YM = YF - PT
DEPTH = 0.22


def build(F, tex, fonts, work):
    body_o = K.wobble(SP.outline("body", 320), 0.9, 35)
    face_o = K.wobble(G.resample(G.rounded_rect(200, 140, 800, 1084, 26), 240), 0.5, 36)
    grille = SP.outline("cloth", 160)
    sc = SP.scale
    du, dv = sc["c"]
    eye = SP.controls["eye"]
    eu, ev = eye["at"]
    use = {"power": (1.0, 2.5, 0.9, 0.7), "tune": (0.9, 2.2, 0.4, 0.9), "band": (0.4, 1.8, -0.3, 0.8), "tone": (0.3, 1.7, 0.5, 0.8)}
    kn = [(c["at"][0], c["at"][1], c["r"]) + use[k] for k, c in SP.controls.items() if c["kind"] == "knob"]
    mask = K.wear_mask(
        "tombstone_wear", VIEW, 1935, knobs=kn,
        lift=([p for p in body_o if p[1] < 260], 44, [(170, 150, 0.7), (520, 120, 0.4)]),
        edges=[(1078, 1092, 0.85, 600, 230), (1126, 1137, 0.6, 420, 300)],
        palms=[(590, 1068, 120, 18, 0.7), (440, 1070, 70, 14, 0.4)],
        chips=[(966, 1088, 4.5, 2.5), (40, 1100, 3, 1.5), (300, 1082, 2.5, 3.5), (700, 1134, 3, 3.0), (956, 190, 3, 1.0),
               (232, 62, 2.5, 1.2), (36, 1128, 4, 1.4), (790, 104, 2.5, 2.0)],
        corners=[(204, 1076, 120, 0.75), (796, 1076, 110, 0.5), (66, 1080, 110, 0.7), (934, 1080, 100, 0.45)],
        keep_out=[(250, 180, 750, 550), (336, 662, 664, 990), (450, 550, 550, 650)],
        drags=[(260, 1108, 640, 1114, 0.5, 0.5, 3), (818, 300, 826, 520, 0.4, 0.5, 6), (610, 620, 720, 700, 0.35, 0.45, -8)],
        n_scratch=30, n_ding=20, low_v=1000)
    toner = K.toner_mask("tombstone_toner", VIEW, [([p for p in body_o if p[1] < 1090], 75, 0.85), ([p for p in face_o if p[1] < 1078], 38, 0.55)])

    straight = lambda n, tint, dk, seed, grain="v", off=(0, 0): lacquered(n, F, tex, "walnut", mask, tint, dk, False, grain, off, seed=seed, toner=toner)
    m_body = straight("body", (0.46, 0.39, 0.32), 0.44, 21.0, "v", (0.19, 0.0))
    m_dark = straight("molding", (0.40, 0.33, 0.30), 0.30, 22.0, "v", (0.41, 0.23))
    m_dark_r = straight("molding_r", (0.43, 0.34, 0.29), 0.27, 22.6, "v", (0.77, 0.51))
    m_top = straight("top", (0.44, 0.39, 0.34), 0.40, 23.0, "h", (0.25, 0.6))
    m_base = straight("base", (0.40, 0.33, 0.30), 0.32, 24.0, "h", (0.61, 0.3))
    m_face = lacquered("face", F, tex, "figured", mask, (0.56, 0.46, 0.35), 0.74, True, "v", (0.11, 0.32), seed=25.0, figure=1.4, toner=toner)
    m_line = lacquered("inlay", F, tex, "walnut", mask, (0.36, 0.30, 0.27), 0.22, False, "h", (0.3, 0.6), seed=26.0, age=0.6, patchy=0.6)
    fixed = []

    front = R.slab("front", F, body_o, [G.offset(grille, 4)], YF + 0.007, 0.007, 0.0068, 5)
    front.data.materials.append(m_body)
    body = R.prism("body", F, body_o, YF + 0.0135, DEPTH - 0.0135)
    body.data.materials.append(m_body)
    holes = SP.subs("fret")[1:] + [G.circle(du, dv, 148, 96), G.circle(eu, ev, eye["r"] - 6, 48)]
    panel = R.slab("panel", F, face_o, holes, YM + PT / 2, PT / 2 + 0.0004, 0.0016)
    panel.data.materials.append(m_face)
    PF = YM - 0.0004
    x0, y0, x1, y1 = SP.bbox("cloth")
    cl = R.prism("cloth", F, [(x0 - 12, y0 - 12), (x1 + 12, y0 - 12), (x1 + 12, y1 + 12), (x0 - 12, y1 + 12)], YF + 0.012, 0.001)
    zl = lambda v: (GROUND_V - v) * S
    cl.data.materials.append(K.cloth("cloth", tex, (0.80, 0.55, 0.24), zl(y1), zl(y0), stain_x=-0.06))
    fixed += [front, body, panel, cl]

    top = R.prism("top", F, K.wobble(SP.outline("top", 80), 0.4, 37), YF - 0.0035, 0.006)
    R.bevel(top, 0.0016, 4, 40)
    top.data.materials.append(m_top)
    fixed.append(top)
    for lid, mat in (("pil-l", m_dark), ("pil-r", m_dark_r)):
        for i in range(len(SP.subs(lid))):
            bx = SP.bbox(lid, i)
            u = (bx[0] + bx[2]) / 2
            rod = R.tube(f"reed_{lid}{i}", F, [(u, bx[1] + 6), (u, bx[3] - 2)], YF - 0.0008, (bx[2] - bx[0]) / 2 * S, res=4)
            rod.data.materials.append(mat)
            fixed.append(rod)
        bx0, bx1 = SP.bbox(lid, 0), SP.bbox(lid, len(SP.subs(lid)) - 1)
        cap = R.prism(f"cap_{lid}", F, G.rounded_rect(bx0[0] - 6, bx0[1] - 16, bx1[2] + 6, bx0[1] + 4, 3), YF - 0.0046, 0.005)
        R.bevel(cap, 0.0011, 3, 40)
        cap.data.materials.append(mat)
        fixed.append(cap)

    io, ii = (G.resample(p, 240) for p in SP.subs("inlay"))
    inl = R.ring("inlay", F, io, ii, PF - 0.00012, 0.0003)
    inl.data.materials.append(m_line)
    fixed.append(inl)
    for i in range(len(SP.subs("inlay-stripes"))):
        bx = SP.bbox("inlay-stripes", i)
        half = math.sqrt(max(0.0, 154 ** 2 - ((bx[1] + bx[3]) / 2 - dv) ** 2))
        for a, b in ((bx[0] + 14, du - half), (du + half, bx[2] - 14)):
            s = R.prism(f"stripe{i}_{int(a)}", F, [(a, bx[1]), (b, bx[1]), (b, bx[3]), (a, bx[3])], PF - 0.00012, 0.0003)
            s.data.materials.append(m_line)
            fixed.append(s)

    bb = SP.bbox("base")
    base = R.prism("base", F, G.rounded_rect(bb[0], bb[1], bb[2], bb[3], 5), YF - 0.012, DEPTH + 0.024)
    R.bevel(base, 0.0055, 6, 40)
    base.data.materials.append(m_base)
    fixed.append(base)

    # the tuning eye: a brass rim round a dark glass well (its green is the client's)
    m_brass = brass("brass")
    er = K.bezel("eye_rim", F, eu, ev, eye["r"], eye["r"] - 9, PF, 0.004, n=96)
    er.data.materials.append(brass("brass_eye", seed=3.0))
    well = K.disc("eye_well", F, eu, ev, eye["r"] - 7, YM + 0.0015, 0.001, n=64, dome=-0.0012)
    well.data.materials.append(K.flat("eye_glass", (0.006, 0.012, 0.008), 0.07))
    fixed += [er, well]

    dial = R.prism("dial", F, G.circle(du, dv, 147, 96), YM + 0.0022, 0.0006)
    lamp = SP.layers["lamp"]["at"]
    m_unlit = K.dial_ground("dial_unlit", F, False, du, dv, 146, 146, base=(0.66, 0.55, 0.34), seed=1.0)
    m_lit = K.dial_ground("dial_lit", F, True, du, dv, 146, 146, lamp=lamp, base=(0.66, 0.55, 0.34), seed=1.0)
    dial.data.materials.append(m_unlit)
    gl = K.clear(K.disc("glass", F, du, dv, 144, YM - 0.0012, 0.0012, dome=0.0045))
    gl.data.materials.append(K.glass("glass", zl(dv + 140), zl(dv + 100)))
    ring = K.bezel("dial_ring", F, du, dv, 158, 138, PF, 0.0075)
    ring.data.materials.append(m_brass)

    m_bak = bakelite("bakelite")
    m_ptr = pointer_paint("pointer")
    knobs = {}
    for kid, c in SP.controls.items():
        if c["kind"] != "knob":
            continue
        tune = kid == "tune"
        depth = 0.022 if tune else 0.020
        ob, parts = R.knob(f"knob_{kid}", c["r"], depth, flutes=18 if tune else 16, teeth=84 if tune else 72, pointer=not tune)
        center = K.put(F, ob, c["at"][0], c["at"][1], YM - depth)
        ob.data.materials.append(m_bak)
        for p in parts[1:]:
            p.data.materials.append(m_ptr)
        knobs[kid] = {"objects": parts, "center": center, "r": c["r"]}

    prints = K.print_scale(F, sc, YM + 0.0022 - 0.00006, fonts + "/league-gothic-dial.ttf", ink("ink"))
    return {
        "fixed": fixed, "esc": [ring], "knobs": knobs, "dial": dial, "dial_mats": (m_unlit, m_lit), "dial_shape": "round",
        "glass": gl, "prints": prints,
        "boxes": {"esc": (du - 170, dv - 170, du + 170, dv + 170), "dial": (du - 153, dv - 153, du + 153, dv + 153),
                  "glass": (du - 146, dv - 146, du + 146, dv + 146), "glow": (280, 620, 720, 1010)},
    }
