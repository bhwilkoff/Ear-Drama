#!/usr/bin/env python3
"""The period radios' texture tiles (Decision 093, RADIOS-DESIGN §2.7): straight grain, figure, crazing, cloth,
fine noise and a punched grille, made here from fixed seeds so no
license question arises and every platform ships the same bitmaps. Stdlib only: integer-hash lattice noise and a
small PNG writer. The seeds and sizes are `textures` in design-radios.json; the tiles go to art/radios/*.png.

    python3 tools/radio_textures.py           # write the tiles
    python3 tools/radio_textures.py --check   # exit 1 if a tile on disk differs from what the seeds make

Every tile is seamless: the noise lattice wraps at the tile's own period (domain warps included), the weave and the
crazing cells repeat a whole number of times across it, and the figure's chevron is a triangle wave of u. Values are light (about 150 to 255) because the tiles are laid over a material with
`multiply`: white leaves the material as it is, darker marks it.

--check compares the bytes. If only the deflate stream differs (another zlib build) while every decoded pixel is
the same, it says so and passes; a changed seed changes the pixels and fails.

Negative control: change one seed in design-radios.json `textures`; --check fails naming that tile.
"""
import json, math, os, struct, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'art', 'radios')
M32 = 0xFFFFFFFF


def hash2(ix, iy, seed):
    """A 32-bit integer hash of a lattice point, the same on every machine."""
    h = (ix * 374761393 + iy * 668265263 + seed * 2246822519) & M32
    h = ((h ^ (h >> 13)) * 1274126177) & M32
    h ^= h >> 16
    return h / M32


def smooth(t):
    return t * t * (3 - 2 * t)


def vnoise(x, y, px, py, seed):
    """Value noise on a lattice that wraps every px by py cells, so a tile of that many cells is seamless."""
    x0, y0 = math.floor(x), math.floor(y)
    fx, fy = smooth(x - x0), smooth(y - y0)
    a = hash2(x0 % px, y0 % py, seed)
    b = hash2((x0 + 1) % px, y0 % py, seed)
    c = hash2(x0 % px, (y0 + 1) % py, seed)
    d = hash2((x0 + 1) % px, (y0 + 1) % py, seed)
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy


def fbm(u, v, cx, cy, seed, octaves=4):
    """Fractal noise over a tile measured in 0..1 (u, v); the coarsest octave has cx by cy cells."""
    total, amp, norm = 0.0, 1.0, 0.0
    for o in range(octaves):
        f = 1 << o
        total += amp * vnoise(u * cx * f, v * cy * f, cx * f, cy * f, seed + o * 101)
        norm += amp
        amp *= 0.5
    return total / norm


def stretch(vals, w, h, lo_v, hi_v, q=3):
    """Maps raw values onto lo_v..hi_v (clipping the outer 0.5 % so a stray pore cannot flatten the tile), quantized
    to steps of q so the PNG stays small."""
    s = sorted(vals[::7])
    lo, hi = s[len(s) // 200], s[-len(s) // 200 - 1]
    rows = []
    for y in range(h):
        row = bytearray(w)
        for x in range(w):
            t = min(1.0, max(0.0, (vals[y * w + x] - lo) / (hi - lo)))
            row[x] = min(255, int(round((lo_v + (hi_v - lo_v) * t) / q)) * q)
        rows.append(row)
    return rows


def wood(w, h, seed):
    """Straight-grained walnut, quarter-sawn: dense fine streaks of uneven width and darkness running the board's
    length (domain-warped so they drift, never wave), a few stronger late-wood lines, open pores as short dark dashes
    along the grain, and a broad light and dark of the board. No ring repeats at a fixed pitch."""
    vals = []
    for y in range(h):
        v = y / h
        for x in range(w):
            u = x / w
            drift = 0.035 * (fbm(u, v, 3, 2, seed, 3) - 0.5) + 0.008 * (fbm(u, v, 8, 4, seed + 7, 2) - 0.5)
            uu = (u + drift) % 1.0
            streak = fbm(uu, v, 48, 2, seed + 11, 3)
            fine = fbm(uu, v, 160, 3, seed + 13, 2)
            pos = uu * 9 + 2.2 * fbm(uu, v, 2, 1, seed + 17, 2)
            ring = pos % 1.0
            depth = hash2(int(pos) % 9, 0, seed + 3)
            late = max(0.0, 1 - abs(ring - 0.5) / (0.015 + 0.05 * depth)) * (0.3 + 0.7 * depth)
            pore = max(0.0, fbm(uu, v, 320, 24, seed + 29, 1) - 0.76) * 4.0
            tone = fbm(u, v, 2, 1, seed + 41, 3)
            vals.append(0.6 * streak + 0.25 * fine - 0.4 * late - 0.3 * pore + 0.8 * tone)
    return stretch(vals, w, h, 130, 255)


def figure(w, h, seed):
    """Figured walnut for the show panels: crotch feathers rising in nested chevrons from a central stem, with
    fiddleback ripples across them (the shimmer a lacquered face throws). Seamless across: the chevron uses a
    triangle wave of u."""
    vals = []
    for y in range(h):
        v = y / h
        for x in range(w):
            u = x / w
            tri = abs(((u + 0.5) % 1.0) - 0.5) * 2            # 0 at the edges, 1 at the center, periodic
            warp = 1.3 * (fbm(u, v, 3, 3, seed, 4) - 0.5) + 0.25 * (fbm(u, v, 12, 8, seed + 3, 2) - 0.5)
            amp = 1.4 + 2.0 * fbm(u, v, 2, 2, seed + 23, 2)
            feather = (v * 6 + (1 - tri) ** 1.3 * amp + warp) % 1.0
            band = max(0.0, 1 - abs(feather - 0.5) / (0.2 + 0.25 * fbm(u, v, 4, 4, seed + 31, 2))) ** 0.9
            streak = fbm(u, v, 64, 4, seed + 11, 3)
            ripple = 0.5 + 0.5 * math.sin(2 * math.pi * (v * 22 + 1.6 * fbm(u, v, 4, 4, seed + 19, 2)))
            pore = max(0.0, fbm(u, v, 300, 24, seed + 29, 1) - 0.76) * 4.0
            tone = fbm(u, v, 2, 2, seed + 41, 3)
            vals.append(-0.3 * band + 0.45 * streak + 0.16 * ripple - 0.3 * pore + 0.7 * tone)
    return stretch(vals, w, h, 120, 255)


def crazing(w, h, seed):
    """Aged lacquer's crazing: a fine net of hairline cracks (the edges of a jittered cell pattern), mostly white so
    it barely marks the finish under multiply."""
    n = 14
    pts = {}
    for i in range(n):
        for j in range(n):
            pts[(i, j)] = (i + 0.15 + 0.7 * hash2(i, j, seed), j + 0.15 + 0.7 * hash2(i, j, seed + 1))
    rows = []
    for y in range(h):
        row = bytearray(w)
        for x in range(w):
            px, py = x / w * n, y / h * n
            ci, cj = int(px), int(py)
            d1 = d2 = 9.0
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    i, j = ci + di, cj + dj
                    qx, qy = pts[(i % n, j % n)]
                    qx += i - i % n
                    qy += j - j % n
                    d = math.hypot(px - qx, py - qy)
                    if d < d1:
                        d1, d2 = d, d1
                    elif d < d2:
                        d2 = d
            edge = max(0.0, 1 - (d2 - d1) / 0.035)
            fade = fbm(x / w, y / h, 3, 3, seed + 5, 2)
            val = 255 - 150 * edge * max(0.0, fade - 0.25) * 1.6
            row[x] = max(0, min(255, int(round(val / 5)) * 5))
        rows.append(row)
    return rows


def cloth(w, h, seed):
    """A 2/2 twill of slubbed threads, as period grille cloth: 32 threads each way across the tile."""
    n = 32
    cell = w // n
    warp_tone = [0.86 + 0.14 * hash2(i, 0, seed) for i in range(n)]
    weft_tone = [0.82 + 0.18 * hash2(0, i, seed + 3) for i in range(n)]
    rows = []
    for y in range(h):
        row = bytearray(w)
        j, fy = divmod(y, cell)
        for x in range(w):
            i, fx = divmod(x, cell)
            over = ((i + j) // 2) % 2 == 0                                   # twill: two over, two under, stepping
            if over:
                t = (fx + 0.5) / cell
                shade = 1 - 0.4 * (2 * t - 1) ** 2
                tone = warp_tone[i]
            else:
                t = (fy + 0.5) / cell
                shade = 1 - 0.4 * (2 * t - 1) ** 2
                tone = weft_tone[j]
            slub = 0.9 + 0.2 * fbm(x / w, y / h, 4, 16 if over else 2, seed + 11, 2)
            val = 255 * tone * shade * slub * 0.92
            row[x] = max(0, min(255, int(round(val / 4)) * 4))
        rows.append(row)
    return rows


def noise(w, h, seed):
    """A fine, even grain for plastics, glass dust and dial faces."""
    rows = []
    for y in range(h):
        row = bytearray(w)
        for x in range(w):
            u, v = x / w, y / h
            soft = fbm(u, v, 8, 8, seed, 3)
            grain = hash2(x, y, seed + 5)
            val = 226 + 34 * (soft - 0.5) + 30 * (grain - 0.5)
            row[x] = max(0, min(255, int(round(val / 4)) * 4))
        rows.append(row)
    return rows


def perforation(w, h, seed):
    """A punched metal grille: round holes on a staggered grid, 4 rows of 4 across the tile (alternate rows moved half
    a pitch, so the stagger repeats). Each hole is dark where the cloth behind shows, darkest under its upper-left
    edge (the plate's thickness shades it) and lighter along its lower-right rim, antialiased by 4 x 4 samples."""
    n = 4
    p = w / n
    rad = 0.3 * p
    rows = []
    for y in range(h):
        row = bytearray(w)
        for x in range(w):
            acc = 0.0
            for sy in range(4):
                for sx in range(4):
                    px, py = x + (sx + 0.5) / 4, y + (sy + 0.5) / 4
                    j = int(py // p)
                    off = (p / 2) if j % 2 else 0.0
                    k = math.floor((px - off) / p)
                    dx, dy = px - ((k + 0.5) * p + off), py - (j + 0.5) * p
                    d = math.hypot(dx, dy)
                    if d > rad:
                        acc += 255
                        continue
                    depth = 54 + 14 * hash2(k % n, j % n, seed)
                    lit = (dx + dy) / (rad * 1.414)
                    rim = max(0.0, (d / rad - 0.72) / 0.28)
                    acc += depth + max(0.0, lit) * rim * 120 - max(0.0, -lit) * 24 * (1 - rim)
            row[x] = max(0, min(255, int(round(acc / 16 / 3)) * 3))
        rows.append(row)
    return rows


MAKERS = {'wood-grain': wood, 'wood-figure': figure, 'crazing': crazing, 'cloth-weave': cloth, 'fine-noise': noise,
          'perforation': perforation}


def paeth(a, b, c):
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    return a if pa <= pb and pa <= pc else (b if pb <= pc else c)


def png(rows):
    """An 8-bit grayscale PNG; each row takes the filter with the smallest sum of magnitudes."""
    w, h = len(rows[0]), len(rows)
    raw = bytearray()
    prev = bytearray(w)
    for row in rows:
        cands = []
        for ft in range(5):
            out = bytearray([ft])
            for x in range(w):
                a = row[x - 1] if x else 0
                b = prev[x]
                c = prev[x - 1] if x else 0
                pred = (0, a, b, (a + b) // 2, paeth(a, b, c))[ft]
                out.append((row[x] - pred) & 0xFF)
            cands.append(out)
        best = min(cands, key=lambda o: sum(v if v < 128 else 256 - v for v in o[1:]))
        raw += best
        prev = row

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & M32)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))


def pixels(data):
    """The decoded filter stream of a PNG this tool wrote (IDAT inflated), to compare across zlib builds."""
    i, idat = 8, b''
    while i < len(data):
        n = struct.unpack('>I', data[i:i + 4])[0]
        if data[i + 4:i + 8] == b'IDAT':
            idat += data[i + 8:i + 8 + n]
        i += 12 + n
    return zlib.decompress(idat)


def tiles():
    spec = json.load(open(os.path.join(ROOT, 'design-radios.json')))['textures']
    for name, t in sorted(spec.items()):
        if name.startswith('$'):
            continue
        yield name, t, png(MAKERS[name](t['w'], t['h'], t['seed']))


def main():
    check = '--check' in sys.argv
    os.makedirs(OUT, exist_ok=True)
    bad = 0
    for name, t, data in tiles():
        path = os.path.join(OUT, name + '.png')
        if check:
            have = open(path, 'rb').read() if os.path.exists(path) else b''
            if have == data:
                print(f'  ok    {name}.png  {len(data)} bytes, byte for byte')
            elif have and pixels(have) == pixels(data):
                print(f'  ok    {name}.png  same pixels; the deflate stream differs (zlib {zlib.ZLIB_RUNTIME_VERSION})')
            else:
                print(f'  FAIL  {name}.png  differs from what seed {t["seed"]} makes')
                bad += 1
        else:
            open(path, 'wb').write(data)
            print(f'  wrote {name}.png  {t["w"]}x{t["h"]}  {len(data)} bytes')
    if check:
        print('FAIL: a tile differs from its seed' if bad else 'PASS: every tile regenerates from its seed')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
