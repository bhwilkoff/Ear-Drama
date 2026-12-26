#!/usr/bin/env python3
"""Fit gate for Now Playing (D3-9): its queue and Share verbs stay on one line, the dialog never scrolls sideways,
and no face name overflows, at 320, 375, 390 and 430 px, light and dark. Reads the live catalog (needs the network)
in headless Chrome, muted, with the media element's play stubbed so nothing is ever heard.

The period radios (Decision 094, RADIOS-DESIGN §4.2 and §9.2), with --radios (or --only-radios): each radio in
design-radios.json `set`, opened by the ?radio=<id> door, at 320, 375, 390, 430, 844 x 390 and 1440 px, light and dark, playing
and paused (the media element is a stub that reports playing or paused; nothing loads or sounds). Radio mode (R7c):
Fails on:
  - Now Playing not in radio mode, or scrolling sideways;
  - a radio drawn under 240 px tall (the picture must return instead), or outside the screen less its gutter (16 px,
    8 in phone portrait);
  - a radio not drawn whole: its solid art (shadows aside) meets an edge of its window (RADIOS-DESIGN §1.1);
  - the options row not one line of at most five slots, each at least 44 px tall and wide, or a sixth slot;
  - the chrome not shown on entry, or still shown 4 s later; with ?a11y=1, the chrome faded;
  - with the chrome shown, a click on Close or the Radio menu landing on anything else (the side band covered Radio);
  - with the chrome shown, any box of it (the header strip, the bottom block or side band) meeting the set's box, or
    the set stepped out; with it faded, the set not back at full size and centered;
  - at 1440 px light: a touch on the power knob waking the faded chrome, or a touch off the set not waking it;
  - a control's hit box under 44 px, or two push buttons whose centers are under 44 px apart;
  - any text in the drawing other than the dial scale's marks (no maker, model or call letters can be drawn);
  - the standard transport, options row and seek bar missing under the radio;
  - the lamp lit while paused, or dark while playing; on a set with no lamp, its power control disagreeing;
  - Reduce Motion (emulated for the whole radios run): any running animation, animation or transition over 0 s on the
    radio's elements (the lamp and the needle cut, §5.5).
--shots DIR writes a PNG per radio, width, scheme and state (the 375 px frames through a 375 px iframe: headless
Chrome lays a page out wider than about 500 px otherwise). The tool also prints the keyboard focus order of the
radio's controls and presses its power knob to see the stub toggle.

    python3 tools/web_fit_nowplaying.py                      # the classic gate; exit 1 on any problem
    python3 tools/web_fit_nowplaying.py --radios --shots DIR  # also every radio, with frames
    python3 tools/web_fit_nowplaying.py --only-radios --options --shots DIR  # radio mode and the options row only
    RADIO_ART=DEST ...   # serve the published sprites placed by tools/fetch_radio_art.py DEST (else a rendered set shows only its live parts)

It also opens Now Playing at 375x812, 375x667, 1440x900 and 1440x700 and fails if the options row is not whole on
the first screen (drop the artFit() call in js/app.js: seen failing 2026-12-26).

Negative controls: set `.np-verbs` to `flex-wrap: wrap` and `.np-verbs .btn` to `flex: 1 0 70%` in css/styles.css;
the two verbs drop a line apart and this fails. For the radios: in js/app.js radioFit change `(vw - 2 * gutter)` to `vw` (the
gutter dropped); "leaves the screen less its gutter" fails at the phone widths. Or in js/radio-mode.js drop `if (o.held()) { arm(); return; }`; "with ?a11y=1 the chrome faded" fails. Or in css/styles.css give `.radio-mode .np-radio-set:not([hidden])` `inset: 0`
(the set ignores the chrome's room); "the chrome ... lies over the set" fails (seen 2026-11-29). Or set `.radio-mode .np-top`
back to `z-index: 1`; at 1440 px and 844 x 390 the side band covers the header and "a click on #np-radio lands on ..." fails
(the owner could not click Radio, 2026-12-03). Or add a `text` element to a
radio's drawing; "text in the drawing" fails. Or restore the R3 console (git show 5c218564:design-radios.json); its
art meets the bottom of its window and "not drawn whole" fails at every width (seen 2026-11-28: 20 problems). Reduce Motion: the global `@media (prefers-reduced-motion: reduce)` rule in css/styles.css already
zeroes every transition and animation, so defeat both layers: delete its `transition`/`animation` lines, change the
`.radio-set` rule's `no-preference` to `all`, and set `fade` in js/radio.js update() to `sp.lamp.fadeMs`; it fails with
"radio-set has animation rx-in" and "a 0.3s transition on opacity" (seen 2026-11-29, console).
"""
import base64, json, os, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fixture  # noqa: E402
import web_fit_ports  # noqa: E402
from webdrive import Browser  # noqa: E402

ITEM = 'abbottandcostelloshow%7C1949-02-03'
JS = r"""(() => {
  const bad = [];
  const dlg = document.getElementById('now-playing');
  const kids = [...document.querySelectorAll('.np-verbs .btn')];
  const tops = kids.map(b => Math.round(b.getBoundingClientRect().top));
  if (kids.length < 2) bad.push('the queue and Share verbs are not both there');
  if (new Set(tops).size > 1) bad.push('verbs wrap apart: tops ' + tops);
  const row = document.querySelector('.np-verbs').getBoundingClientRect();
  kids.forEach(b => { const r = b.getBoundingClientRect(); if (r.right > row.right + 1 || r.left < row.left - 1) bad.push('a verb leaves its row'); });
  if (dlg.scrollWidth > dlg.clientWidth + 1) bad.push('Now Playing scrolls sideways: ' + dlg.scrollWidth + ' > ' + dlg.clientWidth);
  document.querySelectorAll('#now-playing .g-face-name').forEach(n => {
    if (n.scrollWidth > n.clientWidth + 1) bad.push('overflow in a face name: ' + n.textContent.slice(0, 30));
  });
  if (document.getElementById('np-air').hidden) bad.push('On the air is hidden for an episode with credits');
  if (document.getElementById('np-night').hidden) bad.push('That night on the radio is hidden for a date with other broadcasts');
  const shown = document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map(n => n.getAttribute('aria-label')).join(' ');
  const iso = shown.match(/\d{4}[-‑](0[1-9]|1[0-2])([-‑](0[1-9]|[12]\d|3[01]))?(?!\d)/);
  if (iso) bad.push('an ISO date is on screen: ' + iso[0]);
  document.querySelectorAll('.versions .version').forEach(v => {
    const id = v.querySelector('label').textContent.match(/\w*_\w*|[A-Za-z]{4,}\d{3,}|\d{3,}[A-Za-z]{4,}/);
    if (id) bad.push('an archive.org identifier is in the Recordings list: ' + id[0]);
  });
  return JSON.stringify(bad);
})()"""

# A media element that reports playing or paused on demand and never loads or sounds: the radio reads real state.
STUB = r"""
(() => {
  const P = HTMLMediaElement.prototype;
  window.__media = { playing: false, t: 754 };
  P.play = function () { window.__media.playing = true; this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')); return Promise.resolve(); };
  P.pause = function () { window.__media.playing = false; this.dispatchEvent(new Event('pause')); };
  P.load = function () {};
  const def = (k, get, set) => Object.defineProperty(P, k, { configurable: true, get, set });
  def('paused', () => !window.__media.playing);
  def('readyState', () => 4);
  def('seeking', () => false);
  def('currentTime', () => window.__media.t, (v) => { window.__media.t = v; });
  def('buffered', () => ({ length: 1, start: () => 0, end: () => window.__media.t + 30 }));
  def('played', () => ({ length: 1, start: () => 0, end: () => window.__media.t }));
})();
"""

# Drawn whole (RADIOS-DESIGN §1.1): the radio's solid art (not its soft shadows) lies strictly inside its window and
# touches no edge of it. An edge it touches is an edge it was cut at (the R3 console ran its grille off the bottom).
# Its painted extent honors transforms and clip paths (a lamp's halo is clipped to the cabinet).
WHOLE = r"""(svg) => {
  const [, , VW, VH] = svg.getAttribute('viewBox').split(' ').map(Number);
  let gb = null;
  const ext = (n, m) => {
    if (n.getAttribute('filter') && n.getAttribute('fill') === '#000') return;
    const t = n.transform && n.transform.baseVal.consolidate();
    const mm = t ? m.multiply(t.matrix) : m;
    const c = n.getAttribute('clip-path');
    if (n.tagName === 'g' && !c) { for (const k of n.children) ext(k, mm); return; }
    if (n.tagName === 'image') return;  // a rendered layer's box is its frame, not its paint: SPRITE_EDGES reads its pixels
    const b = n.getBBox();
    let [x0, y0, x1, y1] = [b.x, b.y, b.x + b.width, b.y + b.height];
    if (c) { const k = svg.querySelector(c.slice(4, -1)).firstElementChild.getBBox(); [x0, y0, x1, y1] = [Math.max(x0, k.x), Math.max(y0, k.y), Math.min(x1, k.x + k.width), Math.min(y1, k.y + k.height)]; }
    if (x1 <= x0 || y1 <= y0) return;
    for (const [x, y] of [[x0, y0], [x1, y1], [x0, y1], [x1, y0]]) {
      const p = new DOMPoint(x, y).matrixTransform(mm);
      gb = gb ? [Math.min(gb[0], p.x), Math.min(gb[1], p.y), Math.max(gb[2], p.x), Math.max(gb[3], p.y)] : [p.x, p.y, p.x, p.y];
    }
  };
  for (const n of svg.children) if (n.tagName !== 'defs') ext(n, new DOMMatrix());
  return gb && (gb[0] < 1 || gb[1] < 1 || gb[2] > VW - 1 || gb[3] > VH - 1)
    ? `the radio is not drawn whole: its art spans ${gb.map(Math.round)} and meets the edge of its ${VW}x${VH} window` : null;
}"""

# A rendered set is whole when no opaque pixel of its body touches the body sprite's frame where that frame is the
# radio's window edge (a render cropped by its camera shows paint on the edge).
SPRITE_EDGES = r"""(async () => {
  const im = document.querySelector('#np-radio-set svg.radio-art image');
  if (!im) return [];
  const svg = im.ownerSVGElement, [, , VW, VH] = svg.getAttribute('viewBox').split(' ').map(Number);
  const x = +im.getAttribute('x'), y = +im.getAttribute('y'), w = +im.getAttribute('width'), h = +im.getAttribute('height');
  const img = new Image(); img.src = im.href.baseVal; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const W = c.width, H = c.height, px = g.getImageData(0, 0, W, H).data, a = (i, j) => px[(j * W + i) * 4 + 3];
  const edge = (name, n, f) => { let m = 0; for (let k = 0; k < n; k++) m = Math.max(m, f(k)); return m > 24 ? name : null; };
  const out = [];
  if (x <= 1) out.push(edge('left', H, j => a(0, j)));
  if (x + w >= VW - 1) out.push(edge('right', H, j => a(W - 1, j)));
  if (y <= 1) out.push(edge('top', W, i => a(i, 0)));
  if (y + h >= VH - 1) out.push(edge('bottom', W, i => a(i, H - 1)));
  return out.filter(Boolean).map(e => `the rendered body is cut at the ${e} of its window (opaque pixels on the frame)`);
})()"""

RADIO_JS = r"""((w) => {
  const bad = [];
  const dlg0 = document.getElementById('now-playing');
  if (!dlg0.classList.contains('radio-mode') && !document.getElementById('np-radio-set').hidden) bad.push('the radio shows but Now Playing is not in radio mode');
  const set = document.getElementById('np-radio-set');
  const view = set.querySelector('.radio-set');
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const dlg = document.getElementById('now-playing');
  if (!view || set.hidden) return JSON.stringify({ bad: [], shown: false, h: 0 });
  const r = view.getBoundingClientRect();
  if (r.height < 239.5) bad.push(`the radio is ${Math.round(r.height)} px tall, under 240`);
  const g = vw < 600 && vh > vw ? 8 : 16;
  if (r.left < g - 0.5 || r.right > vw - g + 0.5 || r.top < g - 0.5 || r.bottom > vh - g + 0.5) bad.push(`the radio (${[r.left, r.top, r.right, r.bottom].map(Math.round)}) leaves the screen less its ${g} px gutter (${vw}x${vh})`);
  const fit = Math.min(vh - 2 * g, (vw - 2 * g) * r.height / r.width, (window.__capW || Infinity) * r.height / r.width);
  if (dlg0.classList.contains('chrome-off') && r.height < fit - 2) bad.push(`the radio is ${Math.round(r.height)} px tall where ${Math.floor(fit)} fits`);
  const row = [...document.querySelectorAll('.np-options > *')].filter(n => !n.hidden && getComputedStyle(n).display !== 'none');
  if (row.length > 5) bad.push(`the options row has ${row.length} slots, over five`);
  const tops = new Set(row.map(n => Math.round(n.getBoundingClientRect().top)));
  if (tops.size > 1) bad.push('the options row wraps: tops ' + [...tops]);
  for (const n of row) { const b = n.getBoundingClientRect(); if (b.height < 43.5 || b.width < 43.5) bad.push(`options slot ${n.id || n.className} is ${Math.round(b.width)}x${Math.round(b.height)}, under 44`); }
  const whole = (__WHOLE__)(view.querySelector('svg.radio-art'));
  if (whole) bad.push(whole);
  if (dlg.scrollWidth > dlg.clientWidth + 1) bad.push('Now Playing scrolls sideways: ' + dlg.scrollWidth + ' > ' + dlg.clientWidth);
  if (document.documentElement.scrollWidth > vw + 1) bad.push('the page scrolls sideways');
  for (const id of ['np-seek', 'np-speed', 'np-sleep', 'np-radio']) if (!document.getElementById(id) || !document.getElementById(id).getBoundingClientRect().height) bad.push(`${id} is missing from the chrome`);
  const ctls = [...view.querySelectorAll('.rx-ctl')].filter(n => !n.hidden && n.getAttribute('role') !== 'img');
  for (const n of ctls) {
    const b = n.getBoundingClientRect();
    if (b.width < 43.5 || b.height < 43.5) bad.push(`control ${n.dataset.id} hit box ${Math.round(b.width)}x${Math.round(b.height)}, under 44`);
  }
  const btns = ctls.filter(n => n.tagName === 'BUTTON').map(n => n.getBoundingClientRect()).sort((a, b) => a.left - b.left);
  for (let i = 1; i < btns.length; i++) {
    const d = (btns[i].left + btns[i].width / 2) - (btns[i - 1].left + btns[i - 1].width / 2);
    if (d < 43.5) bad.push(`push buttons ${i - 1} and ${i} are ${Math.round(d)} px apart, under 44`);
  }
  const words = [...view.querySelectorAll('svg text')];
  for (const t of words) if (!t.closest('.rx-scale')) bad.push('text in the drawing outside the dial scale: ' + t.textContent);
  const lamp = view.querySelector('.rx-lamp');
  const lit = lamp ? parseFloat(getComputedStyle(lamp).opacity) : 0;
  const playing = !document.getElementById('audio').paused;
  if (lamp && playing && lit < 0.9) bad.push(`the lamp is ${lit} while playing`);
  if (lamp && !playing && lit > 0.05) bad.push(`the lamp is ${lit} while paused`);
  // A set with no dial lamp (the battery set, the transistor) shows power by its switch or wheel.
  const pw = view.querySelector('.rx-ctl[data-id=power]');
  const on = pw && (pw.getAttribute('aria-pressed') === 'true' || /^On/.test(pw.getAttribute('aria-valuetext') || ''));
  if (!lamp && pw && on !== playing) bad.push(`the power control reads ${on ? 'on' : 'off'} while ${playing ? 'playing' : 'paused'}`);
  // Reduce Motion (RADIOS-DESIGN §5.5): the lamp and the needle cut. No running animation, no transition longer than 0 on the radio.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) bad.push('prefers-reduced-motion is not emulated: the Reduce Motion check is blind');
  const moving = (view.getAnimations ? view.getAnimations({ subtree: true }) : []).filter(a => a.playState === 'running');
  if (moving.length) bad.push(`Reduce Motion: ${moving.length} animation(s) running on the radio (${moving.map(a => a.animationName || a.transitionProperty).join(',')})`);
  for (const n of [view, ...view.querySelectorAll('*')]) {
    const cs = getComputedStyle(n);
    if (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0) bad.push(`Reduce Motion: ${n.className && n.className.baseVal !== undefined ? n.className.baseVal : n.className} has animation ${cs.animationName}`);
    if (cs.transitionProperty !== 'all' || cs.transitionDuration !== '0s') {
      const ds = cs.transitionDuration.split(',').map(parseFloat);
      if (ds.some(d => d > 0)) bad.push(`Reduce Motion: a ${cs.transitionDuration} transition on ${cs.transitionProperty}`);
    }
  }
  const order = ctls.map(n => `${n.dataset.id}:${n.getAttribute('role')}:${n.getAttribute('aria-label')}${n.getAttribute('aria-valuetext') ? ' (' + n.getAttribute('aria-valuetext') + ')' : ''}`);
  return JSON.stringify({ bad, shown: true, h: Math.round(r.height), w: Math.round(r.width), order, marks: words.map(t => t.textContent) });
})"""

RADIO_JS = RADIO_JS.replace('__WHOLE__', WHOLE)

CHROME = r"""(() => { const d = document.getElementById('now-playing'); return d.classList.contains('chrome-off') ? 'faded' : 'shown'; })()"""

# The owner, 2026-11-29: "Text on top of an old radio doesn't make sense if it isn't integrated into the design."
# With the chrome shown, no box of it (the header strip, the bottom block or side band) may meet the set's box, and
# the set must be there (not stepped out); with it faded, the set is back at the largest size the screen allows.
PLACE = r"""JSON.stringify((() => {
  const d = document.getElementById('now-playing'), set = d.querySelector('#np-radio-set .radio-set');
  if (!set || d.querySelector('#np-radio-set').hidden) return ['the radio is not shown'];
  const r = set.getBoundingClientRect(), bad = [];
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, g = vw < 600 && vh > vw ? 8 : 16;
  if (!d.classList.contains('chrome-off')) {
    if (getComputedStyle(d.querySelector('#np-radio-set')).visibility === 'hidden') bad.push('the set stepped out while the chrome shows');
    for (const sel of ['.np-top', '.np-panel']) {
      const c = d.querySelector(sel).getBoundingClientRect();
      if (c.left < r.right - 0.5 && r.left < c.right - 0.5 && c.top < r.bottom - 0.5 && r.top < c.bottom - 0.5)
        bad.push(`the chrome (${sel} ${[c.left, c.top, c.right, c.bottom].map(Math.round)}) lies over the set (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    }
    // The header's controls take their own clicks: nothing (the side band, the set) lies over their centers.
    for (const id of ['np-close', 'np-radio']) {
      const e = document.getElementById(id), b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      const own = id === 'np-radio' ? e.closest('.np-radio-pick') : e;
      if (!hit || !own.contains(hit)) bad.push(`a click on #${id} lands on ${hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + '.' + String(hit.className).split(' ')[0] : 'nothing'}`);
    }
  } else {
    const fit = Math.min(vh - 2 * g, (vw - 2 * g) * r.height / r.width, (window.__capW || Infinity) * r.height / r.width);
    if (r.height < fit - 2) bad.push(`faded, the set is ${Math.round(r.height)} px tall where ${Math.floor(fit)} fits`);
    if (Math.abs((r.top + r.bottom) / 2 - vh / 2) > 2 && r.height < vh - 2 * g - 2) bad.push('faded, the set is not centered');
  }
  return bad.concat([d.classList.contains('chrome-side') ? 'side' : 'stacked']);
})())"""

# Each fact RadioMode.holds reads, printed when the chrome did not fade, so the failure names its hold.
HOLDS = r"""JSON.stringify((() => { const d = document.getElementById('now-playing'); const f = document.activeElement; let pop = null;
  try { pop = [...d.querySelectorAll(':popover-open')].map(n => n.id); } catch { /* no Popover API */ }
  return { offline: API.isOffline(), guest: Player.following, paused: Player.audio.paused, error: !!Player.error, ready: Player.audio.readyState,
           focus: f && (f.id || f.tagName), visible: !!f && f.matches(':focus-visible'), pop, dialogs: [...document.querySelectorAll('dialog[open]')].map(n => n.id || n.className) }; })())"""

FRAME = """<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#777}</style>
<iframe id="fit" src="%s" width="%d" height="%d" style="border:0;display:block"></iframe>"""


def serve():
    work = scratch.temp_dir(prefix='fit-np-')
    art = os.environ.get('RADIO_ART')  # a tools/fetch_radio_art.py DEST: the published sprites, served at art/radios/render
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'catalog', 'docs', 'worker', 'windows') and not (art and f == 'art'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    if art:
        os.makedirs(os.path.join(work, 'art', 'radios'), exist_ok=True)
        for sub in sorted(os.listdir(os.path.join(ROOT, 'art', 'radios'))):
            os.symlink(os.path.abspath(art) if sub == 'render' else os.path.join(ROOT, 'art', 'radios', sub), os.path.join(work, 'art', 'radios', sub))
        for top in sorted(os.listdir(os.path.join(ROOT, 'art'))):
            if top != 'radios':
                os.symlink(os.path.join(ROOT, 'art', top), os.path.join(work, 'art', top))
    html = open(os.path.join(ROOT, 'index.html')).read().replace(
        '<head>', '<head><meta name="ed-data" content="' + web_fixture.base() + '">', 1)
    open(os.path.join(work, 'index.html'), 'w').write(html)
    srv_code = ("import sys,http.server,functools\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work)
    return work, port, srv


def open_player(b, url, ctx='document'):
    """Opens an episode page, presses Play (stubbed) and opens Now Playing; returns False if the page never drew."""
    b.goto(url, 5)
    q = (lambda e: f"(() => {{ const f = document.querySelector('iframe#fit'); const d = f ? f.contentDocument : document; return {e}; }})()")
    deadline = time.time() + 45
    while time.time() < deadline and not b.js(q("!!d.querySelector('.btn-play')")):
        time.sleep(0.5)
    if not b.js(q("!!d.querySelector('.btn-play')")):
        return False
    b.js(q("(d.querySelector('.btn-play').click(), 1)"))
    time.sleep(1.5)
    b.js(q("(d.getElementById('mini-open').click(), 1)"))
    return True


def classic(b, port):
    problems = 0
    for dark in (False, True):
        for w in (320, 375, 390, 430):
            b.ws.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': 900, 'deviceScaleFactor': 1, 'mobile': True})
            b.ws.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            if not open_player(b, f'http://127.0.0.1:{port}/?item={ITEM}&mute=1'):
                print(f"BLIND {w} {'dark' if dark else 'light'}: the episode page never drew in 45 s (live catalog unreachable or slow)")
                problems += 1
                continue
            deadline = time.time() + 12
            while time.time() < deadline and b.js("document.getElementById('np-night').hidden"):
                time.sleep(0.5)
            out = json.loads(b.js(JS))
            problems += len(out)
            print(('FAIL ' if out else 'ok   ') + f"{w} {'dark' if dark else 'light'} {out or ''}")
    return problems


# The options row is on the first screen, whole, with nothing scrolled (WEB-DESIGN §6.4a; audit F3, 2026-12-26).
FOLD = r"""(() => {
  const d = document.getElementById('now-playing'), r = d.querySelector('.np-options').getBoundingClientRect();
  const end = d.getBoundingClientRect().top + d.clientTop + d.clientHeight;
  const cut = Math.round(r.bottom - Math.min(end, window.innerHeight));
  return JSON.stringify(d.scrollTop || cut > 0 ? [`the options row is cut off by ${cut} px on the first screen`] : []);
})()"""


def fold(b, port, shots):
    problems = 0
    for w, h in ((375, 812), (375, 667), (1440, 900), (1440, 700)):
        b.ws.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': w < 500})
        if not open_player(b, f'http://127.0.0.1:{port}/?item={ITEM}&mute=1'):
            print(f'BLIND fold {w}x{h}: the episode page never drew')
            problems += 1
            continue
        time.sleep(3)
        out = json.loads(b.js(FOLD))
        problems += len(out)
        print(('FAIL ' if out else 'ok   ') + f'fold {w}x{h} {out or ""}')
        if shots:
            snap(b, os.path.join(shots, f'np-{w}x{h}.png'), w, h)
    return problems


def radios(b, port, work, shots):
    data = json.load(open(os.path.join(ROOT, 'design-radios.json')))
    art_index = json.load(open(os.path.join(ROOT, 'art', 'radios', 'render', 'index.json'))).get('radios', {}) if os.environ.get('RADIO_ART') else {}
    problems = 0
    printed = set()
    only = os.environ.get('RADIOS')
    for rid in [r for r in data['set'] if not only or r in only.split(',')]:
        for dark in (False, True):
            scheme = 'dark' if dark else 'light'
            b.ws.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': scheme}, {'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
            for w, h in ((320, 900), (375, 900), (390, 900), (430, 900), (844, 390), (1440, 900)):
                b.ws.call('Emulation.setDeviceMetricsOverride', {'width': w if w > 500 else 600, 'height': h, 'deviceScaleFactor': 2, 'mobile': False})
                url = f'http://127.0.0.1:{port}/?item={ITEM}&mute=1&radio={rid}'
                if w < 500:
                    # Headless Chrome will not lay a page out narrower than about 500 px: frame it.
                    frame = os.path.join(work, f'frame-{w}.html')
                    open(frame, 'w').write(FRAME % (url.replace(f'http://127.0.0.1:{port}', ''), w, h))
                    page = f'http://127.0.0.1:{port}/frame-{w}.html'
                else:
                    page = url
                if not open_player(b, page):
                    print(f'BLIND {rid} {w} {scheme}: the episode page never drew')
                    problems += 1
                    continue
                inner = "document.querySelector('iframe#fit') ? document.querySelector('iframe#fit').contentWindow : window"
                deadline = time.time() + 20
                while time.time() < deadline and not b.js(f"!!({inner}).document.querySelector('#np-radio-set .radio-set')"):
                    time.sleep(0.4)
                # Never upscaled past the largest sprite (§4.2 rule 1): the fit the checks expect honors the same cap.
                lay = art_index.get(rid)
                b.js(f"(({inner}).__capW = {max(lay['widths']) / 2 if lay else 'Infinity'}, 1)")
                if lay and w == 1440 and not dark:
                    cut = json.loads(b.js(f"({inner}).eval({json.dumps(SPRITE_EDGES)}).then(JSON.stringify)"))
                    problems += len(cut)
                    print(('FAIL ' if cut else 'ok   ') + f"{rid:9} body sprite {cut or 'clear of its window edges'}")
                for state in ('playing', 'paused'):
                    b.js(f"(() => {{ const W = {inner}; W.__media.playing = {'true' if state == 'playing' else 'false'}; "
                         f"W.document.getElementById('audio').dispatchEvent(new Event('{'play' if state == 'playing' else 'pause'}')); return 1; }})()")
                    time.sleep(1.6)
                    out = json.loads(b.js(f"(() => {{ const W = {inner}; return W.eval({json.dumps(RADIO_JS)})({w}); }})()"))
                    bad = out['bad']
                    if not out['shown']:
                        vb = data['radios'][rid]['viewBox']
                        if w >= 375 or (w - 32) * vb[1] / vb[0] >= 240:  # a wide set may give the picture back at 320
                            bad = bad + ['the radio is not shown']
                        note = 'picture shown (radio would be under 240 px)'
                    else:
                        note = f"{out['w']}x{out['h']} marks {out['marks']}"
                    problems += len(bad)
                    print(('FAIL ' if bad else 'ok   ') + f"{rid:9} {w:4} {scheme:5} {state:7} {note} {bad or ''}")
                    if out['shown'] and rid not in printed:
                        printed.add(rid)
                        print('      focus order: ' + ' | '.join(out['order']))
                    if shots and w in (375, 1440) and state == 'paused' and rid in (os.environ.get('SHOTS_OF') or rid):
                        snap(b, os.path.join(shots, f'{rid}-{w}-{scheme}-{state}.png'), w, h)
                if out.get('shown'):
                    W = f"({inner})"
                    chrome = lambda: b.js(f"{W}.eval({json.dumps(CHROME)})")
                    # Shown on entry: open Now Playing afresh (close, then the mini player), with no input after.
                    # What reaches the dialog, and when the chrome changes, logged so a failure says why (never retried).
                    b.js(f"""(() => {{ const W = {W}; const d = W.document.getElementById('now-playing'); W.__log = []; const t0 = W.performance.now();
                      for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'focusin', 'toggle']) d.addEventListener(k, (e) => W.__log.push(k + '@' + Math.round(W.performance.now() - t0) + (e.screenX !== undefined ? ' ' + e.screenX + ',' + e.screenY : '') + (e.defaultPrevented ? ' consumed' : '') + (k === 'focusin' ? ' ' + (e.target.id || e.target.className) + (e.target.matches(':focus-visible') ? ' visible' : '') : '')), true);
                      new W.MutationObserver(() => W.__log.push('class@' + Math.round(W.performance.now() - t0) + ' ' + d.className)).observe(d, {{ attributes: true, attributeFilter: ['class'] }}); return 1; }})()""")
                    # A real click (the browser's own input), so the dialog's first focus is a pointer's, not a keyboard's.
                    m = json.loads(b.js(f"JSON.stringify((() => {{ const d = {W}.document; d.getElementById('now-playing').close(); const r = d.getElementById('mini-open').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; }})())"))
                    for t in ('mousePressed', 'mouseReleased'):
                        b.ws.call('Input.dispatchMouseEvent', {'type': t, 'x': m[0], 'y': m[1], 'button': 'left', 'clickCount': 1})
                    time.sleep(0.5)
                    first = chrome()
                    placed = json.loads(b.js(f"{W}.eval({json.dumps(PLACE)})"))
                    layout = placed.pop()
                    if shots and w in (375, 1440):
                        snap(b, os.path.join(shots, f'{rid}-{w}-{scheme}-chrome-shown.png'), w, h)
                    time.sleep(4.3)
                    later = chrome()
                    regrown = json.loads(b.js(f"{W}.eval({json.dumps(PLACE)})"))[:-1]
                    bad = ([] if first == 'shown' else ['the chrome is not shown on entry']) + ([] if later == 'faded' else ['the chrome is still shown 4.8 s after entry'])
                    bad += placed + regrown
                    if bad:
                        print('      log: ' + ' | '.join(json.loads(b.js(f"JSON.stringify({W}.__log)"))[:40]))
                        print('      holds: ' + b.js(f"{W}.eval({json.dumps(HOLDS)})"))
                    if shots and w in (375, 1440):
                        time.sleep(0.4)
                        snap(b, os.path.join(shots, f'{rid}-{w}-{scheme}-chrome-faded.png'), w, h)
                    if w == 1440 and not dark:
                        # Touch, not a mouse: a touch makes no pointer move. The knob consumes its touch; a corner does not.
                        k = json.loads(b.js("JSON.stringify((() => { const n = document.querySelector('.rx-ctl[data-id=power]') || document.querySelector('.rx-ctl'); const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())"))
                        def touch(x, y):
                            for t in ('touchStart', 'touchEnd'):
                                b.ws.call('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
                        touch(k[0], k[1])
                        time.sleep(0.3)
                        knob = chrome()
                        touch(k[0], k[1])  # the knob's tap toggled play; put it back
                        time.sleep(0.3)
                        touch(20, h / 2)
                        time.sleep(0.3)
                        corner = chrome()
                        bad += ([] if knob == 'faded' else ['a touch on the knob woke the chrome']) + ([] if corner == 'shown' else ['a touch off the set did not wake the chrome'])
                        b.js("(() => { document.getElementById('now-playing').close(); return 1; })()")
                        b.goto(f'http://127.0.0.1:{port}/?item={ITEM}&mute=1&radio={rid}&a11y=1', 5)
                        open_player(b, f'http://127.0.0.1:{port}/?item={ITEM}&mute=1&radio={rid}&a11y=1')
                        time.sleep(6)
                        held = chrome()
                        bad += [] if held == 'shown' else ['with ?a11y=1 the chrome faded']
                        if shots:
                            snap(b, os.path.join(shots, f'{rid}-{w}-{scheme}-a11y-held.png'), w, h)
                    problems += len(bad)
                    print(('FAIL ' if bad else 'ok   ') + f"{rid:9} {w:4} {scheme:5} chrome   {bad or 'shown on entry (' + layout + ', clear of the set), faded after 4 s, set full again' + (', knob does not wake, a tap does, ?a11y=1 holds' if w == 1440 and not dark else '')}")
                if rid == data['set'][0] and w == 1440 and not dark:
                    # The power knob is a real control: a press of Space on it pauses the (stub) player, and again plays.
                    got = b.js("(() => { const n = document.querySelector('.rx-ctl[data-id=power]'); n.focus(); const a0 = Player.audio.paused; "
                               "n.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); const a = Player.audio.paused; "
                               "n.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); return [a0, a, Player.audio.paused]; })()")
                    ok = got[1] != got[0] and got[2] == got[0]
                    problems += 0 if ok else 1
                    print(('ok   ' if ok else 'FAIL ') + f'power knob, Space twice: paused {got[0]}, then {got[1]}, then {got[2]}')
    return problems


def snap(b, path, w, h):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if w < 500:
        r = b.ws.call('Page.captureScreenshot', {'clip': {'x': 0, 'y': 0, 'width': w, 'height': h, 'scale': 1}}, timeout=30)
        open(path, 'wb').write(base64.b64decode(r['data']))
    else:
        b.screenshot(path)


def options_frames(b, port, work, shots):
    """Radio off: Now Playing's options row (five equal slots, RADIOS-DESIGN §8.1) at 375 (framed) and 1440, light and dark."""
    problems = 0
    for dark in (False, True):
        scheme = 'dark' if dark else 'light'
        b.ws.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': scheme}]})
        for w in (320, 375, 1440):
            h = 900
            b.ws.call('Emulation.setDeviceMetricsOverride', {'width': w if w > 500 else 600, 'height': h, 'deviceScaleFactor': 2, 'mobile': False})
            url = f'/?item={ITEM}&mute=1&radio=off'
            if w < 500:
                open(os.path.join(work, f'frame-{w}.html'), 'w').write(FRAME % (url, w, h))
                page = f'http://127.0.0.1:{port}/frame-{w}.html'
            else:
                page = f'http://127.0.0.1:{port}{url}'
            if not open_player(b, page):
                print(f'BLIND options {w} {scheme}'); problems += 1; continue
            time.sleep(1.5)
            inner = "(document.querySelector('iframe#fit') ? document.querySelector('iframe#fit').contentWindow : window)"
            got = json.loads(b.js(f"""JSON.stringify((() => {{ const d = {inner}.document; const row = [...d.querySelectorAll('.np-options > *')].filter(n => !n.hidden && {inner}.getComputedStyle(n).display !== 'none');
              const bs = row.map(n => n.getBoundingClientRect()); const r = d.querySelector('.np-options').getBoundingClientRect();
              return {{ n: row.length, tops: [...new Set(bs.map(x => Math.round(x.top)))], ws: bs.map(x => Math.round(x.width)), hs: bs.map(x => Math.round(x.height)), y: r.top, right: Math.round(r.right), vw: d.documentElement.clientWidth }}; }})())"""))
            bad = []
            if got['n'] > 5: bad.append(f"{got['n']} slots")
            if len(got['tops']) > 1: bad.append('wraps')
            if min(got['hs'] + got['ws']) < 44: bad.append(f"a slot under 44 px: {got['ws']} x {got['hs']}")
            if got['right'] > got['vw']: bad.append('leaves the screen')
            problems += len(bad)
            print(('FAIL ' if bad else 'ok   ') + f"options {w:4} {scheme:5} {got['n']} slots {got['ws']} wide {bad or ''}")
            if shots and w in (375, 1440):
                b.js(f"({inner}.document.querySelector('.np-options').scrollIntoView({{ block: 'center' }}), 1)")
                time.sleep(0.3)
                snap(b, os.path.join(shots, f'options-{w}-{scheme}.png'), w, h)
    return problems


def main():
    args = sys.argv[1:]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    work, port, srv = serve()
    b = Browser(port=0, profile=os.path.join(work, 'prof'), headless=True)
    b.ws.call('Page.addScriptToEvaluateOnNewDocument', {'source': STUB})
    problems = 0
    try:
        if '--only-radios' not in args:
            problems += classic(b, port)
            problems += fold(b, port, shots)
        if '--radios' in args or '--only-radios' in args:
            problems += radios(b, port, work, shots)
        if '--options' in args:
            problems += options_frames(b, port, work, shots)
    finally:
        b.close()
        srv.terminate()
    print(f'{"FAIL" if problems else "PASS"}: {problems} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
