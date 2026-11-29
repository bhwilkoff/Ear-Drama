"""The clock radio (1950-1959): an ivory plastic case molded in one piece, two shallow wells, a louvered throat over
the speaker, a clock and a tuning dial under domed crystals in gold-anodized bezels, three fluted knobs and a gold
strip (RADIOS-DESIGN §2.9, R7c). Our own form: no maker, badge or lettering. The front is read from
design-radios.json, so the bezel, the dial ground and the knobs sit where `controls` and the scale put them.

Wear, never mirrored: it stood by a bed with a window to its right, so the right and the top yellowed most; the
volume knob was turned every night and the sleep knob hardly at all; a thumb polished the case under the tuning
knob; the lower right corner met the nightstand's edge.
"""
import math

import numpy as np

import radio_common as R
import radio_geom as G
import radio_kit as K
from cathedral import ink

S = R.S
SP = K.Spec("clock")
VIEW = SP.view
GROUND_V = 710
AIM_V = 375
YM = K.YF
FOOT = 704           # the case's underside; the feet reach the ground


def shell(F, rng):
    cell = 0.8
    U, V = K.grid(VIEW, cell)
    sdb = K.sd_rrect(U, V, 20, 40, 980, FOOT, 70)
    h = -K.roundover(-sdb, 16) * S
    for x0, x1 in ((52, 400), (600, 948)):
        h -= 0.0035 * K.ss(-K.sd_rrect(U, V, x0, 150, x1, 510, 58), -6, 6)
    h -= 0.0012 * K.ss(-K.sd_rrect(U, V, 412, 100, 588, 660, 16), -2.5, 2.5)
    for i in range(1, len(SP.subs("fret"))):
        x0, y0, x1, y1 = SP.bbox("fret", i)
        h -= 0.0085 * K.ss(-K.sd_rrect(U, V, x0, y0, x1, y1, 5.5), -2.2, 2.2)
    for c in SP.controls.values():
        if c["kind"] == "knob":
            h -= 0.0007 * K.ss(-K.sd_circle(U, V, c["at"][0], c["at"][1], c["r"] + 12), -8, 8)
    h -= 0.0005 * K.ss(-K.sd_rrect(U, V, 58, 674, 942, 688, 6), -2, 2)
    # no molding is flat: a slow warp, and the sink a thick boss leaves behind each well's corner
    h += 0.00035 * (R.fbm(U.shape, 380, rng, 2) - 0.5)
    return K.relief("shell", F, U, V, h, sdb, YM, cell)


def build(F, tex, fonts, work):
    rng = np.random.default_rng(1953)
    mask = K.wear_mask(
        "clock_wear", VIEW, 1953,
        knobs=[(680, 590, 40, 1.0, 2.4, 0.9, 0.7), (860, 590, 40, 0.7, 2.1, 0.5, 0.9), (230, 590, 40, 0.35, 1.8, -0.3, 0.8)],
        edges=[(688, 704, 0.8, 640, 230)],
        palms=[(775, 648, 130, 24, 0.6), (430, 62, 210, 16, 0.5)],
        chips=[(948, 688, 5, 1.6), (50, 668, 3.5, 1.2), (604, 700, 3, 3.0), (974, 300, 3, 1.0), (300, 46, 2.5, 2.0)],
        corners=[(62, 500, 60, 0.7), (398, 502, 45, 0.45), (940, 500, 60, 0.55), (604, 156, 40, 0.35), (414, 656, 50, 0.5),
                 (586, 104, 40, 0.35), (40, 700, 70, 0.45)],
        keep_out=[(412, 100, 588, 660), (72, 172, 388, 488), (612, 172, 928, 488)],
        drags=[(120, 640, 470, 652, 0.5, 0.5, 3), (640, 90, 930, 104, 0.45, 0.45, -2), (905, 520, 950, 640, 0.4, 0.5, 8)],
        n_scratch=34, n_ding=14, low_v=520, bounds=(40, 56, 960, 690))

    ivory, aged = (0.78, 0.72, 0.57), (0.84, 0.64, 0.36)
    m_shell = K.plastic("ivory", F, mask, ivory, aged, seed=1.0, rough=0.13, sss=0.08, sun=(0.6, 0.5), yellow=1.0, coat=0.6, deep_y=YM + 0.0058)
    m_knob = K.plastic("ivory_knob", F, None, ivory, (0.86, 0.70, 0.44), seed=4.0, rough=0.16, sss=0.08, yellow=1.0)
    m_gold = K.metal("gold", (0.80, 0.60, 0.28), seed=2.0, rough=0.2, tarnish=(0.22, 0.15, 0.07), amount=0.5)
    m_gold2 = K.metal("gold_strip", (0.78, 0.60, 0.30), seed=7.0, rough=0.26, tarnish=(0.20, 0.14, 0.07), amount=0.7)
    fixed = []

    sh = shell(F, rng)
    sh.data.materials.append(m_shell)
    case = R.prism("case", F, G.offset(G.rounded_rect(20, 40, 980, FOOT, 70, 16), -1.2), YM + 16 * S, 0.15)
    case.data.materials.append(m_shell)
    fixed += [sh, case]
    m_rub = K.rubber("rubber")
    for x0 in (120, 800):
        ft = R.prism(f"foot{x0}", F, G.rounded_rect(x0, FOOT - 2, x0 + 84, GROUND_V, 3), YM + 0.02, 0.03)
        ft.data.materials.append(m_rub)
        fixed.append(ft)
    strip = R.prism("strip", F, G.rounded_rect(61, 676.5, 939, 685.5, 3, 5), YM - 0.0006, 0.0011)
    R.bevel(strip, 0.0004, 3, 40)
    strip.data.materials.append(m_gold2)
    fixed.append(strip)

    # the clock: a printed face, raised gold batons, a domed crystal in its bezel (hands are the client's)
    cu, cv = SP.controls["clock"]["at"]
    face = K.disc("clock_face", F, cu, cv, 142, YM + 0.0028, 0.002)
    face.data.materials.append(K.dial_ground("clock_ground", F, False, cu, cv, 150, 150, base=(0.56, 0.49, 0.34),
                                             edge_col=(0.34, 0.25, 0.13), seed=3.0))
    fixed.append(face)
    m_tick = K.flat("clock_tick", (0.05, 0.035, 0.02), 0.6)
    for k in range(60):
        a = math.radians(k * 6)
        ca, sa = math.cos(a), math.sin(a)
        if k % 5 == 0:
            r0, r1, w = (82, 123, 5.6) if k % 15 == 0 else (104, 124, 2.7)
        else:
            r0, r1, w = 126, 131, 0.9
        pts = [(cu + r0 * sa - w * ca, cv - r0 * ca - w * sa), (cu + r0 * sa + w * ca, cv - r0 * ca + w * sa),
               (cu + r1 * sa + w * ca, cv - r1 * ca + w * sa), (cu + r1 * sa - w * ca, cv - r1 * ca - w * sa)]
        b = R.prism(f"mark{k}", F, pts, YM + 0.0028 - (0.0007 if k % 5 == 0 else 0.00005), 0.0007 if k % 5 == 0 else 0.00005)
        if k % 5 == 0:
            R.bevel(b, 0.0002, 2, 40)
        b.data.materials.append(m_gold if k % 5 == 0 else m_tick)
        fixed.append(b)
    pin = K.disc("clock_pin", F, cu, cv, 5, YM + 0.0010, 0.0018, n=32, dome=0.0006)
    pin.data.materials.append(m_gold)
    cb = K.bezel("clock_bezel", F, cu, cv, 158, 138, YM + 0.0035, 0.0075)
    cb.data.materials.append(m_gold)
    zl = lambda v: (GROUND_V - v) * S
    crystal = K.clear(K.disc("clock_crystal", F, cu, cv, 144, YM + 0.0003, 0.0012, dome=0.004))
    crystal.data.materials.append(K.glass("crystal", zl(cv + 140), zl(cv + 100), seed=2.0))
    fixed += [pin, cb, crystal]

    # the tuning dial: its ground lit and unlit, the scale's place, a crystal, the bezel drawn over it
    sc = SP.scale
    du, dv = sc["c"]
    dial = R.prism("dial", F, G.circle(du, dv, 146, 96), YM + 0.0030, 0.0006)
    lamp = SP.layers["lamp"]["at"]
    m_unlit = K.dial_ground("dial_unlit", F, False, du, dv, 146, 146)
    m_lit = K.dial_ground("dial_lit", F, True, du, dv, 146, 146, lamp=lamp)
    dial.data.materials.append(m_unlit)
    gl = K.clear(K.disc("glass", F, du, dv, 144, YM + 0.0003, 0.0012, dome=0.004))
    gl.data.materials.append(K.glass("glass", zl(dv + 140), zl(dv + 100)))
    db = K.bezel("dial_bezel", F, du, dv, 158, 138, YM + 0.0035, 0.0075)
    db.data.materials.append(K.metal("gold_dial", (0.80, 0.60, 0.28), seed=5.0, rough=0.2, tarnish=(0.22, 0.15, 0.07), amount=0.6))

    knobs = {}
    for kid in ("sleep", "power", "tune"):
        c = SP.controls[kid]
        r, depth = c["r"], 0.016
        ob = K.round_knob(f"knob_{kid}", r, depth, flutes=24, flute_depth=0.05, face=0.70)
        ob.data.materials.append(m_knob)
        center = K.put(F, ob, c["at"][0], c["at"][1], YM - depth)
        rr = r * S
        ring = K.child(K.lathe(f"ring_{kid}", [(rr * 0.30, 0.0004), (rr * 0.30, -0.0003), (rr * 0.33, -0.0005), (rr * 0.42, -0.0005),
                                               (rr * 0.45, -0.0003), (rr * 0.45, 0.0004)], 64, closed=True), ob)
        dot = K.child(K.lathe(f"dot_{kid}", [(0.0, -0.0004), (rr * 0.05, -0.0004), (rr * 0.065, 0.0), (rr * 0.065, 0.0004), (0.0, 0.0004)], 24), ob)
        dot.location = (0, 0, rr * 0.57)
        for o in (ring, dot):
            o.data.materials.append(m_gold)
        knobs[kid] = {"objects": [ob, ring, dot], "center": center, "r": r}

    # the museum frame only: the scale as a 30-minute item prints it (§2.6) and the clock's hands at nine past ten
    m_ink = ink("ink")
    prints = K.print_scale(F, sc, YM + 0.0030 - 0.00006, fonts + "/league-gothic-dial.ttf", m_ink)
    m_hand = K.flat("hand", (0.02, 0.018, 0.015), 0.5)
    hands = SP.controls["clock"]["hands"]
    for nm, deg in (("hour", 304.5), ("minute", 54.0)):
        a = math.radians(deg)
        ln, w = hands[nm]["len"], hands[nm]["w"] / 2
        ca, sa = math.cos(a), math.sin(a)
        pts = [(cu - w * ca, cv - w * sa), (cu + w * ca, cv + w * sa),
               (cu + ln * sa + w * 0.5 * ca, cv - ln * ca + w * 0.5 * sa), (cu + ln * sa - w * 0.5 * ca, cv - ln * ca - w * 0.5 * sa)]
        hd = R.prism(f"hand_{nm}", F, pts, YM + (0.0016 if nm == "hour" else 0.0012), 0.0003)
        hd.data.materials.append(m_hand)
        prints.append(hd)

    return {
        "fixed": fixed,
        "esc": [db],
        "knobs": knobs,
        "dial": dial,
        "dial_mats": (m_unlit, m_lit),
        "dial_shape": "round",
        "glass": gl,
        "prints": prints,
        "boxes": {
            "esc": (du - 170, dv - 170, du + 170, dv + 170),
            "dial": (du - 152, dv - 152, du + 152, dv + 152),
            "glass": (du - 146, dv - 146, du + 146, dv + 146),
            "glow": (540, 110, 990, 560),
        },
    }
