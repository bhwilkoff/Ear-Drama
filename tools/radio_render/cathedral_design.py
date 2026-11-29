"""The cathedral's front, drawn in design-radios.json's viewBox units (1000 x 1120, v down).

An original 1930s cathedral form (RADIOS-DESIGN §1.1, §4.1 item 4: no maker, badge, model or lettering).
Plain Python, so tools/radio_render/preview_front.py can draw it without Blender. The live parts sit where
design-radios.json's `controls` and the scale put them; tools/test_radio_art.py holds layout.json to them.
"""
from radio_geom import svg_path, resample, offset, rounded_rect, slot, lancet, circle

VIEW = (1000, 1120)
GROUND_V = 1086          # the plinth's underside
BODY_D = "M 60 1020 L 60 600 C 60 286.4 341.6 40 500 40 C 658.4 40 940 286.4 940 600 L 940 1020 Z"
FACE_D = "M 150 985 L 150 630 C 150 369.6 381 165 500 165 C 619 165 850 369.6 850 630 L 850 985 Z"
GRILLE_D = "M 232 690 L 232 560 C 232 378 422.5 228 500 228 C 577.5 228 768 378 768 560 L 768 690 Z"
ESC_D = "M 395 855 L 395 760 C 395 734.8 451.7 715 500 715 C 548.3 715 605 734.8 605 760 L 605 855 Z"
WINDOW = (420, 748, 580, 830, 14)          # x0, y0, x1, y1, corner radius (the `window` layer)
KNOBS = {"tone": (312, 922, 46), "tune": (500, 906, 58), "power": (688, 922, 46)}   # id: (u, v, r), as `controls`
SCALE = {"c": (500, 1010), "r": 228, "fromDeg": -17, "toDeg": 17, "tick": 14, "textR": 200, "size": 20,
         "needle": {"pivot": (500, 1010), "len": 250, "width": 3.5}}


def outline(d, n):
    return resample(svg_path(d)[0], n)


def front():
    body = outline(BODY_D, 360)
    face = outline(FACE_D, 320)
    grille = outline(GRILLE_D, 280)
    openings = []
    # two center slots
    openings.append(slot(463, 491, 262, 646))
    openings.append(slot(509, 537, 262, 646))
    # a lancet each side
    for x0, x1 in ((391, 445), (555, 609)):
        pts, _ = lancet(x0, x1, 360, 646, rise=1.0)
        openings.append(pts)
    # the outer sweeps: a band inside the grille's edge, from its foot up over the shoulder
    g_out, g_in = offset(grille, -14), offset(grille, -56)
    for side in (-1, 1):
        run = [i for i in range(len(grille))
               if g_out[i][1] <= 676 and g_in[i][1] <= 676 and (side * (g_in[i][0] - 500)) >= 128
               and (side * (g_out[i][0] - 500)) >= 128]
        # the indices form one run per side once the outline's start is rotated away from it
        runs, cur = [], []
        for i in range(len(grille)):
            if i in run:
                cur.append(i)
            elif cur:
                runs.append(cur)
                cur = []
        if cur:
            if runs and runs[0][0] == 0:
                runs[0] = cur + runs[0]
            else:
                runs.append(cur)
        best = max(runs, key=len)
        openings.append([g_out[i] for i in best] + [g_in[i] for i in reversed(best)])
    return {
        "body": body,
        "face": face,
        "grille": grille,
        "openings": openings,
        "esc": outline(ESC_D, 160),
        "window": rounded_rect(*WINDOW),
        "bead": offset(body, -26),
        "inlay_outer": offset(face, -16),
        "inlay_inner": offset(face, -19),
        "screws": [(262, 300), (738, 300), (500, 731), (500, 843)],
    }
