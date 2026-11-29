#!/usr/bin/env python3
"""Fit gate for Now Playing (D3-9): its queue and Share verbs stay on one line, the dialog never scrolls sideways,
and no face name overflows, at 320, 375, 390 and 430 px, light and dark. Reads the live catalog (needs the network)
in headless Chrome, muted, with the media element's play stubbed so nothing is ever heard.

The period radios (Decision 093, RADIOS-DESIGN §4.2 and §9.2), with --radios (or --only-radios): each radio in
design-radios.json `set`, opened by the ?radio=<id> door, at 320, 375, 390, 430 and 1440 px, light and dark, playing
and paused (the media element is a stub that reports playing or paused; nothing loads or sounds). Fails on:
  - Play's bottom below the first screen, or Now Playing scrolling sideways;
  - a radio drawn under 240 px tall (the picture must return instead) or wider than 480 px;
  - a radio not drawn whole: its solid art (shadows aside) meets an edge of its window, or the window runs under the
    title (RADIOS-DESIGN §1.1);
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

Negative controls: set `.np-verbs` to `flex-wrap: wrap` and `.np-verbs .btn` to `flex: 1 0 70%` in css/styles.css;
the two verbs drop a line apart and this fails. For the radios: change 0.44 to 0.6 in js/app.js radioFit (the
window bound above 44dvh); Play leaves the first screen at 1440 px and this fails (seen 2026-11-28: 4 problems for the tombstone). Or add a `text` element to a
radio's drawing; "text in the drawing" fails. Or restore the R3 console (git show 5c218564:design-radios.json); its
art meets the bottom of its window and "not drawn whole" fails at every width (seen 2026-11-28: 20 problems). Reduce Motion: the global `@media (prefers-reduced-motion: reduce)` rule in css/styles.css already
zeroes every transition and animation, so defeat both layers: delete its `transition`/`animation` lines, change the
`.radio-set` rule's `no-preference` to `all`, and set `fade` in js/radio.js update() to `sp.lamp.fadeMs`; it fails with
"radio-set has animation rx-in" and "a 0.3s transition on opacity" (seen 2026-11-29, console).
"""
import base64, json, os, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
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

RADIO_JS = r"""((w) => {
  const bad = [];
  const set = document.getElementById('np-radio-set');
  const view = set.querySelector('.radio-set');
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const dlg = document.getElementById('now-playing');
  if (!view || set.hidden) return JSON.stringify({ bad: [], shown: false, h: 0 });
  const r = view.getBoundingClientRect();
  if (r.height < 239.5) bad.push(`the radio is ${Math.round(r.height)} px tall, under 240`);
  if (r.width > 480.5) bad.push(`the radio is ${Math.round(r.width)} px wide, over 480`);
  if (r.left < -0.5 || r.right > vw + 0.5) bad.push('the radio leaves the screen sideways');
  const whole = (__WHOLE__)(view.querySelector('svg.radio-art'));
  if (whole) bad.push(whole);
  const title = document.getElementById('np-title').getBoundingClientRect();
  if (title.height && r.bottom > title.top + 0.5) bad.push(`the radio's window (bottom ${Math.round(r.bottom)}) runs under the title (top ${Math.round(title.top)})`);
  const play = document.querySelector('#now-playing [data-act="toggle"]').getBoundingClientRect();
  if (play.bottom > Math.min(vh, dlg.getBoundingClientRect().bottom) + 0.5) bad.push(`Play's bottom ${Math.round(play.bottom)} is below the first screen (${vh})`);
  if (dlg.scrollWidth > dlg.clientWidth + 1) bad.push('Now Playing scrolls sideways: ' + dlg.scrollWidth + ' > ' + dlg.clientWidth);
  if (document.documentElement.scrollWidth > vw + 1) bad.push('the page scrolls sideways');
  for (const id of ['np-seek', 'np-speed', 'np-sleep', 'np-radio']) if (!document.getElementById(id) || !document.getElementById(id).getBoundingClientRect().height) bad.push(`${id} is missing under the radio`);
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

FRAME = """<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#777}</style>
<iframe id="fit" src="%s" width="%d" height="%d" style="border:0;display:block"></iframe>"""


def serve():
    work = tempfile.mkdtemp(prefix='fit-np-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'catalog', 'docs', 'worker', 'windows'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    html = open(os.path.join(ROOT, 'index.html')).read().replace(
        '<head>', '<head><meta name="ed-data" content="https://eardrama.org/data/">', 1)
    open(os.path.join(work, 'index.html'), 'w').write(html)
    srv_code = ("import sys,http.server,functools\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    port = 8300 + os.getpid() % 300
    srv = subprocess.Popen([sys.executable, '-c', srv_code, str(port), work], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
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


def radios(b, port, work, shots):
    data = json.load(open(os.path.join(ROOT, 'design-radios.json')))
    problems = 0
    printed = set()
    only = os.environ.get('RADIOS')
    for rid in [r for r in data['set'] if not only or r in only.split(',')]:
        for dark in (False, True):
            scheme = 'dark' if dark else 'light'
            b.ws.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': scheme}, {'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
            for w in (320, 375, 390, 430, 1440):
                h = 900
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
                    if shots and w in (375, 1440):
                        os.makedirs(shots, exist_ok=True)
                        path = os.path.join(shots, f'{rid}-{w}-{scheme}-{state}.png')
                        if w < 500:
                            r = b.ws.call('Page.captureScreenshot', {'clip': {'x': 0, 'y': 0, 'width': w, 'height': h, 'scale': 1}}, timeout=30)
                            open(path, 'wb').write(base64.b64decode(r['data']))
                        else:
                            b.screenshot(path)
                if rid == data['set'][0] and w == 1440 and not dark:
                    # The power knob is a real control: a press of Space on it pauses the (stub) player, and again plays.
                    got = b.js("(() => { const n = document.querySelector('.rx-ctl[data-id=power]'); n.focus(); const a0 = Player.audio.paused; "
                               "n.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); const a = Player.audio.paused; "
                               "n.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); return [a0, a, Player.audio.paused]; })()")
                    ok = got[1] != got[0] and got[2] == got[0]
                    problems += 0 if ok else 1
                    print(('ok   ' if ok else 'FAIL ') + f'power knob, Space twice: paused {got[0]}, then {got[1]}, then {got[2]}')
    return problems


def main():
    args = sys.argv[1:]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    work, port, srv = serve()
    b = Browser(port=9500 + os.getpid() % 100, profile=os.path.join(work, 'prof'), headless=True)
    b.ws.call('Page.addScriptToEvaluateOnNewDocument', {'source': STUB})
    problems = 0
    try:
        if '--only-radios' not in args:
            problems += classic(b, port)
        if '--radios' in args or '--only-radios' in args:
            problems += radios(b, port, work, shots)
    finally:
        b.close()
        srv.terminate()
    print(f'{"FAIL" if problems else "PASS"}: {problems} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
