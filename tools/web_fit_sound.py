#!/usr/bin/env python3
"""Fit gate and frames for the Sound part's studio and the sound board (WEB-DESIGN 4.16 item 14a; B32 3, 7),
light and dark, at 320, 375, 430 and 1440 px, in headless Chrome over the DevTools protocol.

Nothing is heard. Chrome runs with --mute-audio and every page with ?mute=1; the device voice and the microphone
are web_fit_studio's stubs (a voice that speaks nothing, an oscillator nobody hears). The pack is the fixture
(tools/fixtures/sounds/, made by tools/make_sound_fixture.mjs), named with ?sounds= on this machine only; its three
planted rows (CC-BY, no evidence, a refused host) must never be listed.

For each width and theme: cast a real play (Record this); the cast sheet must list Sound with its cue count and
Stage directions; Take part on Sound must land in the reader's Sound studio with a ring on every cue row and the
first slot outlined; the board (a sheet below the spread width, the panel from it) opens on a search seeded from
the cue's words or empty, the pack's categories then Mine; Download a category, Add a sound (In cue, the
placement control, Start, Level and fades), Hear it in place (pressed, then stopped); the page then lists the
sound under its cue; the next slot takes a loop as a Bed with an Until picked on the page (the bed's rule drawn)
and an Establish of 3 s;
no match ("No sound called ..." with Record it); Mine empty; the quoted passage for "horse" (bible B7); Record a sound (an own sound, then Add); a performed
cue (the round control: the headphones gate, room tone, a take on the slot); Done with this part; then Stage
directions' studio, a take state at each direction's end. Then the pack absent (no library at all) and the pack
unreachable (one line).

Fails on: a sideways scroll; a bottom bar taller than 72 px (84 beside the panel) or a dock row that wraps; the board scrolling sideways;
the panel not beside the script at 1440 px, or beside it below 860 px; a missing Sound row, ring, outline,
category, state line or control; a planted row listed; page errors.

    python3 tools/web_fit_sound.py              # exit 1 on any problem
    python3 tools/web_fit_sound.py --shots DIR  # also write a PNG per frame
    python3 tools/web_fit_sound.py --widths 375,1440

An honest microphone (2026-12-18, audit W12 W13 W30; PLAYS-DESIGN 4.7): Record a sound with the
microphone refused, busy and absent (each named, the control reading Try again); a recording with nothing in it
kept as nothing ("The microphone heard nothing."); elapsed time, a moving level and the unload prompt while it
records; the same at the performed cue's gate, room tone and take. Negative control (2026-12-18): the branch's
parent (81951552) fails with "own sound, NotReadableError: the refusal says 'No microphone found.'".

The play is picked from the bundled castable scripts, never named: the first with eight or more cue rows and a
stage direction.
"""
import base64, json, os, re, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_run  # noqa: E402
import web_fit_ports  # noqa: E402
from web_fit_studio import STUB, launch  # noqa: E402

WIDTHS = (320, 375, 430, 1440)
BUNDLE = os.path.join(ROOT, 'catalog', 'plays', 'castable-scripts.json')
FIXTURE = 'tools/fixtures/sounds/sounds.json'
CUE = re.compile(r'^[\s(\[_]*(?:(?:sounds?|noises?) of\b|music\b)', re.I)


def cue_rows(s):
    n = 0
    for line in s['lines']:
        if line['kind'] in ('sound', 'music'):
            n += 1
        elif line['kind'] == 'speech':
            for p in line.get('parts', []):
                k = list(p)[0]
                if k == 'sound' or (k == 'direction' and CUE.match(p[k] or '')):
                    n += 1
    return n


def pick_script():
    for s in json.load(open(BUNDLE))['scripts']:
        if cue_rows(s) >= 8 and any(line['kind'] == 'direction' for line in s['lines']):
            return s
    raise SystemExit('no script with eight cue rows and a direction in the bundle')


def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    widths = [int(x) for x in sys.argv[sys.argv.index('--widths') + 1].split(',')] if '--widths' in sys.argv else WIDTHS
    script = pick_script()
    n_cues = cue_rows(script)
    n_dirs = sum(1 for line in script['lines'] if line['kind'] == 'direction')
    work = scratch.temp_dir(prefix='fit-sound-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'docs', 'worker', 'windows', 'data'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    os.makedirs(os.path.join(work, 'data', 'plays'))
    os.symlink(BUNDLE, os.path.join(work, 'data', 'plays', 'castable-scripts.json'))
    os.symlink(os.path.join(os.path.dirname(BUNDLE), 'craft-words.json'), os.path.join(work, 'data', 'plays', 'craft-words.json'))
    open(os.path.join(work, 'index.html'), 'w').write(open(os.path.join(ROOT, 'index.html')).read())
    srv_code = ("import sys,http.server,functools\n"
                "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work, nice=True)
    print(f'script {script["id"]} ({len(script["lines"])} lines), {n_cues} cue rows, {n_dirs} directions')
    problems = []

    def run(w, dark):
        tag = f'{w} {"dark" if dark else "light"}'
        h = 900 if w > 600 else 780
        profile = scratch.temp_dir(prefix='fit-sound-chrome-')
        proc = None
        try:
            proc, ws = launch(profile)
            cdp = web_run.CDP(ws)
            cdp.call('Page.enable')
            cdp.call('Page.addScriptToEvaluateOnNewDocument', {'source': STUB})
            cdp.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': w < 600})
            cdp.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            ev = lambda js, aw=False: cdp.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': aw, 'userGesture': True}, timeout=30).get('result', {}).get('value')
            settle = lambda: ev("document.fonts.ready.then(() => new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 350)))", True)
            key = lambda k: ev(f"document.dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(k)}, bubbles: true, cancelable: true }}))")
            click_text = lambda sel, rx: ev(f"(() => {{ const b = [...document.querySelectorAll({json.dumps(sel)})].find(x => {rx}.test(x.textContent) && !x.disabled); if (b) b.click(); return !!b; }})()")

            def shot(name):
                settle()
                if shots:
                    png = cdp.call('Page.captureScreenshot', {'format': 'png'}, timeout=30)
                    open(os.path.join(shots, f'sound-{name}-{"dark" if dark else "light"}-{w}.png'), 'wb').write(base64.b64decode(png['data']))

            def bad(msg):
                problems.append(f'{tag}: {msg}')

            def wait(js, what, secs=25):
                t0 = time.time()
                while not ev(f"!!({js})"):
                    if time.time() - t0 > secs:
                        bad(f'{what} never appeared (page errors: {ev("JSON.stringify(window.__errors)")}; state: {web_fit_ports.page_state(ev)})'); shot('timeout'); return False
                    time.sleep(0.2)
                return True

            def fit(where):
                s = json.loads(ev("""JSON.stringify((() => { const b = document.querySelector('.rd-bottom').getBoundingClientRect();
                  const rows = [...document.querySelectorAll('.sb-dock .st-status')].map(r => Math.round(r.getBoundingClientRect().height));
                  const d = document.querySelector('dialog.sb-sheet[open]');
                  return { sideways: document.documentElement.scrollWidth > innerWidth, bar: Math.round(b.height), rows,
                           sheet: !!d && d.scrollWidth > d.clientWidth + 1,
                           side: !document.querySelector('.st-side').hidden }; })())"""))
                if s['sideways']: bad(f'{where}: the page scrolls sideways')
                if s['bar'] > (84 if s['side'] else 72): bad(f'{where}: the bottom bar is {s["bar"]} px tall (wraps)')
                if any(r > 60 for r in s['rows']): bad(f'{where}: a dock row wraps {s["rows"]}')
                if s['sheet']: bad(f'{where}: the board scrolls sideways')
                if w >= 900 and not s['side']: bad(f'{where}: the board is not beside the script at {w} px')
                if w < 860 and s['side']: bad(f'{where}: the board is beside the script at {w} px')

            def board():
                if w < 860 and not ev("!!document.querySelector('dialog.sb-sheet[open]')"):
                    ev("document.querySelector('.st-open').click()")
                    return wait("document.querySelector('dialog.sb-sheet[open] .sb-find')", 'the board sheet', 5)
                return True

            def close_board():
                if w < 860:
                    ev("(() => { const d = document.querySelector('dialog.sb-sheet[open]'); if (d) d.close(); })()")

            base = f'http://127.0.0.1:{port}/?play={script["id"]}&mute=1'
            cdp.call('Page.navigate', {'url': f'{base}&sounds={FIXTURE}'}, timeout=30)
            if not wait("[...document.querySelectorAll('button')].some(b => /Record this/.test(b.textContent))", 'Record this'): return
            ev("[...document.querySelectorAll('button')].find(b => /Record this/.test(b.textContent)).click()")
            if not wait("document.querySelector('button[aria-label=\"Take part: Sound\"]')", 'Take part: Sound on the cast sheet'): return
            settle()
            rows = json.loads(ev("JSON.stringify([...document.querySelectorAll('.pl-grid > li')].map(li => li.textContent.replace(/\\s+/g, ' ').trim()))"))
            sound_row = next((r for r in rows if r.startswith('Sound')), '')
            if f'{n_cues} cues' not in sound_row: bad(f'the Sound row does not count its cues: {sound_row!r}')
            if not any(r.startswith('Stage directions') for r in rows): bad('no Stage directions row on the cast sheet')
            if w in (375, 1440):
                ev("document.querySelector('button[aria-label=\"Take part: Sound\"]').scrollIntoView({ block: 'center' })")
                shot('cast')
            ev("document.querySelector('button[aria-label=\"Take part: Sound\"]').click()")
            if not wait("document.querySelector('.sb-dock') && document.querySelector('.sb-ring')", "the Sound part's studio"): return
            settle()
            if 'part=sound' not in ev('location.search'): bad(f'the cast sheet did not land in the Sound studio: {ev("location.search")}')
            rings = ev("document.querySelectorAll('.sb-ring').length")
            if rings != n_cues: bad(f'{rings} slot rings for {n_cues} cue rows')
            if not ev("!!document.querySelector('.sb-cur')"): bad('the current slot is not outlined')
            if not wait("document.querySelector('.sb-chips button')", 'the categories', 10): return
            fit('studio')
            shot('studio')
            # Adding a sound where none is printed is a button, not a gesture (W19): it asks for the line, and Cancel puts it back.
            if not ev("[...document.querySelectorAll('.sb-dock button')].some(b => b.dataset.act === 'add-sound' && b.getAttribute('aria-label') === 'Add a sound' && b.getBoundingClientRect().height >= 43.5)"): bad('the dock has no Add a sound button of 44 px')
            else:
                ev("document.querySelector('.sb-dock [data-act=\"add-sound\"]').click()")
                if not wait("/Tap the line it starts on\\./.test(document.querySelector('.sb-dock').textContent)", 'the Add a sound pick', 5): return
                ev("[...document.querySelectorAll('.sb-dock button')].find(b => b.textContent === 'Cancel').click()")
                if not wait("document.querySelector('.sb-dock [data-act=\"add-sound\"]')", 'the dock after Cancel', 5): return
                close_board()
            if not board(): return
            if not wait("[...document.querySelectorAll('.sb-chips button')].length === 4", 'the pack categories and Mine', 10): return
            chips = json.loads(ev("JSON.stringify([...document.querySelectorAll('.sb-chips button')].map(b => b.textContent))"))
            if chips != ['Weather', 'Doors', 'Music', 'Mine']: bad(f'the categories are {chips}')
            if ev("/Planted/.test(document.querySelector('.sb-results').textContent)"): bad('a planted row the rights gate refuses is listed')
            ev("(() => { const q = document.querySelector('.sb-q'); q.value = ''; q.dispatchEvent(new Event('input')); })()")
            # Download Weather; add its first cue.
            if not click_text('.sb-cat .sb-dl', '/Download/') and False: pass
            ev("(() => { const c = [...document.querySelectorAll('.sb-cat')].find(x => /Weather/.test(x.textContent)); const b = c && c.querySelector('.sb-dl'); if (b) b.click(); })()")
            if not wait("[...document.querySelectorAll('.sb-cat')].some(x => /Weather/.test(x.textContent) && /Downloaded/.test(x.textContent))", 'Weather downloaded', 15): return
            ev("[...document.querySelectorAll('.sb-chips button')].find(b => b.textContent === 'Weather').click()")
            settle()
            if not click_text('.sb-results .sb-add', '/Add/'): bad('no Add on a result'); return
            if not wait("document.querySelector('.sb-cue .sb-place') && document.querySelector('.sb-add.on')", 'the sound in the cue with its placement', 5): return
            if not ev("!!document.querySelector('.sb-more') && [...document.querySelectorAll('.sb-set')].some(x => /Start|Until/.test(x.textContent))"): bad('no Start or Level and fades')
            ev("document.querySelector('.sb-inplace').click()")
            if wait("/Stop/.test(document.querySelector('.sb-inplace').textContent)", 'Hear it in place playing', 5):
                ev("document.querySelector('.sb-inplace').click()")
            settle()
            fit('board')
            ev("(document.querySelector('.st-side') && !document.querySelector('.st-side').hidden ? document.querySelector('.st-side') : document.querySelector('dialog.sb-sheet[open]')).scrollTop = 0")
            shot('board')
            close_board()
            settle()
            if not ev("!!document.querySelector('.sb-cur .sb-snd')"): bad('the page does not list the chosen sound under its cue')
            shot('page')
            # The next slot: a loop as a Bed, its Until picked on the page.
            key('j')
            settle()
            if not board(): return
            ev("[...document.querySelectorAll('.sb-chips button')].find(b => b.textContent === 'Weather').click()")
            ev("(() => { const q = document.querySelector('.sb-q'); q.value = 'rain'; q.dispatchEvent(new Event('input')); })()")
            settle()
            if not click_text('.sb-results .sb-add', '/Add/'): bad('no Add for the loop'); return
            if not wait("document.querySelector('.sb-place')", 'the placement control for the loop', 5): return
            ev("document.querySelector('.sb-place input[value=bed]').click()")
            if not wait("document.querySelector('.sb-place label.on') && /Bed/.test(document.querySelector('.sb-place label.on').textContent) && document.querySelector('.sb-until')", 'the loop as a Bed with its Until', 5): return
            ev("document.querySelector('.sb-until').click()")
            if not wait("/Tap the last line/.test(document.querySelector('.sb-dock').textContent)", 'the Until pick', 5): return
            ev("""(() => { const cur = document.querySelector('.sb-cur'); const line = cur.closest('.rd-line');
                     let n = line.nextElementSibling, k = 0; while (n && (k < 3 || !n.classList.contains('rd-line'))) { if (n.classList.contains('rd-line')) k++; n = n.nextElementSibling; }
                     (n || line).click(); })()""")
            if not wait("document.querySelectorAll('.rd-line.sb-bed').length >= 2", "the bed's rule across lines", 5): return
            settle()
            close_board()
            settle()
            shot('bed')
            # A bed's Establish (PLAYS-DESIGN §4.2): Off, 2, 3, 4 s, and the choice stays.
            if not board(): return
            opts = ev("JSON.stringify([...document.querySelectorAll('select[data-act=establish] option')].map(o => o.textContent))")
            if json.loads(opts) != ['Off', '2 s', '3 s', '4 s']: bad(f'Establish offers {opts}')
            ev("(() => { const s = document.querySelector('select[data-act=establish]'); if (!s) return; s.value = '3000'; s.dispatchEvent(new Event('change')); })()")
            if not wait("document.querySelector('select[data-act=establish]').value === '3000'", 'Establish kept at 3 s', 5): return
            ev("document.querySelector('select[data-act=establish]').scrollIntoView({ block: 'center' })")
            settle()
            if w in (375, 1440): shot('establish')
            close_board()
            settle()
            # No match, and Mine empty.
            if not board(): return
            ev("(() => { const b = [...document.querySelectorAll('.sb-chips button')].find(x => x.getAttribute('aria-pressed') === 'true' && x.textContent !== 'Mine'); if (b) b.click(); })()")
            ev("(() => { const q = document.querySelector('.sb-q'); q.value = 'zeppelin'; q.dispatchEvent(new Event('input')); })()")
            if not wait("/No sound called “zeppelin”\\./.test(document.querySelector('.sb-results').textContent) && /Record it/.test(document.querySelector('.sb-results').textContent)", 'the no-match state', 5): return
            ev("document.querySelector('.sb-results').scrollIntoView({ block: 'center' })")
            if w in (375, 1440): shot('nomatch')
            if ev("document.querySelector('.sb-results .sb-craft')"): bad('a passage shows for a search none answers')
            # Make it yourself (bible B7): "horse" has no sound and one quoted passage, above Record it, with its page.
            ev("(() => { const q = document.querySelector('.sb-q'); q.value = 'horse'; q.dispatchEvent(new Event('input')); })()")
            if not wait("(() => { const f = document.querySelectorAll('.sb-results .sb-craft'); return f.length === 1 && /coconut shells/.test(f[0].textContent) && /John S\\. Carlile, .*, 1939, pp\\. 316/.test(f[0].querySelector('a').textContent) && /archive\\.org/.test(f[0].querySelector('a').href) && !!(f[0].compareDocumentPosition(f[0].parentNode.querySelector('button')) & 4); })()", 'the passage for horse', 5): return
            ev("document.querySelector('.sb-results').scrollIntoView({ block: 'center' })")
            if w in (375, 1440): shot('passage')
            ev("(() => { const q = document.querySelector('.sb-q'); q.value = ''; q.dispatchEvent(new Event('input')); })()")
            # Hide sound names (bible B14): no row says or speaks a title; Show name reveals that one row only; closing the board brings names back.
            titles = [c['title'] for c in json.loads(open(FIXTURE, encoding='utf-8').read())['cues'] if not c['title'].startswith('Planted')]
            said = """JSON.stringify([...document.querySelector('.sb-panel').querySelectorAll('*')].flatMap(n => [n.getAttribute('aria-label'), n.getAttribute('title'), n.children.length ? null : n.textContent]).filter(Boolean))"""
            ev("document.querySelector('.sb-hide').click()")
            if not wait("/Sound 6/.test(document.querySelector('.sb-results').textContent)", 'the numbered rows', 5): return
            heard = json.loads(ev(said))
            leaked = [t for t in titles if any(t in x for x in heard)]
            if leaked: bad(f'with names hidden the board still says {leaked}')
            if 'Play Sound 2' not in heard: bad('a screen reader does not hear the number')
            if ev("!!document.querySelector('.sb-q, .sb-chips button, .sb-craft, .sb-cue')"): bad('the search, chips, passage or In this cue stayed with names hidden')
            fit('names hidden')
            shot('hidden')
            ev("document.querySelector('.sb-results [aria-label=\"Show the name of Sound 2\"]').click()")
            settle()
            heard = json.loads(ev(said))
            named = [t for t in titles if any(t in x for x in heard)]
            if named != [titles[1]]: bad(f'Show name on Sound 2 revealed {named}, want only {titles[1]!r}')
            ev("document.querySelector('.sb-hide').click()")
            if not wait("document.querySelector('.sb-q') && /Thunder, close/.test(document.querySelector('.sb-results').textContent)", 'the names back', 5): return
            ev("[...document.querySelectorAll('.sb-chips button')].find(b => b.textContent === 'Mine').click()")
            if not wait("/No sounds of your own yet\\./.test(document.querySelector('.sb-results').textContent) && document.querySelector('.sb-rec-own') && document.querySelector('.sb-bring')", 'Mine empty', 5): return
            if w in (375, 1440): shot('mine-empty')
            # The microphone refused, busy, or absent: each named, and the record control stays, as Try again (W13, E3).
            for name, want in (('NotAllowedError', 'Ear Drama needs the microphone to record a sound. Allow it for this site in the browser’s settings.'.replace('’', "'")),
                               ('NotReadableError', 'Another app or tab is using the microphone.'), ('NotFoundError', 'No microphone found.')):
                ev(f"window.__micError = '{name}'; document.querySelector('.sb-rec-own').click()")
                wait(f"document.querySelector('.sb-results .refusal') && document.querySelector('.sb-results .refusal').textContent === {json.dumps(want)}", f'the refusal for {name}', 5)
                txt = ev("(document.querySelector('.sb-results .refusal') || {}).textContent")
                if txt != want: bad(f'own sound, {name}: the refusal says {txt!r}')
                if ev("(document.querySelector('.sb-rec-own') || {}).textContent") != 'Try again': bad(f'own sound, {name}: no Try again')
                if name == 'NotReadableError' and w in (375, 1440): shot('own-busy')
            ev("window.__micError = null")
            # The microphone check (PLAYS-DESIGN 4.3 rule 10; W14, E4): a name, a level, one way on and no headphones question.
            ev("window.__checks = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('.mc') || n.querySelector('.mc'))) window.__checks += 1; }).observe(document.body, { childList: true, subtree: true }); true")
            ev("document.querySelector('.sb-rec-own').click()")
            if not wait("document.querySelector('.mc')", 'the microphone check for a sound', 8): return
            if ev("document.querySelectorAll('.mc .mc-meter i').length") != 40: bad('the check has no level meter')
            if ev("/Headphones/.test(document.querySelector('.mc').textContent)"): bad('the sound recorder asks about headphones')
            if ev("[...document.querySelectorAll('.mc .mc-way')].map(b => b.textContent).join('|')") != 'Start recording': bad('the check has no single Start recording')
            if not ev("document.querySelector('.mc .mc-way').disabled"): bad('Start recording is open before the meter has moved')
            time.sleep(3.6)
            if ev("document.querySelector('.mc .refusal').hidden"): bad('a silent input is not named after three seconds')
            elif ev("document.querySelector('.mc .refusal').textContent") != 'No sound from this microphone.': bad('a silent input is named in other words')
            fit('check-silent')
            if w in (375, 1440): shot('check-silent')
            ev("document.querySelector('[data-act=own-cancel]').click()")
            if not wait("!document.querySelector('.mc') && document.querySelector('.sb-rec-own')", 'the check cancelled', 5): return
            ev("document.querySelector('.sb-rec-own').click()")
            if not wait("document.querySelector('.mc')", 'the check again', 8): return
            ev("window.__micGain.gain.value = 0.05")
            if not wait("document.querySelector('.mc') && !document.querySelector('.mc .mc-way').disabled", 'the way on after the meter moved', 10): return
            if not ev("[...document.querySelectorAll('.mc .mc-meter i')].some(b => parseFloat(b.style.height) > 3)"): bad('the check meter does not move')
            fit('check')
            if w in (375, 1440): shot('check')
            ev("window.__micGain.gain.value = 0.0005")
            time.sleep(1.0)
            ev("document.querySelector('.mc .mc-way').click()")
            # A recording the microphone hears nothing in is not a sound (W12, E5); time and a level show while it is open (E25).
            if not wait("document.querySelector('[data-act=own-stop]')", 'recording an own sound', 8): return
            time.sleep(1.2)
            if ev("document.querySelectorAll('.sb-mine-acts .st-meter i').length") != 40: bad('own sound: no level meter while recording')
            if not ev("/^Recording 0:0[1-9]$/.test(document.querySelector('.sb-mine-acts .st-rec').textContent)"): bad('own sound: no elapsed time while recording')
            if not ev("(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()"): bad('own sound: no unload prompt while the microphone is open')
            ev("document.querySelector('[data-act=own-stop]').click()")
            if wait("document.querySelector('.sb-results .refusal')", 'the word for a sound with nothing in it', 8):
                txt = ev("document.querySelector('.sb-results .refusal').textContent")
                if txt != 'The microphone heard nothing.': bad(f'own sound, silent: the refusal says {txt!r}')
                if ev("/My sound 1/.test(document.querySelector('.sb-results').textContent)"): bad('own sound: a silent recording was kept')
                if w in (375, 1440): shot('own-silent')
            # Record a sound of my own, then Add it: the check is not drawn again in this page load.
            ev("document.querySelector('.sb-rec-own').click()")
            if not wait("document.querySelector('[data-act=own-stop]')", 'recording an own sound', 8): return
            if ev('window.__checks') != 2: bad(f'the check was drawn {ev("window.__checks")} times for two cancelled-or-passed starts and one repeat, want 2')
            ev("window.__micGain && (window.__micGain.gain.value = 0.3)")
            time.sleep(1.0)
            if not ev("[...document.querySelectorAll('.sb-mine-acts .st-meter i')].some(b => parseFloat(b.style.height) > 3)"): bad('own sound: the level meter does not move')
            if w in (375, 1440): shot('own-recording')
            ev("document.querySelector('[data-act=own-stop]').click()")
            if not wait("/My sound 1/.test(document.querySelector('.sb-results').textContent)", 'the own sound in Mine', 10): return
            click_text('.sb-results .sb-add', '/Add/')
            if not wait("[...document.querySelectorAll('.sb-in .body-strong')].some(x => x.textContent === 'My sound 1')", 'the own sound in the cue', 5): return
            close_board()
            # A performed cue: the first press opens the microphone with no gate and no second check; a refusal keeps Try again.
            key('j')
            settle()
            if ev("!!document.querySelector('dialog.sb-sheet[open]')"): bad('the board stayed open after Done')
            ev("window.__micError = 'NotReadableError'; document.querySelector('.st-transport [data-act=record]').click()")
            if wait("document.querySelector('.st-gate .refusal')", 'the gate refusal for a busy microphone', 5):
                txt = ev("document.querySelector('.st-gate .refusal').textContent")
                if txt != 'Another app or tab is using the microphone.': bad(f'performed cue, busy microphone: {txt!r}')
                if ev("document.querySelector('.st-go').textContent") != 'Try again': bad('performed cue: no Try again after a refusal')
                if ev("!!document.querySelector('#sb-headphones')"): bad('the old headphones gate is drawn')
                fit('gate')
                if w in (375, 1440): shot('gate')
            ev("window.__micError = null; document.querySelector('.st-go').click()")
            # A refused microphone brings the check back (4.3 rule 4): the third time it is drawn.
            if not wait("document.querySelector('.mc')", 'the check after a refusal', 10): return
            ev("window.__micGain.gain.value = 0.05")
            if not wait("document.querySelector('.mc') && !document.querySelector('.mc .mc-way').disabled", 'the way on after a refusal', 10): return
            ev("window.__micGain.gain.value = 0.0005")
            ev("document.querySelector('.mc .mc-way').click()")
            if not wait("document.querySelector('.st-transport [data-act=record]:not(:disabled)') && !document.querySelector('.mc') && !/Quiet/.test(document.querySelector('.sb-dock').textContent)", 'the dock after the microphone opened', 15): return
            if ev('window.__checks') != 3: bad(f'the check was drawn {ev("window.__checks")} times by the performed cue, want 3')
            names = json.loads(ev("JSON.stringify([...document.querySelectorAll('.st-transport button')].map(b => ({ label: b.getAttribute('aria-label') || '', title: b.title || '' })))"))
            if any(not n['label'] or n['title'] != n['label'] for n in names): bad(f'a transport control has no name or no tooltip: {names}')
            # A performed cue the microphone hears nothing in is not a take.
            ev("document.querySelector('.st-transport [data-act=record]').click()")
            if not wait("document.querySelector('.sb-dock .st-rec')", 'the microphone open for the performed cue', 12): return
            time.sleep(0.6)
            ev("document.querySelector('.st-transport [data-act=stop]').click()")
            if wait("document.querySelector('.sb-dock .refusal')", 'the word for a performed cue with nothing in it', 8):
                txt = ev("document.querySelector('.sb-dock .refusal').textContent")
                if txt != 'The microphone heard nothing.': bad(f'performed cue, silent: {txt!r}')
                if ev("/Your take 1/.test(document.querySelector('.sb-dock').textContent)"): bad('performed cue: a silent take was kept')
                fit('cue-silent')
                if w in (375, 1440): shot('cue-silent')
            ev("document.querySelector('.st-transport [data-act=record]').click()")
            if not wait("document.querySelector('.sb-dock .st-rec')", 'the microphone open for the performed cue', 12): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(1.0)
            fit('performing')
            if w in (375, 1440): shot('performing')
            ev("window.__micGain.gain.value = 0.0005")
            ev("document.querySelector('.st-transport [data-act=stop]').click()")
            if not wait("/Your take 1/.test(document.querySelector('.sb-dock').textContent)", 'the performed cue in its slot', 10): return
            # Done (098: it leaves the board; no state is set by it), then Stage directions: a take state at each direction's end.
            if not board(): return
            click_text('.sb-panel .st-acts .btn', '/^Done$/')
            if not wait("document.querySelector('button[aria-label=\"Take part: Stage directions\"]')", 'the cast sheet after Done', 10): return
            settle()
            row = ev("(() => { const li = [...document.querySelectorAll('.pl-grid > li')].find(x => (x.querySelector('.pl-part-name') || {}).textContent === 'Sound'); return li ? li.textContent.replace(/\\s+/g, ' ') : ''; })()")
            if not re.search(r'of \d+ cues · 1 bed', row or ''):
                bad(f'the Sound row after taking it: {row!r} in {ev("JSON.stringify([...document.querySelectorAll(\'.pl-grid > li\')].map(li => li.textContent.slice(0, 40)))")}')
            if w in (375, 1440): shot('cast-after')
            ev("document.querySelector('button[aria-label=\"Take part: Stage directions\"]').click()")
            if not wait("document.querySelector('.rd-take-end')", "Stage directions' take states", 10): return
            ends = ev("document.querySelectorAll('.rd-take-end').length")
            if ends != n_dirs: bad(f'{ends} direction take states for {n_dirs} directions')
            settle()
            if w in (375, 1440): shot('directions')
            errs = [e for e in json.loads(ev("JSON.stringify(window.__errors)")) if not e.startswith('sync ')]
            if errs: bad(f'page errors: {errs[:3]}')
            # The pack absent: no library at all. Unreachable: one line.
            for variant, sounds, want in (('absent', '&sounds=none', None), ('unreachable', '&sounds=tools/fixtures/sounds/missing.json', 'The sounds are not downloaded yet.')):
                ev("sessionStorage.removeItem('ed.sounds.local')")
                cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}/?read={script["id"]}&mute=1{sounds}'}, timeout=30)
                if not wait("document.querySelector('.rd-line')", f'the reader ({variant})'): return
                prod = ev("(async () => { const s = await PlaysUI.openStore(); await s.load(); const p = s.productions.find(x => x.scriptID === %s); return p && p.id; })()" % json.dumps(script['id']), True)
                cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}/?read={script["id"]}&production={prod}&part=sound&mute=1{sounds}'}, timeout=30)
                if not wait("document.querySelector('.sb-dock')", f'the Sound studio ({variant})'): return
                if not board(): return
                if not wait("document.querySelector('.sb-chips button')", 'the chips', 10): return
                settle()
                chips = json.loads(ev("JSON.stringify([...document.querySelectorAll('.sb-chips button')].map(b => b.textContent))"))
                if chips != ['Mine']: bad(f'pack {variant}: the categories are {chips}, want only Mine')
                text = ev("document.querySelector('.sb-results').textContent")
                if want and want not in text: bad(f'pack {variant}: no line {want!r}')
                if not want and 'not downloaded' in text: bad('pack absent: a line about downloading shows')
                if not ev("!!document.querySelector('.sb-rec-own')"): bad(f'pack {variant}: no Record a sound')
                fit(f'pack {variant}')
                if w in (375, 1440): shot(f'pack-{variant}')
        except Exception as e:  # a blind instrument says so
            problems.append(f'{tag}: harness error {e!r}')
        finally:
            if proc:
                web_run._kill(proc)

    try:
        for dark in (False, True):
            for w in widths:
                n = len(problems)
                run(w, dark)
                print(('FAIL ' if len(problems) > n else 'ok   ') + f'{w} {"dark" if dark else "light"} {problems[n:] or ""}')
    finally:
        srv.terminate()
        srv.wait(5)
    print(f'{"FAIL" if problems else "PASS"}: {len(problems)} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
