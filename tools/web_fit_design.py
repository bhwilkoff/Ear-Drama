#!/usr/bin/env python3
"""Gate for the controls a person presses on every page (WEB-DESIGN §2, §4.1, §4.6, §4.9, §5), in headless Chrome at
375 and 1440 px, light and dark, over the frozen fixture catalog.

Fails on: a button on a colored card whose words are under 4.5:1 against what is behind them while hovered or after a
tap; a control that looks the same held down as hovered; the Ear dramas scope moving or emptying the search field, or
ending with no way on; a broken address with no heading or no one link; Tonight's row not leading to the schedule before
the evening; a station's gap read as Not in the catalog; an episode lighting a tab it was not opened from.

    python3 tools/web_fit_design.py [--widths 375,1440] [--shots DIR]
"""
import base64, json, os, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fixture, web_run  # noqa: E402
import web_fit_ports  # noqa: E402
import web_fit_studio as WS  # noqa: E402

# Contrast of a control's words against every background under it, composited by a canvas, which reads any CSS color.
CONTRAST = r"""((el) => {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d', { willReadFrequently: true });
  const put = (color) => { x.fillStyle = color; x.fillRect(0, 0, 1, 1); };
  const read = () => [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
  const chain = []; for (let n = el; n; n = n.parentElement) chain.unshift(n);
  put('#fff');
  for (const n of chain) {
    const s = getComputedStyle(n);
    put(s.backgroundColor);
    const m = s.backgroundImage.match(/^linear-gradient\((.+?\)), /);
    if (m) put(m[1]);
  }
  const bg = read(); put(getComputedStyle(el).color); const fg = read();
  const L = (p) => p.map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [a, b] = [L(fg), L(bg)].sort((p, q) => q - p);
  return (a + 0.05) / (b + 0.05);
})"""

FINISHED = ("API.plays.available = () => true; API.plays.finished = async () => ({ productions: [], next_cursor: null }); true")


def main():
    arg = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
    widths = [int(w) for w in arg('--widths', '375,1440').split(',')]
    shots = arg('--shots')
    if shots:
        os.makedirs(shots, exist_ok=True)
    work = scratch.temp_dir(prefix='fit-design-')
    for f in sorted(os.listdir(ROOT)):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'catalog', 'docs', 'worker', 'windows', 'data'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    html = open(os.path.join(ROOT, 'index.html')).read()
    html = html.replace('<meta name="ed-data" content="data/">', f'<meta name="ed-data" content="{web_fixture.base()}">', 1)
    open(os.path.join(work, 'index.html'), 'w').write(html)
    WHOLE = json.dumps(json.load(open(WS.BUNDLE))['scripts'][0])
    srv_code = ("import sys,http.server,functools\n"
                "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work)
    base = f'http://127.0.0.1:{port}/index.html'
    day = web_fixture.today()
    noon, evening = f'{day}T12:00:00-05:00', f'{day}T20:00:00-05:00'
    problems = []

    def run(w, dark):
        tag = f'{w} {"dark" if dark else "light"}'
        found = []
        bad = found.append
        profile = scratch.temp_dir(prefix='fit-design-chrome-')
        proc = None
        try:
            proc, ws = WS.launch(profile)
            cdp = web_run.CDP(ws)
            cdp.call('Page.enable')
            cdp.call('Page.addScriptToEvaluateOnNewDocument', {'source': WS.STUB})
            cdp.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': 812 if w < 600 else 900, 'deviceScaleFactor': 1, 'mobile': w < 600})
            cdp.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'},
                                                                  {'name': 'prefers-reduced-motion', 'value': 'reduce'}]})

            def ev(js, wait=False):
                return cdp.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': wait, 'userGesture': True},
                                timeout=30).get('result', {}).get('value')

            def until(js, what, s=20):
                t0 = time.time()
                while time.time() - t0 < s:
                    if ev(js):
                        return True
                    time.sleep(0.1)
                bad(f'never appeared: {what}')
                return False

            def go(query, ready, what):
                cdp.call('Page.navigate', {'url': f'{base}?mute=1&{query}'})
                time.sleep(0.3)
                return until(f"document.readyState === 'complete' && !!({ready})", what)

            def shot(name):
                if not shots:
                    return
                time.sleep(0.3)
                png = cdp.call('Page.captureScreenshot', {'format': 'png'})['data']
                open(os.path.join(shots, f'{name}-{w}-{"dark" if dark else "light"}.png'), 'wb').write(base64.b64decode(png))

            def middle(sel):
                ev(f"{sel}.scrollIntoView({{ block: 'center' }})")
                return json.loads(ev(f"JSON.stringify((() => {{ const r = {sel}.getBoundingClientRect(); return {{ x: r.x + r.width / 2, y: r.y + r.height / 2 }}; }})())"))

            def mouse(kind, p, **kw):
                cdp.call('Input.dispatchMouseEvent', {'type': kind, 'x': p['x'], 'y': p['y'], **kw})

            def looks(sel):
                return ev(f"(() => {{ const s = getComputedStyle({sel}); return [s.backgroundColor, s.backgroundImage, s.opacity, s.filter].join(); }})()")

            def readable(sel, label, state):
                ratio = ev(f'{CONTRAST}({sel})')
                if not ratio or ratio < 4.5:
                    bad(f'{label} {state}: {ratio and round(ratio, 2)}:1')

            # Buttons on the two colored cards, hovered and then tapped.
            for query, ready, sel, label in (
                    (f'view=home&now={evening}', "document.querySelector('.home-live-actions .btn-ghost')", "document.querySelector('.home-live-actions .btn-ghost')", 'All stations'),
                    ('view=record', "document.querySelector('.pl-scene:not(.pl-scene-wide) .pl-scene-hear:not([hidden])')",
                     "document.querySelector('.pl-scene:not(.pl-scene-wide) .pl-scene-hear')", 'Hear it'),
                    ('view=record', "document.querySelectorAll('.pl-scene:not(.pl-scene-wide) .pl-scene-actions .btn-ghost').length > 1",
                     "[...document.querySelectorAll('.pl-scene:not(.pl-scene-wide) .pl-scene-actions .btn-ghost')].pop()", 'Read')):
                if label == 'Hear it':
                    # Today's scene offers Hear it only with the whole script, which the fixture does not carry: a bundled one stands in.
                    if not go(query, "typeof API !== 'undefined'", label):
                        continue
                    ev(f"(() => {{ const s = {WHOLE}; API.playScript = async (id) => ({{ ...s, id }}); dispatchEvent(new PopStateEvent('popstate')); return true; }})()")
                    if not until(f"!!({ready})", label):
                        continue
                elif not go(query, ready, label):
                    continue
                p = middle(sel)
                mouse('mouseMoved', p)
                time.sleep(0.1)
                readable(sel, label, 'hovered')
                if label == 'Hear it':
                    shot('card-hover')
                    cdp.call('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
                    p = middle(sel)
                    cdp.call('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [p]})
                    cdp.call('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                    time.sleep(0.4)
                    readable(sel, ev(f'{sel}.textContent'), 'after a tap')
                    shot('card-tap')
                    cdp.call('Emulation.setTouchEmulationEnabled', {'enabled': False})

            # Held down looks different from hovered.
            if go('view=record', "document.querySelector('.pl-scene-actions .btn-primary') && document.querySelector('[data-nav]')", 'pressed'):
                for sel in ("document.querySelector('.pl-scene-actions .btn-primary')", "document.querySelector('.pl-scene-actions .btn-ghost')",
                            "[...document.querySelectorAll('.nav-item')].find(n => n.getClientRects().length)"):
                    if not ev(sel):
                        continue
                    p = middle(sel)
                    mouse('mouseMoved', p)
                    time.sleep(0.1)
                    before = looks(sel)
                    mouse('mousePressed', p, button='left', clickCount=1)
                    time.sleep(0.1)
                    if looks(sel) == before:
                        bad(f'held down looks like hovered: {ev(sel + ".className")}')
                    mouse('mouseMoved', {'x': 1, 'y': 1}, button='left')
                    mouse('mouseReleased', {'x': 1, 'y': 1}, button='left', clickCount=1)

            # The Ear dramas scope keeps the field.
            field = "JSON.stringify([Math.round(document.getElementById('search-q').getBoundingClientRect().top), document.getElementById('search-q').value])"
            if go('view=search&q=sherlock&scope=voices', "document.querySelector('#browse-scope button')", 'search'):
                time.sleep(0.5)
                ev(FINISHED)
                was = ev(field)
                ev("[...document.querySelectorAll('#browse-scope button')].pop().click()")
                time.sleep(1.5)
                if until("!!document.querySelector('#browse-body .state')", "the empty ear dramas"):
                    if ev(field) != was:
                        bad(f'the search field moved or emptied: {was} then {ev(field)}')
                    if not ev("!!document.querySelector('#browse-body .state a')"):
                        bad('no ear dramas: no way on')
                    shot('search-dramas')

            # Broken addresses: a heading and one link.
            for name, query, view in (('drama', 'production=nope', 'plays'), ('invite', 'view=invite', 'invite'), ('episode', 'item=nope%7C1', 'episode')):
                if not go(query, f"document.querySelector('#view-{view}:not([hidden]) .state')", f'broken {name}'):
                    continue
                got = json.loads(ev(f"(() => {{ const v = document.getElementById('view-{view}'); return JSON.stringify([v.querySelectorAll('h1').length,"
                                    " [...v.querySelectorAll('a[href]')].filter(a => a.getClientRects().length).length]); })()"))
                if got != [1, 1]:
                    bad(f'broken {name}: {got[0]} headings and {got[1]} links, want one of each')
                shot(f'broken-{name}')

            # Stations before the evening.
            if go(f'view=stations&now={noon}', "document.querySelector('#radio-body .station') && document.getElementById('tonight-h')", 'stations'):
                time.sleep(0.5)
                shot('stations')
                if not ev("!!document.querySelector('#radio-body .station button[aria-label$=\" schedule\"]')"):
                    bad("Tonight's row is not a control before the evening")
                else:
                    ev("document.querySelector('#radio-body .station .g-link').click()")
                    if ev('document.activeElement && document.activeElement.id') != 'tonight-h':
                        bad("pressing Tonight's row does not reach the schedule's heading")
                # A station whose slot on now has no recording says when it is next on.
                ev("""(async () => { const real = API.onNow; API.onNow = (slots, t) => { const on = real(slots, t); return on && { ...on, slot: { ...on.slot, withheld: true } }; };
                      dispatchEvent(new PopStateEvent('popstate')); return true; })()""", True)
                time.sleep(1)
                lines = ev("[...document.querySelectorAll('#radio-body .station')].slice(1).map(s => s.textContent).join('|')") or ''
                if 'Not in the catalog' in lines or not ('Next at ' in lines):
                    bad(f'a gap in a station reads: {lines[:120]}')
                shot('stations-gap')

            href = None
            # The tab an episode was opened from stays lit.
            lit = "(document.querySelector('[data-nav].active') || {}).dataset && document.querySelector('[data-nav].active').dataset.nav"
            if go('view=home', "document.querySelector('#listen-body a[href^=\"?item=\"]')", 'an episode on Home'):
                href = ev("document.querySelector('#listen-body a[href^=\"?item=\"]').getAttribute('href')")
                ev("document.querySelector('#listen-body a[href^=\"?item=\"]').click()")
                time.sleep(0.3)
                if ev(lit) != 'home':
                    bad(f'an episode opened from Home lights {ev(lit)}')
                ev('history.back()')
                time.sleep(0.3)
                if ev(lit) != 'home':
                    bad(f'back on Home lights {ev(lit)}')
            if href and go(href[1:], "document.querySelector('#view-episode:not([hidden]) .booklet > summary')", 'a direct episode link'):
                if ev(lit) != 'search':
                    bad(f'a direct episode link lights {ev(lit)}')
                if ev("[...document.querySelectorAll('#view-episode .booklet > summary')].some(s => getComputedStyle(s, '::after').borderRightStyle !== 'solid')"):
                    bad('a disclosure has no mark')
                shot('episode')
            if go('view=library', "document.querySelector('#export-row button')", 'the export rows'):
                shot('library')
        except Exception as e:  # noqa: BLE001
            bad(f'the run stopped: {e}')
        finally:
            if proc:
                web_run._kill(proc)
        print(('FAIL' if found else 'ok'), tag, '; '.join(found))
        problems.extend(f'{tag}: {f}' for f in found)

    try:
        for w in widths:
            for dark in (False, True):
                run(w, dark)
    finally:
        srv.kill()
    print(f'{"FAIL" if problems else "PASS"}: {len(problems)} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
