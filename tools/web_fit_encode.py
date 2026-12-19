#!/usr/bin/env python3
"""Fit gate for the web's finished file (PLAYS-DESIGN §2.14 rule 6, js/plays-encode.js), in headless Chrome, muted.

A synthetic three seconds (a quiet tone with one click at 1.000 s) goes through `PlaysEncode.encode`. The gate asks
`AudioEncoder.isConfigSupported` itself which rung this browser should take (AAC-LC into .m4a, else Opus into .ogg,
else WAV) and checks that the file is that rung, named and typed for it; that progress rose to the end; that the
bytes parse with this file's own reader (MP4: the box tree, and stts/stsc/stsz/stco agreeing with mdat; Ogg: every
page's CRC, the granule positions, OpusHead and OpusTags); and that the same browser decodes it back to three
seconds with the click where it was put. Where `afinfo` (macOS) or `ffprobe` exists it reads the file too.
No live data; the file is kept at DIR/encoded.<ext> with `--shots DIR`.

    python3 tools/web_fit_encode.py [--shots DIR]      # exit 1 on any problem

Negative control: in js/plays-encode.js change `ftyp.length + moovSize + 8` to `+ 0` (every chunk offset is
wrong: the sample table check fails and the browser cannot decode it), or the CRC polynomial (every page fails).
"""
import base64, json, os, shutil, struct, subprocess, sys, tempfile, time, zlib  # noqa: F401

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import webdrive  # noqa: E402

PAGE = """<!doctype html><meta charset="utf-8"><title>encode</title>
<script src="js/plays-core.js"></script><script src="js/plays-encode.js"></script>"""

JS = r"""(async (MASK) => {
  if (typeof AudioEncoder !== 'undefined') {
    if (!AudioEncoder.__real) AudioEncoder.__real = AudioEncoder.isConfigSupported.bind(AudioEncoder);
    AudioEncoder.isConfigSupported = (c) => (MASK.includes(c.codec) ? Promise.resolve({ supported: false, config: c }) : AudioEncoder.__real(c));
  }
  const rate = 48000, n = rate * 3, click = rate;
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = 0.05 * Math.sin(2 * Math.PI * 220 * i / rate);
  for (let i = 0; i < 48; i++) s[click + i] = 0.9 * (1 - i / 48);
  let expected = 'wav';
  if (typeof AudioEncoder !== 'undefined') {
    for (const [kind, config] of [['m4a', { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 1, bitrate: 96000 }],
                                  ['ogg', { codec: 'opus', sampleRate: rate, numberOfChannels: 1, bitrate: 64000 }]]) {
      const r = await AudioEncoder.isConfigSupported(config).catch(() => null);
      if (r && r.supported) { expected = kind; break; }
    }
  }
  const progress = [];
  const f = await PlaysEncode.encode(s, rate, 'Adelphi: Scene II', { onProgress: (d, t) => progress.push(d / t) });
  const bytes = new Uint8Array(await f.blob.arrayBuffer());
  let back = null, peak = -1, error = '';
  try {
    const ctx = new OfflineAudioContext(1, 1, rate);
    const buf = await ctx.decodeAudioData(bytes.slice().buffer);
    const d = buf.getChannelData(0);
    let best = 0;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > best) { best = Math.abs(d[i]); peak = i; }
    back = buf.duration;
    peak = peak * rate / buf.sampleRate;
  } catch (e) { error = String(e); }
  let b64 = '';
  for (let i = 0; i < bytes.length; i += 0x8000) b64 += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return JSON.stringify({ expected, kind: f.kind, name: f.name, mime: f.mime, blobType: f.blob.type, progress,
                          back, peak, click, error, b64: btoa(b64), ua: navigator.userAgent });
})(%s)"""

CONTAINERS = {b'moov', b'trak', b'mdia', b'minf', b'stbl', b'edts', b'dinf'}


def boxes(b, start, end):
    out = []
    at = start
    while at < end:
        size, kind = struct.unpack('>I4s', b[at:at + 8])
        if size < 8 or at + size > end:
            raise ValueError(f'box {kind!r} at {at} has size {size} past {end}')
        out.append((kind, at, size))
        at += size
    return out


def find(b, path, start=0, end=None):
    end = len(b) if end is None else end
    for kind, at, size in boxes(b, start, end):
        if kind == path[0]:
            if len(path) == 1:
                return at, size
            inner = at + 8
            return find(b, path[1:], inner, at + size)
    raise ValueError(f'no {path[0]!r}')


def check_mp4(b):
    """Problems with an .m4a: box order (moov before mdat), the sample table against mdat, the AAC entry."""
    bad = []
    top = [k for k, _, _ in boxes(b, 0, len(b))]
    if top[:3] != [b'ftyp', b'moov', b'mdat']:
        bad.append(f'top-level boxes {top}')
    stbl = (b'moov', b'trak', b'mdia', b'minf', b'stbl')

    def body(name):
        at, size = find(b, stbl + (name,))
        return b[at + 12:at + size]
    stsz = body(b'stsz')
    fixed, count = struct.unpack('>II', stsz[:8])
    sizes = [fixed] * count if fixed else list(struct.unpack(f'>{count}I', stsz[8:8 + 4 * count]))
    stsc = body(b'stsc')
    rows = [struct.unpack('>III', stsc[4 + 12 * i:16 + 12 * i]) for i in range(struct.unpack('>I', stsc[:4])[0])]
    stco = body(b'stco')
    offsets = list(struct.unpack(f'>{struct.unpack(">I", stco[:4])[0]}I', stco[4:]))
    stts = body(b'stts')
    durs = [struct.unpack('>II', stts[4 + 8 * i:12 + 8 * i]) for i in range(struct.unpack('>I', stts[:4])[0])]
    if sum(c for c, _ in durs) != count:
        bad.append(f'stts counts {sum(c for c, _ in durs)} samples, stsz {count}')
    per = []
    for i, (first, n, _) in enumerate(rows):
        last = rows[i + 1][0] if i + 1 < len(rows) else len(offsets) + 1
        per += [n] * (last - first)
    if sum(per) != count:
        bad.append(f'stsc places {sum(per)} samples, stsz has {count}')
    mat, msize = find(b, (b'mdat',))
    lo, hi = mat + 8, mat + msize
    k = 0
    expect = lo
    for c, off in enumerate(offsets):
        if off != expect:
            bad.append(f'chunk {c + 1} at {off}, mdat data runs on at {expect}')
            break
        expect = off + sum(sizes[k:k + per[c]])
        k += per[c]
    if expect != hi:
        bad.append(f'samples end at {expect}, mdat ends at {hi}')
    at, size = find(b, stbl + (b'stsd',))
    entry = b[at + 16:at + size]
    if entry[4:8] != b'mp4a' or b'esds' not in entry:
        bad.append('stsd has no mp4a with esds')
    mdhd_at, _ = find(b, (b'moov', b'trak', b'mdia', b'mdhd'))
    scale, dur = struct.unpack('>II', b[mdhd_at + 20:mdhd_at + 28])
    if dur != sum(c * d for c, d in durs):
        bad.append(f'mdhd duration {dur} is not the sum of stts {sum(c * d for c, d in durs)}')
    return bad, f'{count} samples in {len(offsets)} chunks at {scale} Hz'


def check_ogg(b):
    bad = []
    at, pages, last = 0, 0, -1
    packets = []
    while at < len(b):
        if b[at:at + 4] != b'OggS':
            bad.append(f'no capture pattern at {at}')
            break
        flags = b[at + 5]
        granule, = struct.unpack('<q', b[at + 6:at + 14])
        seq, crc = struct.unpack('<II', b[at + 18:at + 26])
        nseg = b[at + 26]
        lacing = b[at + 27:at + 27 + nseg]
        size = 27 + nseg + sum(lacing)
        page = bytearray(b[at:at + size])
        page[22:26] = b'\0\0\0\0'
        if crc32_ogg(bytes(page)) != crc:
            bad.append(f'page {seq} CRC')
        if seq != pages:
            bad.append(f'page {pages} numbered {seq}')
        if pages > 1 and granule < last:
            bad.append(f'page {seq} granule goes back')
        last = granule
        body = b[at + 27 + nseg:at + size]
        cur, o = b'', 0
        for v in lacing:
            cur += body[o:o + v]
            o += v
            if v < 255:
                packets.append(cur)
                cur = b''
        at += size
        pages += 1
        end_flag = flags & 4
    if not packets or packets[0][:8] != b'OpusHead' or packets[1][:8] != b'OpusTags':
        bad.append('no OpusHead then OpusTags')
    if not end_flag:
        bad.append('last page lacks end of stream')
    return bad, f'{pages} pages, {len(packets) - 2} packets, final granule {last}'


def crc32_ogg(data):
    c = 0
    for x in data:
        c ^= x << 24
        for _ in range(8):
            c = ((c << 1) ^ 0x04C11DB7) & 0xFFFFFFFF if c & 0x80000000 else (c << 1) & 0xFFFFFFFF
    return c


def check(label, r, folder, say):
    data = base64.b64decode(r['b64'])
    print(f"     {label}: rung {r['kind']} (isConfigSupported says {r['expected']}), {len(data)} bytes")
    say(r['kind'] == r['expected'], f'{label}: the first supported rung is taken', f"{r['kind']} vs {r['expected']}")
    mime = {'m4a': 'audio/mp4', 'ogg': 'audio/ogg', 'wav': 'audio/wav'}[r['kind']]
    say(r['name'] == f"Adelphi Scene II.{r['kind']}" and r['mime'] == mime == r['blobType'], f'{label}: name and type', f"{r['name']} {r['mime']}")
    p = r['progress']
    say(bool(p) and p[-1] == 1 and all(a <= b for a, b in zip(p, p[1:])), f'{label}: progress rises to the end', f'{len(p)} steps')
    if r['kind'] == 'm4a':
        bad, what = check_mp4(data)
    elif r['kind'] == 'ogg':
        bad, what = check_ogg(data)
    else:
        bad, what = ([] if data[:4] == b'RIFF' and data[8:12] == b'WAVE' else ['not a RIFF WAVE']), 'WAV'
    say(not bad, f'{label}: the container parses and its tables agree with the data', '; '.join(bad) or what)
    say(r['back'] is not None and abs(r['back'] - 3.0) < 0.03, f'{label}: the browser decodes it to three seconds', r['error'] or f"{r['back']} s")
    say(r['peak'] >= 0 and abs(r['peak'] - r['click']) < 48 * 3, f'{label}: the click is where it was put (within 3 ms)', f"sample {r['peak']:.0f} vs {r['click']}")
    path = os.path.join(folder, f"encoded-{label.replace(' ', '-')}.{r['kind']}")
    os.makedirs(folder, exist_ok=True)
    open(path, 'wb').write(data)
    if shutil.which('afinfo'):
        out = subprocess.run(['afinfo', path], capture_output=True, text=True)
        dur = next((l.split()[-2] for l in out.stdout.splitlines() if 'estimated duration' in l), '')
        say(out.returncode == 0 and bool(dur) and abs(float(dur or 0) - 3.0) < 0.05, f'{label}: afinfo reads it as three seconds', f'{dur} s')
    if shutil.which('ffprobe'):
        out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_name,sample_rate,channels',
                              '-of', 'json', path], capture_output=True, text=True)
        info = json.loads(out.stdout or '{}')
        dur = float(info.get('format', {}).get('duration', 0))
        say(out.returncode == 0 and not out.stderr.strip() and abs(dur - 3.0) < 0.03, f'{label}: ffprobe reads it cleanly as three seconds',
            f"{info.get('streams')} {dur} s {out.stderr.strip()[:200]}")
    print(f'     file: {path}')


def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    work = tempfile.mkdtemp(prefix='fit-encode-')
    os.symlink(os.path.join(ROOT, 'js'), os.path.join(work, 'js'))
    open(os.path.join(work, 'index.html'), 'w').write(PAGE)
    port = 8800 + os.getpid() % 400
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1', '--directory', work],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    problems = 0

    def say(good, what, detail=''):
        nonlocal problems
        problems += 0 if good else 1
        print(('ok   ' if good else 'FAIL ') + what + (f'  {detail}' if detail else ''), flush=True)

    b = webdrive.Browser(port=9400 + os.getpid() % 400, profile=os.path.join(work, 'profile'))
    runs = []
    try:
        b.goto(f'http://127.0.0.1:{port}/index.html', settle=1.5)
        for label, mask in (('native', []), ('without AAC', ['mp4a.40.2']), ('without AAC or Opus', ['mp4a.40.2', 'opus'])):
            runs.append((label, json.loads(b.js(JS % json.dumps(mask), timeout=90))))
    finally:
        b.close()
        srv.terminate()
    print(f"     Chrome: {runs[0][1]['ua'] if runs else '?'}")
    for label, r in runs:
        check(label, r, shots or work, say)
    print(f'{"FAIL" if problems else "PASS"}: {problems} problems (this Chrome takes the {runs[0][1]["kind"] if runs else "?"} rung)')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
