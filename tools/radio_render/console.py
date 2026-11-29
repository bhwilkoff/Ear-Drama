"""The console (1938-1948), from its cap to its waist: a walnut cabinet with book-matched figured leaves, a long
slide-rule dial under glass in a brass frame, six ivory push buttons on a black rail, a tuning eye between four
knobs, a cross band, and an arched grille with turned rods over cloth (RADIOS-DESIGN §2.9, R7c). Our own form: no
maker, badge or lettering. The front is read from design-radios.json.

Wear, never mirrored: a family's right hands wore the finish under the volume and tuning knobs; two of the six
buttons were the ones pressed; children's shoes scuffed the waist molding left of center; the top was dusted and
leaned on at its right.
"""
import radio_common as R
import radio_geom as G
import radio_kit as K
from cathedral import lacquered, brass, bakelite, pointer_paint, ink

S = R.S
SP = K.Spec("console")
VIEW = SP.view
GROUND_V = 950
AIM_V = 500
YF = K.YF
PT = 0.006
YM = YF - PT
DEPTH = 0.24
TS = 2.0             # a console is half again as wide as the table sets: its veneer reads finer in the same frame


def build(F, tex, fonts, work):
    body_o = K.wobble(SP.outline("body", 320), 0.8, 41)
    leaf_o = K.wobble(SP.outline("leaf-edge", 280), 0.5, 42)
    eye = SP.controls["eye"]
    eu, ev = eye["at"]
    use = {"power": (1.0, 2.4, 0.9, 0.7), "tune": (0.95, 2.1, 0.4, 0.9), "band": (0.35, 1.8, -0.3, 0.8), "tone": (0.3, 1.7, 0.5, 0.8)}
    kn = [(c["at"][0], c["at"][1], c["r"]) + use[k] for k, c in SP.controls.items() if c["kind"] == "knob"]
    mask = K.wear_mask(
        "console_wear", VIEW, 1940, knobs=kn,
        lift=([p for p in body_o if p[1] < 120], 30, [(760, 160, 0.7), (300, 100, 0.3)]),
        edges=[(888, 902, 0.85, 330, 220), (940, 951, 0.7, 520, 320), (50, 58, 0.5, 700, 240), (12, 22, 0.6, 760, 200)],
        palms=[(760, 590, 150, 16, 0.7), (422, 395, 40, 22, 0.8), (577, 395, 44, 24, 0.9), (120, 395, 30, 18, 0.3)],
        chips=[(985, 900, 4.5, 1.2), (14, 938, 4, 1.5), (240, 892, 3, 4.0), (410, 948, 3, 3.5), (988, 30, 3.5, 1.2), (60, 16, 2.5, 3.0),
               (700, 892, 2.5, 3.0), (20, 400, 2.5, 0.8)],
        corners=[(70, 886, 110, 0.7), (930, 886, 100, 0.5), (70, 80, 70, 0.4), (154, 876, 60, 0.5), (846, 876, 60, 0.45)],
        keep_out=[(100, 112, 900, 308), (30, 342, 970, 448), (150, 676, 850, 880), (450, 495, 550, 595)],
        drags=[(120, 924, 520, 930, 0.5, 0.55, 3), (860, 470, 900, 600, 0.4, 0.5, 7), (90, 640, 300, 668, 0.35, 0.45, -5)],
        n_scratch=30, n_ding=22, low_v=880)
    toner = K.toner_mask("console_toner", VIEW, [([p for p in body_o if p[1] < 890], 70, 0.85), ([p for p in leaf_o if p[1] < 886], 40, 0.55)])

    straight = lambda n, tint, dk, seed, grain="v", off=(0, 0): lacquered(n, F, tex, "walnut", mask, tint, dk, False, grain, off, seed=seed, toner=toner, tscale=TS, sat=0.95)
    m_body = straight("body", (0.50, 0.38, 0.28), 0.42, 41.0, "h", (0.19, 0.0))
    m_dark = straight("molding", (0.40, 0.33, 0.30), 0.30, 42.0, "v", (0.41, 0.23))
    m_dark_r = straight("molding_r", (0.43, 0.34, 0.29), 0.27, 42.6, "v", (0.77, 0.51))
    m_cap = straight("cap", (0.40, 0.34, 0.30), 0.32, 43.0, "h", (0.25, 0.6))
    m_waist = straight("waist", (0.40, 0.33, 0.30), 0.30, 44.0, "h", (0.61, 0.3))
    m_face = lacquered("face", F, tex, "figured", mask, (0.54, 0.42, 0.30), 0.56, True, "v", (0.07, 0.22), seed=45.0, figure=1.5, toner=toner, tscale=TS, sat=0.95)
    fixed = []

    cb = SP.bbox("cloth")
    front = R.slab("front", F, body_o, [G.rounded_rect(cb[0] + 12, cb[1] + 16, cb[2] - 12, cb[3] - 8, 12)], YF + 0.007, 0.007, 0.0068, 5)
    front.data.materials.append(m_body)
    body = R.prism("body", F, body_o, YF + 0.0135, DEPTH - 0.0135)
    body.data.materials.append(m_body)
    db = SP.bbox("dial")
    holes = SP.subs("fret")[1:] + [G.rounded_rect(db[0] + 4, db[1] + 4, db[2] - 4, db[3] - 4, 22), G.circle(eu, ev, eye["r"] - 6, 48)]
    panel = R.slab("panel", F, leaf_o, holes, YM + PT / 2, PT / 2 + 0.0004, 0.0016)
    panel.data.materials.append(m_face)
    PF = YM - 0.0004
    cl = R.prism("cloth", F, [(cb[0] - 8, cb[1] - 8), (cb[2] + 8, cb[1] - 8), (cb[2] + 8, cb[3] + 8), (cb[0] - 8, cb[3] + 8)], YF + 0.012, 0.001)
    zl = lambda v: (GROUND_V - v) * S
    cl.data.materials.append(K.cloth("cloth", tex, (0.78, 0.56, 0.27), zl(cb[3]), zl(cb[1]), scale=7.0, stain_x=0.03))
    fixed += [front, body, panel, cl]

    for lid, mat in (("stile-l", m_dark), ("stile-r", m_dark_r)):
        for i in range(len(SP.subs(lid))):
            bx = SP.bbox(lid, i)
            u = (bx[0] + bx[2]) / 2
            rod = R.tube(f"reed_{lid}{i}", F, [(u, bx[1]), (u, bx[3])], YF - 0.0006, (bx[2] - bx[0]) / 2 * S, res=4)
            rod.data.materials.append(mat)
            fixed.append(rod)
    for i in range(len(SP.subs("rods"))):
        bx = SP.bbox("rods", i)
        u = (bx[0] + bx[2]) / 2
        rod = R.tube(f"rod{i}", F, [(u, bx[1] + 8), (u, bx[3] - 6)], PF - 0.001, 10.5 * S, res=6)
        rod.data.materials.append(m_dark if i != 1 else m_dark_r)
        fixed.append(rod)
    for nm, lid, proud, mat, bev in (("cap", "cap", 0.010, m_cap, 0.006), ("waist", "waist", 0.012, m_waist, 0.0055)):
        b = SP.bbox(lid)
        o = R.prism(nm, F, G.rounded_rect(b[0], b[1], b[2], b[3], 6), YF - proud, DEPTH + 2 * proud)
        R.bevel(o, bev, 6, 40)
        o.data.materials.append(mat)
        fixed.append(o)
    wb = SP.bbox("waist-bead")
    bead = R.tube("waist_bead", F, [(wb[0] + 4, (wb[1] + wb[3]) / 2), (wb[2] - 4, (wb[1] + wb[3]) / 2)], YF - 0.0125, 4.2 * S, res=5)
    bead.data.materials.append(m_dark)
    xb = SP.bbox("xband")
    band = R.prism("xband", F, [(xb[0] + 2, xb[1]), (xb[2] - 2, xb[1]), (xb[2] - 2, xb[3]), (xb[0] + 2, xb[3])], PF - 0.0003, 0.0005)
    band.data.materials.append(m_waist)
    fixed += [bead, band]
    m_seam = K.flat("seam", (0.012, 0.008, 0.005), 0.8)
    for v0, v1 in ((308, 342), (448, 508), (582, 612), (646, 688)):
        s = R.prism(f"seam{v0}", F, [(499.5, v0), (500.5, v0), (500.5, v1), (499.5, v1)], PF - 0.00005, 0.0002)
        s.data.materials.append(m_seam)
        fixed.append(s)

    # the rail and its six buttons: ivory caps, each with a paper tab under a celluloid window
    rb = SP.bbox("btn-rail")
    rail = R.prism("rail", F, G.rounded_rect(rb[0], rb[1], rb[2], rb[3], 16), PF - 0.003, 0.004)
    R.bevel(rail, 0.0018, 4, 40)
    rail.data.materials.append(K.plastic("rail_black", F, mask, (0.016, 0.013, 0.011), (1.9, 1.6, 1.2), seed=46.0, rough=0.22, yellow=0.5,
                                         mottle=0.3, chip=(0.12, 0.08, 0.05), grime_col=(0.45, 0.4, 0.34)))
    fixed.append(rail)
    m_btn = K.plastic("button_ivory", F, mask, (0.72, 0.64, 0.47), (0.88, 0.72, 0.46), seed=47.0, rough=0.22, sss=0.08, yellow=1.0)
    for i, (kid, c) in enumerate((k, c) for k, c in SP.controls.items() if c["kind"] == "button"):
        u, v, w, hh = c["at"][0], c["at"][1], c["w"] / 2, c["h"] / 2
        used = kid in ("btn2", "btn3")
        yb = PF - 0.003 - (0.0052 if not used else 0.0046)
        b = R.prism(kid, F, G.rounded_rect(u - w, v - hh, u + w, v + hh, 10), yb, 0.006)
        R.bevel(b, 0.0022, 5, 40)
        b.data.materials.append(m_btn)
        tab = R.prism(kid + "_tab", F, G.rounded_rect(u - w * 0.66, v - hh * 0.52, u + w * 0.66, v + hh * 0.36, 3), yb - 0.00015, 0.0003)
        tab.data.materials.append(K.dial_ground(kid + "_paper", F, False, u, v, w * 0.8, hh * 0.7, base=(0.50, 0.44, 0.30), seed=50.0 + i))
        fixed += [b, tab]

    er = K.bezel("eye_rim", F, eu, ev, eye["r"], eye["r"] - 8, PF, 0.004, n=96)
    er.data.materials.append(brass("brass_eye", seed=3.0))
    well = K.disc("eye_well", F, eu, ev, eye["r"] - 6, YM + 0.0015, 0.001, n=64, dome=-0.0012)
    well.data.materials.append(K.flat("eye_glass", (0.006, 0.012, 0.008), 0.07))
    fixed += [er, well]

    # the slide-rule dial: its ground lit and unlit, a flat glass, the brass frame drawn over both
    m_brass = brass("brass")
    eo = SP.outline("dial-bezel", 200)
    win = G.rounded_rect(db[0], db[1], db[2], db[3], 24)
    esc = R.slab("escutcheon", F, eo, [win], PF - 0.0020, 0.0022, 0.0018, 5)
    rim = R.slab("esc_rim", F, eo, [G.resample(G.offset(eo, -6, miter=1.0), 160)], PF - 0.0046, 0.0010, 0.0008, 4)
    lip = R.slab("esc_lip", F, G.offset(win, 5), [win], PF - 0.0046, 0.0010, 0.0008, 4)
    esc_parts = [esc, rim, lip]
    for o in esc_parts:
        o.data.materials.append(m_brass)
    for k, (u, v) in enumerate(((112, 210), (888, 210))):
        esc_parts += K.screw(f"esc_screw{k}", F, u, v, 5, PF - 0.0044, m_brass, slot_deg=(25, -50)[k])
    dial = R.prism("dial", F, G.offset(win, 8), YM + 0.0022, 0.0006)
    cu, cv = (db[0] + db[2]) / 2, (db[1] + db[3]) / 2
    ru, rv = (db[2] - db[0]) / 2 + 8, (db[3] - db[1]) / 2 + 8
    m_unlit = K.dial_ground("dial_unlit", F, False, cu, cv, ru, rv, seed=4.0)
    m_lit = K.dial_ground("dial_lit", F, True, cu, cv, ru, rv, lamp=SP.layers["lamp"]["at"], seed=4.0, glow=0.8)
    dial.data.materials.append(m_unlit)
    gl = K.clear(R.prism("glass", F, G.offset(win, 3), PF - 0.0026, 0.0016))
    gl.data.materials.append(K.glass("glass", zl(db[3]), zl(db[3] - 26)))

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

    prints = K.print_scale(F, SP.scale, YM + 0.0022 - 0.00006, fonts + "/league-gothic-dial.ttf", ink("ink"), marks=7)
    return {
        "fixed": fixed, "esc": esc_parts, "knobs": knobs, "dial": dial, "dial_mats": (m_unlit, m_lit), "glass": gl, "prints": prints,
        "boxes": {"esc": (88, 100, 912, 320), "dial": (db[0] - 12, db[1] - 12, db[2] + 12, db[3] + 12),
                  "glass": (db[0] - 6, db[1] - 6, db[2] + 6, db[3] + 6), "glow": (60, 70, 940, 470)},
    }
