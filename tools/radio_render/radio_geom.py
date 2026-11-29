"""Plain-Python 2D geometry for the radio renders (no bpy), so the outlines can be checked off Blender.

Every outline is a list of (u, v) points in the radio's viewBox units (v down), as design-radios.json draws.
"""
import math


def _cubic(p0, p1, p2, p3, t):
    a = 1 - t
    return tuple(a * a * a * p0[i] + 3 * a * a * t * p1[i] + 3 * a * t * t * p2[i] + t * t * t * p3[i] for i in (0, 1))


def _quad(p0, p1, p2, t):
    a = 1 - t
    return tuple(a * a * p0[i] + 2 * a * t * p1[i] + t * t * p2[i] for i in (0, 1))


def svg_path(d, steps=24):
    """Absolute M/L/C/Q/Z paths (the grammar design-radios.json uses) -> list of closed subpaths of points."""
    tok = d.replace(",", " ").split()
    subs, cur, i, pos = [], [], 0, (0.0, 0.0)
    num = lambda k: float(tok[k])
    while i < len(tok):
        c = tok[i]
        if c == "M":
            if cur:
                subs.append(cur)
            pos = (num(i + 1), num(i + 2))
            cur = [pos]
            i += 3
        elif c == "L":
            pos = (num(i + 1), num(i + 2))
            cur.append(pos)
            i += 3
        elif c == "C":
            p1, p2, p3 = (num(i + 1), num(i + 2)), (num(i + 3), num(i + 4)), (num(i + 5), num(i + 6))
            cur += [_cubic(pos, p1, p2, p3, k / steps) for k in range(1, steps + 1)]
            pos = p3
            i += 7
        elif c == "Q":
            p1, p2 = (num(i + 1), num(i + 2)), (num(i + 3), num(i + 4))
            cur += [_quad(pos, p1, p2, k / steps) for k in range(1, steps + 1)]
            pos = p2
            i += 5
        elif c == "Z":
            if cur:
                subs.append(cur)
            cur = []
            i += 1
        else:
            raise ValueError("unsupported path token " + c)
    if cur:
        subs.append(cur)
    return [dedupe(s) for s in subs]


def dedupe(pts, eps=1e-6):
    out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > eps:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= eps:
        out.pop()
    return out


def area(pts):
    """Signed area in (u, v) with v down: positive means clockwise on screen."""
    s = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        s += a[0] * b[1] - b[0] * a[1]
    return s / 2


def resample(pts, n):
    """A closed outline resampled to n points evenly by length."""
    segs, tot = [], 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        segs.append((a, b, L))
        tot += L
    out, acc, k = [], 0.0, 0
    for i in range(n):
        target = tot * i / n
        while k < len(segs) - 1 and acc + segs[k][2] < target:
            acc += segs[k][2]
            k += 1
        a, b, L = segs[k]
        t = (target - acc) / L if L else 0
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def offset(pts, d, miter=2.5):
    """Grow (d > 0) or shrink (d < 0) a closed outline by d units, mitered and clamped."""
    out = _offset(pts, d, miter, True)
    if d and (abs(area(out)) > abs(area(pts))) != (d > 0):
        out = _offset(pts, d, miter, False)
    return out


def _offset(pts, d, miter, cw):
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % n]
        norms = []
        for a, b in ((p0, p1), (p1, p2)):
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy) or 1
            norms.append((-dy / L, dx / L) if cw else (dy / L, -dx / L))
        nx, ny = norms[0][0] + norms[1][0], norms[0][1] + norms[1][1]
        L = math.hypot(nx, ny) or 1
        nx, ny = nx / L, ny / L
        dot = max(1 / miter, nx * norms[0][0] + ny * norms[0][1])
        out.append((p1[0] + nx * d / dot, p1[1] + ny * d / dot))
    return out


def rounded_rect(x0, y0, x1, y1, r, n=8):
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return dedupe(pts)


def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def slot(x0, x1, y0, y1, n=12):
    """A slot with semicircular ends, top and bottom."""
    r = (x1 - x0) / 2
    cx = (x0 + x1) / 2
    pts = []
    for k in range(n + 1):
        a = math.pi + math.pi * k / n
        pts.append((cx + r * math.cos(a), y0 + r + r * math.sin(a)))
    for k in range(n + 1):
        a = math.pi * k / n
        pts.append((cx + r * math.cos(a), y1 - r + r * math.sin(a)))
    return dedupe(pts)


def lancet(x0, x1, y_spring, y1, rise=1.0, n=14):
    """A pointed (Gothic) arch opening: straight sides from y1 up to y_spring, two arcs meeting in a point."""
    w = x1 - x0
    R = w * rise  # equilateral arch when rise = 1
    pts = [(x0, y1), (x1, y1), (x1, y_spring)]
    # right arc: centered at (x0 + w - R, y_spring)... for an equilateral arch the centers sit on the opposite jamb
    cxr, cxl = x1 - R, x0 + R
    top_dx = (x0 + x1) / 2
    a_end = math.acos(max(-1, min(1, (top_dx - cxr) / R)))
    for k in range(1, n + 1):
        a = a_end * k / n
        pts.append((cxr + R * math.cos(a), y_spring - R * math.sin(a)))
    apex = pts[-1]
    a_end_l = math.acos(max(-1, min(1, (cxl - top_dx) / R)))
    for k in range(n - 1, -1, -1):
        a = a_end_l * k / n
        pts.append((cxl - R * math.cos(a), y_spring - R * math.sin(a)))
    pts = dedupe(pts)
    return pts, apex


def clip_halfplane(pts, axis, value, keep_less):
    """Sutherland-Hodgman against one axis-aligned line (axis 0 = u, 1 = v)."""
    out = []
    n = len(pts)
    inside = lambda p: (p[axis] <= value) if keep_less else (p[axis] >= value)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        ia, ib = inside(a), inside(b)
        if ia:
            out.append(a)
        if ia != ib:
            t = (value - a[axis]) / (b[axis] - a[axis])
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def band(outline, d_outer, d_inner, n=240):
    """The ring between two inward offsets of a closed outline (d_outer < d_inner, both positive inward)."""
    base = resample(outline, n)
    return offset(base, -d_outer), offset(base, -d_inner)
