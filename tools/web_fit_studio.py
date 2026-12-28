#!/usr/bin/env python3
"""Fit gate and frames for the studio inside the reader (WEB-DESIGN 4.16 item 14, PLAYS-DESIGN 2.9; Decision
076 S3), light and dark, at 320, 375, 430 and 1440 px, in headless Chrome over the DevTools protocol.

Nothing is heard and nothing is recorded from a real microphone. Before the page loads, `speechSynthesis` is a
stub that lists a fixed set of voices and ends each utterance after 0.6 s without speaking, and
`navigator.mediaDevices.getUserMedia` is a stub: a 160 Hz oscillator in its own AudioContext, never connected
to the speakers, whose level the harness sets (`__micGain`), or a refusal (`NotAllowedError`) while
`__denyMic` is set, or the error named in `__micError` (`NotReadableError`, `NotFoundError`); its track is
`__micTrack`, which the harness ends by event. `navigator.wakeLock` is a counting stub (`__wake`). Chrome runs with --mute-audio. The account is signed out throughout: a first take needs
none (Decision 079), and the studio must say one thing (F11).

For each width and theme: cast a real play (Record this), Take part on the largest part (the cast sheet's
door, which must land in the reader's studio), then: the headphones gate; Start recording with the
microphone refused (the refusal frame); Start recording again (room tone, then the dock idle); Line by line,
Space records the current line (the recording frame: the line outlined red, the meter, "Recording"); Space
stops; R records it again; the take list (a sheet below the spread width, the panel beside the script from
it: the wide frame); delete the unchosen take.

Then (2026-11-15, R2-studio-review): the dashed device-voice ring with the voice's name on every other part's
line and its tap opening that part's voice picker; Listen from here in the transport; Run through's Again on a line
gone back to, re-taking that line alone and stopped by the round control.

Fails on: the cast sheet's door not opening the studio; no device-voice ring (or one on my own line, or one
with no voice name); no Listen from here in the transport; no Again in Run through for a line with a take, or a
single Run-through take with no Stop; a sideways scroll; a bottom bar taller than 72 px (84 beside the panel), the
record button's ring or word against that bar's edge beside the panel, or
a dock row that wraps; any account line in the studio, or no Start recording, while signed out; the panel not beside the script at 1440 px or beside it below 860 px; a take-state
badge missing from a line of the part; Start recording narrower than its dock; the microphone check not saying
"Say a few words." while its buttons wait; a first session not in Step; a class seat shown the mode control,
the Cast, Recast all or casting rings, or a kept take that does not say where it is (PLAYS-DESIGN 2.16); the current line not outlined; no refusal when the microphone is
refused; the recording state not drawn; Record again not keeping the first take; a Delete offered on the
chosen take; a delete that leaves the take.

    python3 tools/web_fit_studio.py              # exit 1 on any problem
    python3 tools/web_fit_studio.py --shots DIR  # also write a PNG per frame
    python3 tools/web_fit_studio.py --widths 375,1440

The play is picked from the bundled castable scripts, never named: the first with four or more speaking parts.

An honest microphone (2026-12-18, audit W12 W13 W15 W26 W29 W30 W31; PLAYS-DESIGN 4.7): a busy
microphone and a missing one each named, with Try again in place of Start recording; a level meter during the
room tone; "Your line" in the page's live region; a take with no sound kept as nothing and "The microphone
heard nothing."; every transport control named and titled, 44 px controls; the screen wake lock held for the
session; a hidden page ending the take and keeping it; the unload prompt only while the microphone is open;
a line past twice its length pulsing Stop (375 px only: it waits the line's real length); an input that ends
mid-take keeping the take and returning to the gate with "The microphone stopped.". Negative control
(2026-12-18): js/ and css/ as of the branch's parent (81951552) fail with "NotReadableError: the refusal says
'Recording did not start.'", "no level meter during the room tone", "the wake lock is not held during the
session", "a recording control is under 44 px", "the live region says '', want Your line (W15)" and "a silent
take was kept".

Negative control (2026-11-14): js/studio.js with `who.append(b)` and `badges.set(lid, b)` removed fails with
"a line of the part has no take state: 0 badges for 81 lines". Negative control (2026-11-15): js/studio.js as of
0bc1bc0 (the signed-out "Recording needs an account." gate) fails with "signed out, the studio shows an account
line (F11)".
"""
import base64, json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_run  # noqa: E402
import web_fit_ports  # noqa: E402

WIDTHS = (320, 375, 430, 1000, 1440)
BUNDLE = os.path.join(ROOT, 'catalog', 'plays', 'castable-scripts.json')

STUB = r"""(() => {
  const V = (name, voiceURI, lang, local = true, dflt = false) => ({ name, voiceURI, lang, localService: local, default: dflt });
  const all = [V('Samantha', 'v.samantha', 'en-US', true, true), V('Ava (Premium)', 'v.ava', 'en-US'), V('Daniel', 'v.daniel', 'en-GB'),
               V('Karen', 'v.karen', 'en-AU'), V('Moira', 'v.moira', 'en-IE'), V('Zoe (Enhanced)', 'v.zoe', 'en-US')];
  let list = [];
  const listeners = [];
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));
  const ce = console.error;
  console.error = (...a) => { window.__errors.push(a.map(x => (x && x.stack) || String(x)).join(' ')); ce(...a); };
  window.__spoken = [];
  const synth = {
    getVoices: () => list.slice(),
    speak(u) { window.__spoken.push(u.text); window.__last = u; setTimeout(() => { if (window.__last === u) { window.__last = null; u.onend && u.onend(); } }, 600); },
    cancel() { const u = window.__last; window.__last = null; if (u && u.onend) setTimeout(() => u.onend(), 0); },
    pause() {}, resume() {}, speaking: false, pending: false,
    addEventListener: (t, fn) => { if (t === 'voiceschanged') listeners.push(fn); },
    removeEventListener: (t, fn) => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  setTimeout(() => { list = all; listeners.slice().forEach(fn => fn(new Event('voiceschanged'))); }, 300);
  // The microphone: an oscillator nobody hears, at a level the harness sets; or a refusal.
  window.__denyMic = false;
  window.__micError = null;
  // The screen wake lock: counted, never held.
  window.__wake = { held: 0, asked: 0 };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { async request() {
    window.__wake.asked += 1; window.__wake.held += 1;
    const l = new EventTarget();
    l.release = async () => { window.__wake.held -= 1; l.dispatchEvent(new Event('release')); };
    return l;
  } } });
  const md = new EventTarget();
  md.enumerateDevices = async () => [];
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: Object.assign(md, {
    async getUserMedia() {
      if (window.__denyMic) throw new DOMException('Permission denied', 'NotAllowedError');
      if (window.__micError) throw new DOMException('stub', window.__micError);
      const ctx = new AudioContext();
      const osc = ctx.createOscillator(); osc.frequency.value = 160;
      const g = ctx.createGain(); g.gain.value = 0.0005;
      const dest = ctx.createMediaStreamDestination();
      osc.connect(g); g.connect(dest); osc.start();
      await ctx.resume();
      window.__micGain = g;
      // `__micTrack.dispatchEvent(new Event('ended'))` is an input that died (unplugged, taken by a call).
      window.__micTrack = dest.stream.getAudioTracks()[0];
      const settings = window.__micTrack.getSettings.bind(window.__micTrack);
      window.__micTrack.getSettings = () => ({ ...settings(), deviceId: 'stub-microphone' });
      return dest.stream;
    } }) });
  window.confirm = () => true;
})();"""



def launch(profile):
    proc = subprocess.Popen(
        [web_run.CHROME, *web_run.NO_SANDBOX, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run',
         '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--disable-features=Translate,MediaRouter',
         '--remote-debugging-port=0', f'--user-data-dir={profile}', 'about:blank'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    port_file = Path(profile) / 'DevToolsActivePort'
    t0 = time.time()
    while time.time() - t0 < web_run.LAUNCH_DEADLINE_S:
        try:
            port = int(port_file.read_text().split()[0])
            pages = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{port}/json/list', timeout=3).read())
            page = next((p for p in pages if p.get('type') == 'page'), None)
            if page:
                return proc, page['webSocketDebuggerUrl']
        except (OSError, ValueError, IndexError):
            pass
        time.sleep(0.1)
    web_run._kill(proc)
    raise RuntimeError('Chrome never exposed a debuggable page')


def pick_script():
    for s in json.load(open(BUNDLE))['scripts']:
        if len([r for r in s['roles'] if r['lines'] >= 1]) >= 4:
            return s
    raise SystemExit('no script with four parts in the bundle')


def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    widths = [int(x) for x in sys.argv[sys.argv.index('--widths') + 1].split(',')] if '--widths' in sys.argv else WIDTHS
    script = pick_script()
    work = scratch.temp_dir(prefix='fit-studio-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'docs', 'worker', 'windows', 'data'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    os.makedirs(os.path.join(work, 'data', 'plays'))
    os.symlink(BUNDLE, os.path.join(work, 'data', 'plays', 'castable-scripts.json'))
    open(os.path.join(work, 'index.html'), 'w').write(open(os.path.join(ROOT, 'index.html')).read())
    srv_code = ("import sys,http.server,functools\n"
                "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work)
    largest = max(script['roles'], key=lambda r: r['lines'])
    print(f'script {script["id"]} ({len(script["lines"])} lines), part {largest["name"]!r} ({largest["lines"]} lines)')
    problems = []

    def run(w, dark):
        tag = f'{w} {"dark" if dark else "light"}'
        h = 900 if w > 600 else 760
        profile = scratch.temp_dir(prefix='fit-studio-chrome-')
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

            def shot(name):
                settle()
                if shots:
                    png = cdp.call('Page.captureScreenshot', {'format': 'png'}, timeout=30)
                    open(os.path.join(shots, f'studio-{name}-{"dark" if dark else "light"}-{w}.png'), 'wb').write(base64.b64decode(png['data']))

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
                  const rows = [...document.querySelectorAll('.st-status, .st-mode')].map(r => Math.round(r.getBoundingClientRect().height) - (r.querySelector('.refusal') ? Math.round(r.querySelector('.refusal').getBoundingClientRect().height) : 0));
                  return { sideways: document.documentElement.scrollWidth > innerWidth, bar: Math.round(b.height), rows,
                           room: (() => { const r = document.querySelector('.rd-bottom .st-recwrap'); if (!r) return null;
                             const c = r.getBoundingClientRect(); return c.height ? Math.floor(Math.min(c.top - 5 - b.top - 1, b.bottom - c.bottom)) : null; })(),
                           side: !document.querySelector('.st-side').hidden, sideW: Math.round(document.querySelector('.st-side').getBoundingClientRect().width),
                           inset: (() => { const side = document.querySelector('.st-side'), r = side.getBoundingClientRect(); if (side.hidden) return null;
                             const kids = [...side.querySelectorAll('.st-panel > *')].map(c => c.getBoundingClientRect()).filter(c => c.width > 0);
                             return kids.length ? Math.floor(Math.min(...kids.map(c => Math.min(c.left - r.left, r.right - c.right)))) : null; })(),
                           ground: getComputedStyle(document.querySelector('.st-side')).backgroundColor, page: getComputedStyle(document.querySelector('.rd')).backgroundColor,
                           per: getComputedStyle(document.querySelector('.rd')).getPropertyValue('--rd-per').trim() }; })())"""))
                if s['sideways']: bad(f'{where}: the page scrolls sideways')
                if s['bar'] > (84 if s['side'] else 72): bad(f'{where}: the bottom bar is {s["bar"]} px tall (wraps)')
                # Beside the pane the record button's ring (5 px past the button) and its word stand clear of the bar's edges.
                if s['side'] and s['room'] is not None and s['room'] < 2: bad(f'{where}: the record button stands {s["room"]} px from the bar\'s edge, want 2')
                if any(r > 60 for r in s['rows']): bad(f'{where}: a dock row wraps {s["rows"]}')
                if w >= 900 and not s['side']: bad(f'{where}: the panel is not beside the script at {w} px')
                # The pane is the page's other column (PLAYS-DESIGN §2.9 rule 7a): 360 wide, its words 16 from both edges, one ground.
                if w >= 1000 and s['sideW'] != 360: bad(f'{where}: the panel is {s["sideW"]} px wide, want 360')
                if w >= 1000 and s['inset'] is not None and s['inset'] < 16: bad(f'{where}: a row is {s["inset"]} px from the panel\'s edge, want 16')
                if s['side'] and s['ground'] != s['page']: bad(f'{where}: the panel stands on {s["ground"]}, the page on {s["page"]}')
                if w < 860 and s['side']: bad(f'{where}: the panel is beside the script at {w} px')
                return s

            cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}/?play={script["id"]}&mute=1'}, timeout=30)
            if not wait("[...document.querySelectorAll('button')].some(b => /Record this/.test(b.textContent))", 'Record this'): return
            if ev("API.account.signedIn()"): bad('the harness is meant to run signed out')
            ev("[...document.querySelectorAll('button')].find(b => /Record this/.test(b.textContent)).click()")
            if not wait("document.querySelector('button[aria-label^=\"Take part\"]')", 'Take part'): return
            ev("document.querySelector('button.btn-primary[aria-label^=\"Take part\"], button[aria-label^=\"Take part\"]').click()")
            if not wait("document.querySelector('.st-dock') && document.querySelector('.rd-line')", "the reader's studio from the cast sheet"): return
            settle()
            if 'read=' not in ev('location.search'): bad(f'the cast sheet did not land in the reader: {ev("location.search")}')
            n_badges = ev("document.querySelectorAll('.rd-take').length")
            if n_badges != largest['lines']: bad(f'a line of the part has no take state: {n_badges} badges for {largest["lines"]} lines')
            if not ev("!!document.querySelector('.rd-line.rd-cur')"): bad('no current line is outlined')
            if ev("/needs an account/i.test(document.querySelector('.st-dock').textContent)"): bad('signed out, the studio shows an account line (F11)')
            if not ev("!!document.querySelector('.st-go')"): bad('signed out, the studio has no Start recording (Decision 079)')
            fit('gate')
            # Start recording is the dock's width and one tap high (WK-17; PLAYS-DESIGN 2.16 rule 5).
            slab = json.loads(ev("JSON.stringify((() => { const b = document.querySelector('.st-go').getBoundingClientRect(), g = document.querySelector('.st-gate').getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), g: Math.round(g.width) }; })())"))
            if slab['w'] < slab['g'] - 2 or slab['h'] > 64: bad(f'Start recording is {slab["w"]} by {slab["h"]} px in a {slab["g"]} px dock, want its full width and one tap high')
            # Start recording is a handful of Tab presses from the top of the page, not one per line (WK-03).
            ev("document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); true")
            presses = 0
            for presses in range(1, 21):
                for typ in ('rawKeyDown', 'keyUp'):
                    cdp.call('Input.dispatchKeyEvent', {'type': typ, 'key': 'Tab', 'code': 'Tab', 'windowsVirtualKeyCode': 9})
                if ev("!!document.activeElement && document.activeElement.classList.contains('st-go')"): break
            else:
                presses = 99
            if presses > 12: bad(f'Start recording is {presses if presses < 99 else "more than 20"} Tab presses from the top, want at most 12 (WK-03)')
            ev("document.activeElement && document.activeElement.blur(); true")
            studio_at = ev('location.search')
            if w in (375, 1440): shot('gate')
            # Before the check the press records nothing, and no control claims to (PLAYS-DESIGN 2.16 rule 5).
            if ev("[...document.querySelectorAll('button')].some(b => b.getClientRects().length && /Start recording/.test(b.textContent + ' ' + (b.getAttribute('aria-label') || '')))"):
                bad('a control is named Start recording before the microphone was checked')
            if ev("document.querySelector('.st-go').textContent") != 'Check microphone': bad('the first control does not say Check microphone')
            # The microphone refused.
            if ev("!!document.getElementById('st-headphones') || !!document.querySelector('.mc')"): bad('the check or the old headphones gate is drawn before Start recording is pressed')
            ev("window.__checks = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('.mc') || n.querySelector('.mc'))) window.__checks += 1; }).observe(document.body, { childList: true, subtree: true }); window.__denyMic = true; true")
            ev("document.querySelector('.st-go').click()")
            if wait("document.querySelector('.st-gate .refusal')", 'the refusal for a refused microphone', 8):
                txt = ev("document.querySelector('.st-gate .refusal').textContent")
                if 'needs the microphone' not in txt: bad(f'the refusal says {txt!r}')
                shot('denied')
            # A microphone another app holds, and no microphone: each named, with Try again in place (W13, E3).
            for name, want in (('NotReadableError', 'Another app or tab is using the microphone.'), ('NotFoundError', 'No microphone found.')):
                ev(f"window.__denyMic = false; window.__micError = '{name}'; document.querySelector('.st-go').click()")
                wait(f"document.querySelector('.st-gate .refusal') && document.querySelector('.st-gate .refusal').textContent === {json.dumps(want)}", f'the refusal for {name}', 5)
                txt = ev("(document.querySelector('.st-gate .refusal') || {}).textContent")
                if txt != want: bad(f'{name}: the refusal says {txt!r}')
                go = ev("document.querySelector('.st-go') && document.querySelector('.st-go').textContent")
                if go != 'Try again': bad(f'after a refusal the start control says {go!r}, want Try again')
                if name == 'NotReadableError':
                    fit('busy')
                    if w in (375, 1440): shot('busy')
            if ev("window.__wake.held") != 0: bad('the wake lock is held before a session starts')
            # Started: the microphone check, drawn once (PLAYS-DESIGN 4.3; W14, E4, E31): the input's name, a level that moves, the headphones question.
            ev("window.__denyMic = false; window.__micError = null; document.querySelector('.st-go').click()")
            if not wait("document.querySelector('.mc')", 'the microphone check', 8): return
            if ev("document.querySelectorAll('.mc .mc-meter i').length") != 40: bad('no level meter in the microphone check')
            if not ev("!!document.querySelector('.mc .mc-in')"): bad('the check does not name the input')
            ways = ev("[...document.querySelectorAll('.mc .mc-way')].map(b => b.textContent).join('|')")
            if ways != 'Headphones on|No headphones': bad(f"the check's two ways on read {ways!r}")
            if not ev("[...document.querySelectorAll('.mc .mc-way')].every(b => b.disabled)"): bad('the way on is open before the meter has moved')
            # While the way on waits, one line says why (WK-07; PLAYS-DESIGN 2.16 rule 5).
            said = ev("(() => { const n = document.querySelector('.mc .mc-wait'); return n && !n.hidden ? n.textContent : null; })()")
            if said != 'Say a few words.': bad(f'the check does not say why its buttons wait: {said!r}')
            ev("window.__micGain.gain.value = 0.05")
            time.sleep(0.5)
            if not ev("[...document.querySelectorAll('.mc .mc-meter i')].some(b => parseFloat(b.style.height) > 3)"): bad('the check meter does not move')
            fit('check')
            if w in (375, 1440): shot('check')
            if not wait("[...document.querySelectorAll('.mc .mc-way')].every(b => !b.disabled)", 'the way on after the meter moved', 8): return
            ev("window.__micGain.gain.value = 0.0005")
            ev("document.querySelector('.mc .mc-way').click()")
            if not wait("document.querySelector('.st-mode')", 'the dock after the check', 15): return
            settle()
            if ev('window.__checks') != 1: bad(f'the check was drawn {ev("window.__checks")} times for one start')
            # A first studio session starts in Step, the mode with a review (I024, WK-21; PLAYS-DESIGN 2.16 rule 5).
            mode = ev("(document.querySelector('.st-mode input:checked') || {}).value")
            if mode != 'step': bad(f'a first session starts in {mode!r}, want step')
            fit('idle')
            if not ev("(() => { const n = document.querySelector('.rd-line.rd-cur'); const cr = document.querySelector('.rd-clip').getBoundingClientRect(); return n && [...n.getClientRects()].some(r => r.right > cr.left && r.left < cr.right); })()"):
                bad('the current line is not on the page')
            shot('idle')
            # Another part's line carries the dashed ring and its voice; a tap opens that part's voice picker (§2.9 rule 3a).
            rings = json.loads(ev("JSON.stringify((() => { const r = [...document.querySelectorAll('.rd-vc')]; return { n: r.length, inMine: r.filter(b => b.closest('.rd-mine')).length, named: r.filter(b => !b.hidden && b.querySelector('.rd-vc-name') && b.querySelector('.rd-vc-name').textContent.trim()).length }; })())"))
            if not rings['n']: bad("no other part's line shows its device voice")
            if rings['inMine']: bad(f"{rings['inMine']} of my own lines show a device-voice ring")
            if rings['named'] != rings['n']: bad(f"{rings['n'] - rings['named']} device-voice rings carry no voice name")
            ev("(() => { const b = [...document.querySelectorAll('.rd-vc')].find(x => { const r = x.getBoundingClientRect(); return r.width && r.top > 0 && r.bottom < innerHeight; }); if (b) b.click(); })()")
            if wait("document.querySelector('dialog.vc-sheet[open]')", "the voice picker from a device-voice ring", 5):
                if w in (375, 1440): shot('voice')
                ev("document.querySelector('dialog.vc-sheet[open]').close()")
            # Listen from here sits in the transport, one tap from the page.
            if not ev("!!document.querySelector('.st-transport [data-act=listen]:not(:disabled)')"): bad('no Listen from here in the transport')
            else:
                ev("document.querySelector('.st-transport [data-act=listen]').click()")
                if wait("document.querySelector('.st-transport [data-act=listen][aria-pressed=true]')", 'Listen from here playing', 5):
                    fit('listening')
                    if w in (375, 1440): shot('listening')
                    ev("document.querySelector('.st-transport [data-act=listen]').click()")
                    wait("document.querySelector('.st-transport [data-act=listen][aria-pressed=false]')", 'Listen from here stopped', 5)
            # Without headphones: the check again from the Microphone row, no cue played aloud, the cue shown (4.3 rule 6).
            if w < 860: ev("document.querySelector('.st-open').click()"); time.sleep(0.3)
            ev("document.querySelector('[data-act=microphone]').click()")
            if wait("document.querySelector('.mc')", 'the check again from the Microphone row', 8):
                ev("window.__micGain.gain.value = 0.05")
                if wait("[...document.querySelectorAll('.mc .mc-way')].every(b => !b.disabled)", 'the way on again', 8):
                    ev("window.__micGain.gain.value = 0.0005")
                    ev("[...document.querySelectorAll('.mc .mc-way')].find(b => b.textContent === 'No headphones').click()")
                    if wait("document.querySelector('.st-mode')", 'the dock after No headphones', 8):
                        settle()
                        if not ev("/Cues are shown, not played/.test(document.querySelector('.st-dock').textContent)"): bad('after No headphones the dock does not say the cues are shown')
                        fit('nocue')
                        if w in (375, 1440): shot('nocue')
                        spoken = ev('window.__spoken.length')
                        ev("[...document.querySelectorAll('.st-mode input')].find(i => i.value === 'lines').click()")
                        settle()
                        key(' ')
                        if wait("document.querySelector('.st-rec')", 'the microphone open without a cue', 8):
                            if not ev("!!document.querySelector('.st-shown .st-shown-t') || !document.querySelector('.rd-line.rd-armed')"): bad('without headphones the cue is not shown on the page')
                            if ev('window.__spoken.length') != spoken: bad('without headphones a cue was spoken aloud')
                            shot('nocue-recording')
                            key(' ')
                            wait("!document.querySelector('.st-rec')", 'the no-headphones take closed', 8)
                else: bad('the way on never opened on the second check')
            else: bad('the Microphone row did not bring the check back')
            if ev('window.__checks') != 2: bad(f'the check was drawn {ev("window.__checks")} times, want 2 (the start and the Microphone row)')
            if ev("!!document.querySelector('.mc')"): bad('the check is still on screen')
            if w < 860: ev("document.querySelector('.st-open').click()"); time.sleep(0.3)
            ev("document.querySelector('[data-act=microphone]').click()")
            if wait("document.querySelector('.mc')", 'the check for headphones on', 8):
                ev("window.__micGain.gain.value = 0.05")
                if wait("[...document.querySelectorAll('.mc .mc-way')].every(b => !b.disabled)", 'the way on again', 8):
                    ev("window.__micGain.gain.value = 0.0005")
                    ev("[...document.querySelectorAll('.mc .mc-way')].find(b => b.textContent === 'Headphones on').click()")
                    wait("document.querySelector('.st-mode')", 'the dock after Headphones on', 8)
            settle()
            # Line by line: Space records the current line.
            ev("[...document.querySelectorAll('.st-mode input')].find(i => i.value === 'lines').click()")
            settle()
            cur = ev("document.querySelector('.rd-line.rd-cur').id")
            if ev("window.__wake.held") != 1: bad(f'the wake lock is not held during the session: {ev("JSON.stringify(window.__wake)")}')
            # Every transport control says what it does, to a screen reader and on hover; nothing under 44 px (W30, W31).
            names = json.loads(ev("JSON.stringify([...document.querySelectorAll('.st-transport button, .st-open')].map(b => ({ act: b.dataset.act || '', label: b.getAttribute('aria-label') || '', title: b.title || '' })))"))
            if any(not n['label'] or n['title'] != n['label'] for n in names): bad(f'a transport control has no name or no tooltip: {names}')
            if not any(n['label'] == 'Record' for n in names): bad(f'Line by line: the round control is not named Record: {names}')
            small = json.loads(ev("JSON.stringify([...document.querySelectorAll('.st-dock button, .st-dock label, .st-transport button')].map(b => { const r = b.getBoundingClientRect(); return { c: b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.w && (r.h < 44 || r.w < 44)))"))
            if small: bad(f'a recording control is under 44 px: {small}')
            hit = ev("(() => { const b = [...document.querySelectorAll('.rd-take')].find(x => { const r = x.getBoundingClientRect(); return r.width && r.top > 60 && r.bottom < innerHeight - 200; }); if (!b) return 'none'; const r = b.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 - 18); return at && at.closest('.rd-take') === b ? 'ok' : 'miss'; })()")
            if hit == 'miss': bad("a take badge's hit area is under 44 px tall")
            # A take in which the microphone hears nothing is not a take (W12, E5).
            key(' ')
            if not wait("document.querySelector('.st-rec')", 'the microphone open after the cue', 10): return
            said = ev("document.getElementById('announcer').textContent")
            if said != 'Your line': bad(f'the live region says {said!r}, want Your line (W15)')
            time.sleep(1.3)
            if not ev("/^Recording 0:0[1-9]$/.test(document.querySelector('.st-rec').textContent)"): bad(f"no elapsed time while recording: {ev('document.querySelector(\".st-rec\").textContent')!r}")
            key(' ')
            if wait("document.querySelector('.st-status .refusal')", 'the word for a take with no sound', 8):
                txt = ev("document.querySelector('.st-status .refusal').textContent")
                if txt != 'The microphone heard nothing.': bad(f'a silent take says {txt!r}')
                fit('silent')
                shot('silent')
            if ev(f"document.querySelector('#{cur} .rd-take').dataset.state") != 'none': bad('a silent take was kept')
            key(' ')
            if not wait("document.querySelector('.st-rec')", 'the microphone open after the cue', 10): return
            if ev("!!document.querySelector('.st-status .refusal')"): bad('the silent-take line is still shown on the next take')
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(1.2)
            fit('recording')
            if not ev("!!document.querySelector('.rd-line.rd-rec')"): bad('the line being recorded is not outlined red')
            if not ev("document.querySelectorAll('.st-meter i').length === 40"): bad('no level meter while recording')
            shot('recording')
            ev("window.__micGain.gain.value = 0.0005")
            key(' ')
            if not wait(f"document.querySelector('#{cur} .rd-take[data-state=chosen]')", 'the take state after the take', 10): return
            # Record again keeps the first take.
            time.sleep(0.4)
            key('r')
            if not wait("document.querySelector('.st-rec')", 'the microphone open for Record again', 10): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(0.8)
            ev("window.__micGain.gain.value = 0.0005")
            key(' ')
            if not wait(f"document.querySelector('#{cur} .rd-take-n') && document.querySelector('#{cur} .rd-take-n').textContent === '2'", 'two takes after Record again', 10): return
            settle()
            # The take list: the sheet below the spread width, the panel beside the script from it.
            if w < 860:
                ev("document.querySelector('.st-takes-btn').click()")
                if not wait("document.querySelector('dialog.st-sheet[open] .st-take')", 'the take list sheet', 5): return
            rows = json.loads(ev("JSON.stringify([...document.querySelectorAll('.st-takes .st-take')].map(r => ({ on: r.classList.contains('on'), checked: r.querySelector('input').checked, del: !!r.querySelector('.st-del') })))"))
            if len(rows) != 2: bad(f'the take list has {len(rows)} takes, want 2')
            elif not (rows[1]['on'] and rows[1]['checked'] and not rows[0]['on']): bad(f'the newest take is not the chosen one: {rows}')
            if any(r['on'] and r['del'] for r in rows): bad('a Delete is offered on the chosen take')
            if dark is False or w in (375, 1440): shot('takes' if w < 860 else 'wide')
            # A part another member holds names them, not a voice (the chip's row is replaced).
            if dark is False or w in (375, 1440):
                got = ev("(() => { const box = document.querySelector('.st-sec .vc-cast'); const ids = [...box.querySelectorAll('.vc-cast-row')].slice(1, 3).map(r => r.dataset.part); box.setNames({ [ids[0]]: 'Ada Lovelace', [ids[1]]: 'Grace H.' }); return JSON.stringify([...box.querySelectorAll('.vc-cast-who')].map(n => n.textContent)); })()")
                if json.loads(got) != ['Ada Lovelace', 'Grace H.']: bad(f'the cast does not show the performers: {got}')
                if ev("document.querySelectorAll('.st-sec .vc-cast-row .vc-chip').length") != ev("document.querySelectorAll('.st-sec .vc-cast-row').length") - 2: bad('a held part still shows a voice chip')
                shot('cast-names')
                ev("document.querySelector('.st-sec .vc-cast').setNames({})")
            if ev("(() => { const d = document.querySelector('dialog.st-sheet[open]'); return !!d && d.scrollWidth > d.clientWidth + 1; })()"): bad('the take list sheet scrolls sideways')
            ev("document.querySelector('.st-takes .st-del').click()")
            if not wait(f"document.querySelectorAll('.st-takes .st-take').length === 1 && document.querySelector('#{cur} .rd-take-n').textContent === '1'", 'the deleted take gone', 5): return
            if w < 860:
                ev("document.querySelector('dialog.st-sheet[open]').close()")
            # Step: a take opens its review in the bar; Keep makes my next line current.
            ev("[...document.querySelectorAll('.st-mode input')].find(i => i.value === 'step').click()")
            settle()
            key(' ')
            if not wait("document.querySelector('.st-rec')", 'the microphone open in Step', 10): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(0.8)
            ev("window.__micGain.gain.value = 0.0005")
            key(' ')
            if not wait("document.querySelector('.st-transport [data-act=keep]')", "Step's review", 10): return
            fit('review')
            if ev("(() => { const b = document.querySelector('.rd-bottom'); return [...b.querySelectorAll('button')].some(x => { const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }); })()"):
                bad("a button of Step's review is off the screen")
            if w in (320, 375, 1440): shot('review')
            key('Enter')
            if not wait(f"document.querySelector('.rd-line.rd-cur') && document.querySelector('.rd-line.rd-cur').id !== '{cur}'", "Keep moving to my next line", 5): return
            # Run through: go back to a line with a take; Again re-takes that line alone, and the round control stops it.
            ev("[...document.querySelectorAll('.st-mode input')].find(i => i.value === 'run').click()")
            ev(f"document.getElementById('{cur}').querySelector('.rd-body').click()")
            if not wait(f"document.querySelector('.rd-line.rd-cur') && document.querySelector('.rd-line.rd-cur').id === '{cur}'", 'the tapped line current again', 5): return
            if not wait("document.querySelector('.st-dock [data-act=again-line]')", "Run through's Again for a line with a take", 5): return
            fit('again')
            if w in (375, 1440): shot('again')
            before = int(ev(f"(document.querySelector('#{cur} .rd-take-n') || {{ textContent: '0' }}).textContent") or 0)
            ev("document.querySelector('.st-dock [data-act=again-line]').click()")
            if not wait("document.querySelector('.st-rec')", 'the microphone open for Again in Run through', 10): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(0.8)
            ev("window.__micGain.gain.value = 0.0005")
            if not ev("!!document.querySelector('.st-transport [data-act=stop]')"): bad('a single take in Run through has no Stop')
            ev("document.querySelector('.st-transport [data-act=stop]').click()")
            if not wait(f"document.querySelector('#{cur} .rd-take-n') && document.querySelector('#{cur} .rd-take-n').textContent === '{before + 1}'", 'the line re-taken alone in Run through', 10): return
            wait("document.querySelector('.st-transport [data-act=record]:not(:disabled)')", 'the round control ready in Run through', 5)
            lab = ev("(document.querySelector('.st-transport [data-act=record]') || { title: '' }).title")
            if lab != 'Record from here': bad(f'Run through: the round control is named {lab!r}, want Record from here (W30)')
            # Leaving the page mid-take ends the take and keeps it; the unload prompt is there only while the microphone is open (W26).
            ev("[...document.querySelectorAll('.st-mode input')].find(i => i.value === 'lines').click()")
            settle()
            unload = "(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()"
            if ev(unload): bad('the unload prompt is asked while the microphone is closed')
            before = int(ev(f"(document.querySelector('#{cur} .rd-take-n') || {{ textContent: '0' }}).textContent") or 0)
            key('r')
            if not wait("document.querySelector('.st-rec')", 'the microphone open before leaving the page', 10): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(0.8)
            if not ev(unload): bad('no unload prompt while the microphone is open')
            ev("Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'))")
            if wait(f"document.querySelector('#{cur} .rd-take-n') && document.querySelector('#{cur} .rd-take-n').textContent === '{before + 1}'", 'the take kept when the page was hidden', 10):
                ev("window.__micGain.gain.value = 0.0005; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange'))")
                txt = ev("(document.querySelector('.st-status .refusal') || {}).textContent")
                if txt != 'The take stopped when you left this page.': bad(f'back on the page, the status says {txt!r}')
                if ev("!!document.querySelector('.st-rec')"): bad('the microphone opened again by itself after the page came back')
                fit('left')
                if w in (375, 1440): shot('left')
                time.sleep(0.3)
                if ev("window.__wake.held") != 1: bad(f'the wake lock was not taken again on return: {ev("JSON.stringify(window.__wake)")}')
            # A line that never finds its end: Stop pulses and says so (W29). The line's real length is waited, so one width only.
            if w == 375:
                key('r')
                if not wait("document.querySelector('.st-rec')", 'the microphone open for the long line', 10): return
                ev("window.__micGain.gain.value = 0.3")
                if wait("document.querySelector('.st-transport .st-nudge')", 'Stop pulsing on a line past twice its length', 90):
                    said = ev("document.getElementById('announcer').textContent")
                    if said != 'Press Stop when you finish.': bad(f'the long line announces {said!r}')
                    if not ev("/^Recording \\d:\\d\\d$/.test(document.querySelector('.st-rec').textContent) && document.querySelector('.st-rec').textContent !== 'Recording 0:00'"): bad('the clock started again when Stop began to pulse')
                    shot('overrun')
                ev("window.__micGain.gain.value = 0.0005")
                key(' ')
                if not wait("!document.querySelector('.st-rec')", 'the long line stopped', 10): return
                time.sleep(0.4)
            # My part's last line gets its take (PLAYS-DESIGN 2.13 rule 5, WEB-DESIGN 4.10d item 3): the status line counts
            # the part, Done leads the transport, the live region says so, and nothing says Done with this part.
            if ev("!!document.querySelector('.st-transport [data-act=done]')"): bad('Done is offered before the part is whole')
            filled = ev("(async () => { const q = new URLSearchParams(location.search), id = q.get('production'), part = q.get('part');"
                        " const st = await PlaysUI.openStore(); const sc = await st.script(st.production(id)); let n = 0;"
                        " for (const lid of PlaysCore.missingLines(st.production(id), sc, part)) {"
                        "   const file = 'fit-' + lid + '.wav'; await st.importTake(id, file, PlaysCore.encodeWav(new Float32Array(4800), 48000, 24));"
                        "   await st.save(PlaysCore.addTake(st.production(id), { id: 'fit-' + lid, lineID: lid, part, file, created: PlaysCore.now(), frames: 4800,"
                        "     sampleRate: 48000, capture: 'direct', heard: {}, peak: 0.1, bleed: false })); n++; }"
                        " return [n, PlaysCore.stateOf(st.production(id), part).status].join(); })()", True)
            if not (filled or '').endswith(',done'): bad(f'the last take did not make the part done by itself: {filled!r}')
            # The studio reads the record again at its next take: one more take of the current line, kept.
            key('r')
            if not wait("document.querySelector('.st-rec')", 'the microphone open for the part\'s last take', 10): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(0.8)
            key(' ')
            if not wait("!document.querySelector('.st-rec')", 'the last take stopped', 10): return
            ev("window.__micGain.gain.value = 0.0005")
            time.sleep(0.4)
            ev("(() => { const k = document.querySelector('.st-transport [data-act=keep]'); if (k) k.click(); })()")
            if wait("document.querySelector('.st-transport [data-act=done]')", 'Done in the dock when the part is whole', 8):
                whole = json.loads(ev("JSON.stringify({ first: document.querySelector('.st-transport').firstElementChild.dataset.act, ink: document.querySelector('.st-transport [data-act=done]').classList.contains('btn-primary'),"
                                      " status: document.querySelector('.st-status .tabular').textContent, said: document.getElementById('announcer').textContent,"
                                      " acts: [...document.querySelectorAll('.st-transport [data-act]')].map(b => b.dataset.act),"
                                      " old: [...document.querySelectorAll('.st-panel button, .st-side button, dialog button')].some(b => /Done with this part/.test(b.textContent)) })"))
                if whole['first'] != 'done' or not whole['ink']: bad(f'Done is not the transport\'s first, ink control: {whole}')
                if whole['status'] != f'{largest["lines"]} of {largest["lines"]}': bad(f'the whole part\'s status line reads {whole["status"]!r}')
                if not whole['said'].endswith(' recorded'): bad(f'the live region says {whole["said"]!r}, want "{{Part}} recorded"')
                if not all(a in whole['acts'] for a in ('prev', 'record', 'next', 'listen')): bad(f'Record, Previous and Next do not stay beside Done: {whole["acts"]}')
                if whole['old']: bad('Done with this part is still drawn')
                clipped = ev("(() => { const b = document.querySelector('.st-transport [data-act=done]'), t = document.querySelector('.rd-bottom').getBoundingClientRect(), r = b.getBoundingClientRect();"
                             " const rec = document.querySelector('.st-transport [data-act=record]').getBoundingClientRect();"
                             " return b.scrollWidth > b.clientWidth + 1 || r.width < 56 || r.left < t.left || r.right > t.right || rec.right > t.right || [...document.querySelectorAll('.st-transport [data-act]')].some(x => x.getBoundingClientRect().width < 36); })()")
                if clipped: bad('Done or a control beside it is clipped in the bottom bar')
                fit('whole')
                shot('whole')
            # The input dies mid-take: the take is kept, the session ends at the gate, and nothing reopens (W12, E29).
            before = int(ev(f"(document.querySelector('#{cur} .rd-take-n') || {{ textContent: '0' }}).textContent") or 0)
            key('r')
            if not wait("document.querySelector('.st-rec')", 'the microphone open before the input dies', 10): return
            ev("window.__micGain.gain.value = 0.3")
            time.sleep(0.8)
            ev("window.__micTrack.dispatchEvent(new Event('ended'))")
            if wait("document.querySelector('.st-gate .refusal')", 'the gate after the input died', 10):
                txt = ev("document.querySelector('.st-gate .refusal').textContent")
                if txt != 'The microphone stopped.': bad(f'a dead input says {txt!r}')
                if ev("document.querySelector('.st-go').textContent") != 'Try again': bad('a dead input offers no Try again')
                got = int(ev(f"(document.querySelector('#{cur} .rd-take-n') || {{ textContent: '0' }}).textContent") or 0)
                if got != before + 1: bad(f'the take cut by a dead input was not kept: {got} takes, want {before + 1}')
                fit('stopped')
                if w in (375, 1440): shot('stopped')
                time.sleep(0.3)
                if ev("window.__wake.held") != 0: bad('the wake lock is still held after the session ended')
                ev("document.querySelector('.st-go').click()")
                if not wait("document.querySelector('.mc')", 'the check after a dead input and Try again', 8): bad('a dead input does not bring the check back')
                elif ev('window.__checks') != 4: bad(f'the check was drawn {ev("window.__checks")} times by the end, want 4')
            # Done changes no state and returns to the cast sheet, where the part reads recorded and records again.
            back = ev("(() => { const q = new URLSearchParams(location.search); return '/?production=' + encodeURIComponent(q.get('production')) + '&mute=1'; })()")
            cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}{back}'}, timeout=30)
            if wait("document.querySelector('.pl-part[data-state=done]')", 'the done part on the cast sheet', 15):
                settle()
                card = json.loads(ev("JSON.stringify((() => { const c = document.querySelector('.pl-part[data-state=done]');"
                                     " return { who: c.querySelector('.pl-part-who').textContent, acts: [...c.querySelectorAll('.pl-part-acts .btn')].map(b => b.textContent.trim()),"
                                     " open: [...document.querySelectorAll('.pl-part[data-state=open]')].every(o => [...o.querySelectorAll('.btn')].some(b => b.textContent.trim() === 'Take part')) }; })())"))
                if card['who'] != 'Recorded' or card['acts'] != ['Record again']: bad(f'a done part reads {card["who"]!r} with {card["acts"]}, want Recorded and Record again')
                if not card['open']: bad('an open part beside the done one has no Take part')
                if ev("document.documentElement.scrollWidth > innerWidth"): bad('the cast sheet with a done part scrolls sideways')
                if w in (375, 1440): shot('sheet-done')
            # Sync runs against the stubbed account and fails; that is the stub, not the studio.
            errs = [e for e in json.loads(ev("JSON.stringify(window.__errors)")) if not e.startswith('sync ')]
            if errs: bad(f'page errors: {errs}')
            # A class seat's studio (WK-08; PLAYS-DESIGN 2.16 rules 3 and 5): Step with no mode control, no Cast, no
            # Recast all, no casting rings, and the kept take says where it is.
            ev("(async () => { const st = await PlaysUI.openStore(); const id = new URLSearchParams(%s).get('production');"
               " await st.setShare(id, { pid: 'SEATP', seat: { key: 'fit-seat-key', class_id: 'fit-class', label: 'Ada' }, assignments: [] }); })()" % json.dumps(studio_at), True)
            cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}/{studio_at}&mute=1'}, timeout=30)
            if wait("document.querySelector('.st-go')", "the seat's studio", 15):
                ev("document.querySelector('.st-go').click()")
                if wait("document.querySelector('.mc')", "the seat's microphone check", 8):
                    ev("window.__micGain.gain.value = 0.05")
                    if wait("[...document.querySelectorAll('.mc .mc-way')].every(b => !b.disabled)", "the seat's way on", 8):
                        ev("window.__micGain.gain.value = 0.0005; document.querySelector('.mc .mc-way').click()")
                        wait("document.querySelector('.st-status')", "the seat's dock", 10)
                        settle()
                        seat = json.loads(ev("JSON.stringify({ mode: !!document.querySelector('.st-mode'), cast: !!document.querySelector('.st-sec[aria-label=Cast]'),"
                                             " recast: [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Recast all'), rings: document.querySelectorAll('button.rd-vc').length,"
                                             " named: document.querySelectorAll('.rd-vc .rd-vc-name').length })"))
                        if seat['mode']: bad('a seat is shown the recording mode control')
                        if seat['cast'] or seat['recast']: bad("a seat is shown the director's Cast or Recast all")
                        if seat['rings']: bad(f"a seat can recast another part from {seat['rings']} rings")
                        ev("(() => { const b = document.querySelector('.rd-take[data-state=chosen]'); if (b) b.click(); })()")
                        if wait("document.querySelector('.st-takes .st-sent')", "the seat's kept take saying where it is", 8):
                            sent = ev("document.querySelector('.st-takes .st-sent').textContent")
                            if not (sent.startswith('On this device') or sent in ('Sending', 'Sent')): bad(f'the seat\'s take says {sent!r}')
                            if not ev("[...document.querySelectorAll('.st-takes button')].some(b => /Record again/.test(b.textContent))"): bad('a seat has no re-take beside its take')
                            if w in (375, 1440): shot('seat')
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
    print(f'{"FAIL" if problems else "PASS"}: {len(problems)} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
