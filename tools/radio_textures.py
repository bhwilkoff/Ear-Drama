#!/usr/bin/env python3
"""The period radios' three texture tiles (Decision 093, RADIOS-DESIGN §2.7), made here from fixed seeds so no
license question arises and every platform ships the same bitmaps. Stdlib only: integer-hash lattice noise and a
small PNG writer. The seeds and sizes are `textures` in design-radios.json; the tiles go to art/radios/*.png.

    python3 tools/radio_textures.py           # write the tiles
    python3 tools/radio_textures.py --check   # exit 1 if a tile on disk differs from what the seeds make

Every tile is seamless: the noise lattice wraps at the tile's own period, and the grain and weave repeat a whole
number of times across it. Values are light (about 150 to 255) because the tiles are laid over a material with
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


def wood(w, h, seed):
    """Vertical grain: long, gently wandering lines of earlywood and latewood, fine pores, and a slow figure."""
    rows = []
    for y in range(h):
        v = y / h
        row = bytearray(w)
        for x in range(w):
            u = x / w
            warp = 0.38 * (fbm(u, v, 3, 2, seed, 4) - 0.5) + 0.06 * (fbm(u, v, 8, 12, seed + 7, 3) - 0.5)
            pos = u * 14 + warp * 3.0
            ring = pos % 1.0
            depth = 0.45 + 0.55 * hash2(int(pos) % 14, 0, seed + 3)        # each ring its own darkness
            late = depth * max(0.0, 1 - abs(ring - 0.66) / (0.08 + 0.1 * depth)) ** 1.4
            fine = (u * 47 + warp * 5.0 + 0.25 * (fbm(u, v, 12, 4, seed + 13, 2) - 0.5)) % 1.0
            hair = max(0.0, 1 - abs(fine - 0.5) / 0.07) ** 2               # thin hairlines between the rings
            pores = fbm(u, v, 96, 6, seed + 29, 2)
            pores = max(0.0, pores - 0.6) * 2.8                            # short dark flecks along the grain
            streak = fbm(u, v, 24, 1, seed + 37, 3)                        # long tone streaks down the board
            figure = fbm(u, v, 2, 3, seed + 41, 3)                         # broad light and dark of the board
            val = 240 - 84 * late - 22 * hair - 30 * pores - 40 * (streak - 0.5) - 30 * (figure - 0.5)
            row[x] = max(0, min(255, int(round(val / 3)) * 3))             # steps of 3 keep the tile small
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


MAKERS = {'wood-grain': wood, 'cloth-weave': cloth, 'fine-noise': noise}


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
