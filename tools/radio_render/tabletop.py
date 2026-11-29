"""The tabletop (1938-1948): a brown Bakelite case molded in one piece, a full round end carrying the dial on a raised
boss, a gold ring and a domed glass over the dial, six louvers over the speaker, three ribs under them and two
butterscotch catalin knobs (RADIOS-DESIGN §2.9, R7c). Our own form: no maker, badge or lettering. The front is read
from design-radios.json.

Wear, never mirrored: it sat on a kitchen shelf with the stove to its left, so the round end is dulled and greasy
and the top oxidized; the volume knob was the one in use; the lower right corner was chipped against the shelf.
"""
import numpy as np

import radio_common as R
import radio_geom as G
import radio_kit as K
from cathedral import ink

S = R.S
SP = K.Spec("tabletop")
VIEW = SP.view
GROUND_V = 666
AIM_V = 360
YM = K.YF
FOOT = 660
BODY = (30, 60, 970, FOOT, (300, 60, 60, 300))


def shell(F, rng):
    cell = 0.8
    U, V = K.grid(VIEW, cell)
    sdb = K.sd_rrect(U, V, *BODY)
    h = -K.roundover(-sdb, 22) * S
    L = SP.layers
    cu, cv = L["dial"]["cx"], L["dial"]["cy"]
    h += 0.004 * K.ss(-K.sd_circle(U, V, cu, cv, L["bezel"]["rx"]), -9, 9)
    h -= 0.008 * K.ss(-K.sd_circle(U, V, cu, cv, L["ring"]["rx"] - 1), -3, 3)
    x0, y0, x1, y1 = SP.bbox("fret", 0)
    h -= 0.0015 * K.ss(-K.sd_rrect(U, V, x0, y0, x1, y1, 34), -4, 4)
    for i in range(1, len(SP.subs("fret"))):
        bx = SP.bbox("fret", i)
        h -= 0.0095 * K.ss(-K.sd_rrect(U, V, bx[0], bx[1] - 2, bx[2], bx[3] + 2, 8), -8, 7)
    for i in range(3):
        bx = SP.bbox(f"rib-{i}")
        h += 0.0012 * K.ss(-K.sd_rrect(U, V, bx[0], bx[1], bx[2], bx[3], 4.4), -2.6, 2.6)
    h += 0.00035 * (R.fbm(U.shape, 380, rng, 2) - 0.5)
    return K.relief("shell", F, U, V, h, sdb, YM, cell)


def build(F, tex, fonts, work):
    rng = np.random.default_rng(1941)
    L = SP.layers
    du, dv = SP.scale["c"]
    mask = K.wear_mask(
        "tabletop_wear", VIEW, 1941,
        knobs=[(655, 600, 42, 1.0, 2.3, 0.8, 0.5), (869, 600, 42, 0.55, 2.0, 0.4, 0.7)],
        edges=[(640, 660, 0.8, 720, 200), (60, 76, 0.5, 520, 260)],
        palms=[(180, 250, 90, 120, 0.55), (760, 80, 150, 18, 0.5)],
        chips=[(950, 646, 6, 1.5), (962, 420, 3, 1.0), (120, 600, 3.5, 1.3), (560, 658, 3, 3.0), (590, 70, 2.5, 2.0)],
        corners=[(596, 528, 50, 0.6), (930, 116, 45, 0.4), (486, 592, 50, 0.5), (140, 530, 70, 0.6), (944, 632, 40, 0.5)],
        keep_out=[(du - 200, dv - 200, du + 200, dv + 200), (590, 112, 934, 532)],
        drags=[(500, 78, 900, 86, 0.5, 0.5, 3), (60, 300, 90, 470, 0.4, 0.45, -7), (540, 548, 930, 560, 0.4, 0.4, 2)],
        n_scratch=34, n_ding=16, low_v=540, bounds=(50, 76, 950, 640))

    m_shell = K.plastic("bakelite_brown", F, mask, (0.085, 0.034, 0.014), (1.35, 1.25, 1.0), seed=11.0, rough=0.15, sun=(0.7, -0.3),
                        yellow=0.55, deep_y=YM + 0.0068, grime_col=(0.30, 0.26, 0.22), chip=(0.20, 0.10, 0.05), mottle=0.4,
                        swirl=((0.034, 0.013, 0.006), 0.6), coat=0.5)
    m_gold = K.metal("gold", (0.80, 0.60, 0.28), seed=12.0, rough=0.2, tarnish=(0.20, 0.13, 0.06), amount=0.65)
    m_cat = K.plastic("catalin", F, None, (0.62, 0.31, 0.055), (0.80, 0.62, 0.40), seed=13.0, rough=0.13, sss=0.35, yellow=0.7,
                      mottle=0.2, swirl=((0.80, 0.52, 0.16), 0.55), chip=(0.85, 0.6, 0.25))
    fixed = []
    sh = shell(F, rng)
    sh.data.materials.append(m_shell)
    arc = lambda cx, cy, r, a0, a1, n: [(cx + r * np.cos(a), cy + r * np.sin(a)) for a in np.linspace(np.radians(a0), np.radians(a1), n)]
    case = R.prism("case", F, arc(910, 120, 58.8, -90, 0, 10) + arc(910, FOOT - 60, 58.8, 0, 90, 10) + arc(330, 360, 298.8, 90, 270, 60),
                   YM + 22 * S, 0.14)
    case.data.materials.append(m_shell)
    fixed += [sh, case]
    m_rub = K.rubber("rubber")
    for x0 in (240, 800):
        ft = R.prism(f"foot{x0}", F, G.rounded_rect(x0, FOOT - 2, x0 + 80, GROUND_V, 3), YM + 0.03, 0.03)
        ft.data.materials.append(m_rub)
        fixed.append(ft)

    zl = lambda v: (GROUND_V - v) * S
    rd = L["dial"]["rx"]
    dial = R.prism("dial", F, G.circle(du, dv, rd + 6, 96), YM + 0.0034, 0.0006)
    m_unlit = K.dial_ground("dial_unlit", F, False, du, dv, rd + 6, rd + 6, seed=2.0)
    m_lit = K.dial_ground("dial_lit", F, True, du, dv, rd + 6, rd + 6, lamp=L["lamp"]["at"], seed=2.0)
    dial.data.materials.append(m_unlit)
    gl = K.clear(K.disc("glass", F, du, dv, rd + 3, YM - 0.0004, 0.0012, n=160, dome=0.006))
    gl.data.materials.append(K.glass("glass", zl(dv + rd), zl(dv + rd - 50)))
    ring = K.bezel("gold_ring", F, du, dv, L["ring"]["rx"], rd - 2, YM + 0.004, 0.0088, n=192)
    ring.data.materials.append(m_gold)

    m_line = K.flat("knob_line", (0.03, 0.02, 0.012), 0.5)
    knobs = {}
    for kid in ("power", "tune"):
        c = SP.controls[kid]
        depth = 0.018
        ob = K.round_knob(f"knob_{kid}", c["r"], depth, face=0.74, dish=0.0011, taper=0.95)
        ob.data.materials.append(m_cat)
        center = K.put(F, ob, c["at"][0], c["at"][1], YM - depth - 0.0015)
        rr = c["r"] * S
        ln = K.bar(f"line_{kid}", ob, rr * 0.36, rr * 0.68, rr * 0.07, y=0.0004, thick=0.0006)
        ln.data.materials.append(m_line)
        knobs[kid] = {"objects": [ob, ln], "center": center, "r": c["r"]}

    prints = K.print_scale(F, SP.scale, YM + 0.0034 - 0.00006, fonts + "/league-gothic-dial.ttf", ink("ink"))
    return {
        "fixed": fixed, "esc": [ring], "knobs": knobs, "dial": dial, "dial_mats": (m_unlit, m_lit), "dial_shape": "round",
        "glass": gl, "prints": prints,
        "boxes": {"esc": (du - 204, dv - 204, du + 204, dv + 204), "dial": (du - 188, dv - 188, du + 188, dv + 188),
                  "glass": (du - 182, dv - 182, du + 182, dv + 182), "glow": (60, 90, 600, 630)},
    }
