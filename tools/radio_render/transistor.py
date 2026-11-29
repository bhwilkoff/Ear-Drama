"""The transistor portable (1955-1962): a red plastic case under a leather handle on chrome lugs, a punched gold
grille in a chrome surround, a black dial ring behind a clear lens in a chrome bezel with the gold tuning wheel at
its center, a second wheel for volume in its own well and an earphone jack (RADIOS-DESIGN §2.9, R7c). Our own form:
no maker, badge or lettering. The front is read from design-radios.json. No pilot lamp, so no glow.

Wear, never mirrored: it rode in a beach bag and a coat pocket, so the corners are scuffed pale and the left side
faded; a thumb greased the case round the tuning wheel; the grille took a dent low on its left.
"""
import numpy as np

import radio_common as R
import radio_geom as G
import radio_kit as K

S = R.S
SP = K.Spec("transistor")
VIEW = SP.view
GROUND_V = 760
AIM_V = 470
YM = K.YF
BODY = (30, 190, 970, 760, 70)


def shell(F, rng):
    cell = 0.8
    U, V = K.grid(VIEW, cell)
    sdb = K.sd_rrect(U, V, *BODY)
    h = -K.roundover(-sdb, 18) * S
    s = SP.bbox("surround")
    h -= 0.0022 * K.ss(-K.sd_rrect(U, V, s[0] - 3, s[1] - 3, s[2] + 3, s[3] + 3, 38), -3, 3)
    t, p = SP.controls["tune"], SP.controls["power"]
    h -= 0.003 * K.ss(-K.sd_circle(U, V, t["at"][0], t["at"][1], 164), -3, 3)
    h -= 0.003 * K.ss(-K.sd_circle(U, V, p["at"][0], p["at"][1], SP.layers["well"]["rx"]), -5, 5)
    j = SP.layers["jack"]
    h -= 0.0008 * K.ss(-K.sd_circle(U, V, j["cx"], j["cy"], 19), -3, 3)
    h += 0.00035 * (R.fbm(U.shape, 380, rng, 2) - 0.5)
    return K.relief("shell", F, U, V, h, sdb, YM, cell)


def build(F, tex, fonts, work):
    rng = np.random.default_rng(1958)
    t, p = SP.controls["tune"], SP.controls["power"]
    tu, tv = t["at"]
    pu, pv = p["at"]
    mask = K.wear_mask(
        "transistor_wear", VIEW, 1958,
        knobs=[(tu, tv, 166, 0.9, 1.5, 0.7, 0.6), (pu, pv, 64, 0.8, 1.9, 0.6, 0.3)],
        edges=[(742, 760, 0.9, 380, 260), (190, 206, 0.7, 700, 220)],
        palms=[(52, 470, 26, 150, 0.7), (948, 560, 22, 120, 0.5), (640, 216, 120, 14, 0.4)],
        chips=[(48, 740, 7, 1.3), (954, 206, 6, 1.2), (958, 742, 5, 1.5), (40, 212, 4, 1.0), (300, 756, 3, 3.5), (640, 728, 3, 1.5),
               (968, 480, 3, 0.8), (700, 194, 2.5, 3.0)],
        corners=[(86, 706, 50, 0.6), (616, 704, 45, 0.5), (660, 700, 40, 0.5), (84, 246, 40, 0.4)],
        keep_out=[(82, 242, 618, 708), (tu - 166, tv - 166, tu + 166, tv + 166), (pu - 66, pv - 66, pu + 66, pv + 66)],
        drags=[(640, 230, 940, 246, 0.5, 0.55, 3), (630, 560, 716, 740, 0.4, 0.5, -6), (860, 600, 950, 720, 0.4, 0.5, 5)],
        n_scratch=46, n_ding=14, low_v=None, bounds=(40, 200, 960, 750))

    m_shell = K.plastic("case_red", F, mask, (0.34, 0.028, 0.018), (1.25, 2.6, 2.0), seed=31.0, rough=0.2, sun=(0.35, -0.5), yellow=0.6,
                        grime_col=(0.30, 0.24, 0.20), chip=(0.62, 0.30, 0.24), mottle=0.15, coat=0.45)
    m_chrome = K.metal("chrome", (0.78, 0.79, 0.80), seed=32.0, rough=0.09, tarnish=(0.30, 0.27, 0.22), amount=0.4, pit=(0.14, 0.07, 0.03))
    m_chrome2 = K.metal("chrome_bezel", (0.78, 0.79, 0.80), seed=33.0, rough=0.09, tarnish=(0.30, 0.27, 0.22), amount=0.5, pit=(0.14, 0.07, 0.03))
    m_goldw = K.metal("wheel_gold", (0.80, 0.60, 0.28), seed=34.0, rough=0.22, tarnish=(0.24, 0.16, 0.07), amount=0.55)
    fixed = []
    sh = shell(F, rng)
    sh.data.materials.append(m_shell)
    case = R.prism("case", F, G.offset(G.rounded_rect(30, 190, 970, 760, 70, 16), -1.2), YM + 18 * S, 0.11)
    case.data.materials.append(m_shell)
    fixed += [sh, case]

    # the handle and its lugs stand on the top of the case, behind its front edge
    strap = R.prism("strap", F, SP.outline("strap", 200), YM + 0.045, 0.02)
    R.bevel(strap, 0.003, 4, 40)
    strap.data.materials.append(K.leather("leather"))
    fixed.append(strap)
    for lid in ("lug-l", "lug-r"):
        b = SP.bbox(lid)
        lg = R.prism(lid, F, G.rounded_rect(b[0], b[1], b[2], b[3] - 8, 9), YM + 0.040, 0.03)
        R.bevel(lg, 0.002, 3, 40)
        lg.data.materials.append(m_chrome)
        fixed.append(lg)

    # the grille: a chrome frame, and inside it one punched sheet with a plain border
    so, si = SP.outline("surround", 160), SP.outline("plate", 160, 0)
    fr = R.slab("surround", F, so, [si], YM + 0.0008, 0.0016, 0.0013, 4)
    fr.data.materials.append(m_chrome)
    pb = SP.bbox("plate", 1)
    sheet = R.prism("grille", F, G.offset(si, 2), YM + 0.0016, 0.0008)
    sheet.data.materials.append(K.perforated("grille_gold", F, (0.74, 0.58, 0.28), pb, pitch=9.0, seed=35.0))
    fixed += [fr, sheet]

    # the dial: a black ring the scale is printed on, a clear lens over it, the bezel over both
    m_black = K.plastic("dial_black", F, None, (0.014, 0.012, 0.011), (2.2, 1.9, 1.5), seed=36.0, rough=0.34, yellow=0.5, mottle=0.2,
                        grime_col=(0.5, 0.45, 0.4))
    dial = R.prism("dial", F, G.circle(tu, tv, 157, 128), YM + 0.0028, 0.0006)
    dial.data.materials.append(m_black)
    zl = lambda v: (GROUND_V - v) * S
    lens = K.lathe("lens", [(102 * S, 0.0), (151 * S, 0.0), (151 * S, 0.001), (102 * S, 0.001)], 160, closed=True)
    x, z = F.xz(tu, tv)
    lens.location = (x, YM + 0.0010, z)
    K.clear(lens)
    lens.data.materials.append(K.glass("lens", zl(tv + 150), zl(tv + 110), seed=3.0))
    bz = K.bezel("bezel", F, tu, tv, 162, 151, YM + 0.003, 0.0058, n=192)
    bz.data.materials.append(m_chrome2)

    j = SP.layers["jack"]
    jr = K.bezel("jack", F, j["cx"], j["cy"], j["rx"], 6.5, YM + 0.0008, 0.0022, n=48)
    jr.data.materials.append(m_chrome)
    jh = K.disc("jack_hole", F, j["cx"], j["cy"], 7, YM + 0.0006, 0.0005, n=24)
    jh.data.materials.append(K.flat("hole", (0.006, 0.006, 0.006), 0.8))
    fixed += [jr, jh]

    m_dot = K.flat("wheel_dot", (0.02, 0.015, 0.01), 0.5)
    knobs = {}
    for kid, c, r in (("tune", t, t["w"] / 2), ("power", p, p["w"] / 2)):
        rim, face, cap = K.wheel(f"wheel_{kid}", r, thick=0.007, teeth=72 if kid == "tune" else 44)
        rim.data.materials.append(m_chrome)
        face.data.materials.append(m_goldw)
        cap.data.materials.append(m_chrome)
        dot = K.child(K.lathe(f"dot_{kid}", [(0.0, 0.0002), (r * S * 0.05, 0.0002), (r * S * 0.05, 0.0008), (0.0, 0.0008)], 24), rim)
        dot.location = (0, 0, r * S * 0.74)
        dot.data.materials.append(m_dot)
        center = K.put(F, rim, c["at"][0], c["at"][1], YM - 0.0046)
        knobs[kid] = {"objects": [rim, face, cap, dot], "center": center, "r": r}

    m_cream = K.flat("scale_cream", (0.72, 0.66, 0.50), 0.6)
    prints = K.print_scale(F, SP.scale, YM + 0.0028 - 0.00006, fonts + "/league-gothic-dial.ttf", m_cream)
    return {
        "fixed": fixed, "esc": [bz], "knobs": knobs, "dial": dial, "dial_mats": (m_black, m_black), "dial_shape": "round",
        "lamp": False, "glass": lens, "prints": prints,
        "boxes": {"esc": (tu - 170, tv - 170, tu + 170, tv + 170), "dial": (tu - 160, tv - 160, tu + 160, tv + 160),
                  "glass": (tu - 156, tv - 156, tu + 156, tv + 156)},
    }
