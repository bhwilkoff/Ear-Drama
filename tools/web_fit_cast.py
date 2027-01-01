#!/usr/bin/env python3
"""Fit gate and frames for the device voices' cast (WEB-DESIGN 4.10 "The voices on the cast sheet" and
4.16 item 13; PLAYS-DESIGN 2.8), light and dark, at 320, 375, 430 and 1440 px, in headless Chrome over the
DevTools protocol (tools/web_run.py's launcher).

Nothing is spoken: before the page loads, `speechSynthesis` is replaced with a stub that lists a fixed set
of voices (empty at first, then a `voiceschanged`, as Chrome does) and records every utterance instead of
speaking it. For each width and theme it casts a real play (Record this), then shoots the cast sheet with
its voice chips, a part whose cast voice this browser lacks (the warning and the fallback voice), the voice
picker for the largest part (and presses Hear: the utterance must be the part's own first line), the picker
for Stage directions (Not read first), the reader's Voices sheet, and Hear the cast running (the dock
label and the followed line).

Fails on a sideways scroll, a chip missing or drawn outside its card, a picker wider than the screen or
with no voice checked, a preview that reads anything but the part's first line, auto-cast not giving the
largest part the best voice, a missing voice without its warning, or Hear the cast not following a line.

    python3 tools/web_fit_cast.py              # exit 1 on any problem
    python3 tools/web_fit_cast.py --shots DIR  # also write a PNG per frame
    python3 tools/web_fit_cast.py --widths 375,1440

The play is picked from the bundled castable scripts, never named: the first with four or more speaking
parts and stage directions.

It also holds the largest part (as "Pat") through the page's own store and checks the cast sheet of PLAYS-DESIGN
2.13: the held card reads "Pat · 0 of N" with Record and Put down, every open part still offers Take part, no
card has two ink buttons, no retired button is drawn, and Put down opens the part again with every take kept.

Negative control: make VoiceCast.autoCast take `pool.slice().reverse()`; "the largest part is not read by
the best voice" fails. Second: give liveListen's control `btn btn-primary` again; "the ink buttons are
['Listen through', 'Take part']" fails (seen 2026-12-19 on the code before PLAYS-DESIGN 2.16).
"""
import base64, json, os, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_run  # noqa: E402
import web_fit_ports  # noqa: E402

WIDTHS = (320, 375, 430, 1440)
BUNDLE = os.path.join(ROOT, 'catalog', 'plays', 'castable-scripts.json')

STUB = r"""(() => {
  const V = (name, voiceURI, lang, local = true, dflt = false) => ({ name, voiceURI, lang, localService: local, default: dflt });
  const all = [
    V('Samantha', 'com.apple.voice.compact.en-US.Samantha', 'en-US', true, true),
    V('Ava (Premium)', 'com.apple.voice.premium.en-US.Ava', 'en-US'),
    V('Daniel', 'com.apple.voice.compact.en-GB.Daniel', 'en-GB'),
    V('Karen', 'com.apple.voice.compact.en-AU.Karen', 'en-AU'),
    V('Moira', 'com.apple.voice.compact.en-IE.Moira', 'en-IE'),
    V('Zoe (Enhanced)', 'com.apple.voice.enhanced.en-US.Zoe', 'en-US'),
    V('Fred', 'com.apple.speech.synthesis.voice.Fred', 'en-US'),
    V('Google US English', 'Google US English', 'en-US', false),
    V('Thomas', 'com.apple.voice.compact.fr-FR.Thomas', 'fr-FR'),
  ];
  let list = [];
  const listeners = [];
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));
  window.__spoken = [];
  const synth = {
    getVoices: () => list.slice(),
    speak(u) { window.__spoken.push({ text: u.text, voice: u.voice && u.voice.name, rate: u.rate, pitch: u.pitch, volume: u.volume }); window.__last = u; },
    cancel() { const u = window.__last; window.__last = null; if (u && u.onend) setTimeout(() => u.onend(), 0); },
    pause() {}, resume() {}, speaking: false, pending: false,
    addEventListener: (t, fn) => { if (t === 'voiceschanged') listeners.push(fn); },
    removeEventListener: (t, fn) => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  setTimeout(() => { list = all; listeners.slice().forEach(fn => fn(new Event('voiceschanged'))); }, 400);
})();"""


def pick_script():
    for s in json.load(open(BUNDLE))['scripts']:
        speaking = [r for r in s['roles'] if r['lines'] >= 1]
        if len(speaking) >= 4 and any(l['kind'] == 'direction' for l in s['lines']):
            return s
    raise SystemExit('no script with four parts and directions in the bundle')


def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    widths = [int(x) for x in sys.argv[sys.argv.index('--widths') + 1].split(',')] if '--widths' in sys.argv else WIDTHS
    script = pick_script()
    work = scratch.temp_dir(prefix='fit-cast-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'docs', 'worker', 'windows', 'data'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    os.makedirs(os.path.join(work, 'data', 'plays'))
    os.symlink(BUNDLE, os.path.join(work, 'data', 'plays', 'castable-scripts.json'))
    open(os.path.join(work, 'index.html'), 'w').write(open(os.path.join(ROOT, 'index.html')).read())
    srv, port = web_fit_ports.start_static(work)
    print(f'script {script["id"]} ({len(script["lines"])} lines, {len(script["roles"])} roles)')
    problems = []

    def run(w, dark):
        tag = f'{w} {"dark" if dark else "light"}'
        h = 900 if w > 600 else 760
        profile = scratch.temp_dir(prefix='fit-cast-chrome-')
        proc = None
        try:
            proc, ws = web_run._launch(profile)
            cdp = web_run.CDP(ws)
            cdp.call('Page.enable')
            cdp.call('Page.addScriptToEvaluateOnNewDocument', {'source': STUB})
            cdp.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': w < 600})
            cdp.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            ev = lambda js, aw=False: cdp.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': aw, 'userGesture': True}, timeout=30).get('result', {}).get('value')
            settle = lambda: ev("document.fonts.ready.then(() => new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 250)))", True)

            def shot(name):
                settle()
                if shots:
                    png = cdp.call('Page.captureScreenshot', {'format': 'png'}, timeout=30)
                    open(os.path.join(shots, f'cast-{name}-{"dark" if dark else "light"}-{w}.png'), 'wb').write(base64.b64decode(png['data']))

            def bad(msg):
                problems.append(f'{tag}: {msg}')

            def wait(js, what, secs=25):
                t0 = time.time()
                while not ev(f"!!({js})"):
                    if time.time() - t0 > secs:
                        bad(f'{what} never appeared (page errors: {ev("JSON.stringify(window.__errors)")}; state: {web_fit_ports.page_state(ev)})'); shot('timeout'); return False
                    time.sleep(0.2)
                return True

            sideways = "document.documentElement.scrollWidth > innerWidth"
            # One lead on a making screen (PLAYS-DESIGN 2.16 rule 1): the visible ink buttons' words.
            INK = "JSON.stringify([...document.querySelectorAll('#plays-body .btn-primary')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(b => b.textContent.trim()))"

            def lead(want, where):
                got = json.loads(ev(INK))
                if got != [want]: bad(f'{where}: the ink buttons are {got}, want only {want!r} (PLAYS-DESIGN 2.16)')
            cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}/?play={script["id"]}&mute=1'}, timeout=30)
            if not wait("[...document.querySelectorAll('button')].some(b => /Record this/.test(b.textContent))", 'Record this'): return
            ev("[...document.querySelectorAll('button')].find(b => /Record this/.test(b.textContent)).click()")
            if not wait("document.querySelectorAll('.vc-chip').length > 0 && !document.querySelector('.vc-chip[data-state=none]')", 'the voice chips'): return
            settle()
            # Auto-cast: the largest part is read by the best voice; directions Not read.
            chips = json.loads(ev("JSON.stringify([...document.querySelectorAll('.pl-part')].map(c => { const ch = c.querySelector('.vc-chip'); const r = c.getBoundingClientRect(); const cr = ch && ch.getBoundingClientRect();"
                                  " return { name: c.querySelector('.pl-part-name').textContent, chip: ch ? ch.querySelector('.vc-chip-name').textContent : null, tune: ch && ch.querySelector('.vc-chip-tune') ? ch.querySelector('.vc-chip-tune').textContent : '', state: ch && ch.dataset.state, out: ch ? (cr.right > r.right + 1 || cr.left < r.left - 1) : false }; }))"))
            if not chips or chips[0]['chip'] != 'Ava (Premium)': bad(f'the largest part is not read by the best voice: {chips[:1]}')
            if any(c['out'] for c in chips): bad(f'a chip spills out of its card: {[c["name"] for c in chips if c["out"]]}')
            dirs = [c for c in chips if c['name'] == 'Stage directions']
            if dirs and dirs[0]['chip'] != 'Not read': bad(f'Stage directions read by default: {dirs[0]}')
            if len({c['chip'] for c in chips[:4]}) < 4: bad(f'the four largest parts do not have distinct voices: {[c["chip"] for c in chips[:4]]}')
            if ev(sideways): bad('the cast sheet scrolls sideways')
            lead('Take part', 'casting')
            shot('sheet')
            # A cast voice this browser lacks: the second part falls back, visibly.
            # Only choices are kept (Decision 086): write one for the second part, as the picker would.
            ev("(() => { const all = JSON.parse(localStorage.getItem('ed.cast') || '{}');"
               " const links = [...document.querySelectorAll('.pl-part-link')].map(a => new URL(a.href).searchParams);"
               " const pid = links[0].get('production'); const id = links.map(q => q.get('part')).filter(x => x.startsWith('role:'))[1];"
               " const k = 'p:' + pid; const row = all[k] || { parts: {}, at: Date.now() }; row.v = 2;"
               " row.parts[id] = { engine: 'system', voice: 'gone', name: 'Allison (Enhanced)', rate: 1, pitch: 1 }; all[k] = row;"
               " localStorage.setItem('ed.cast', JSON.stringify(all)); })()")
            # Decision 079 deletes a production with no take on load, so give this one a first take (a short
            # silence written through the page's own store) before the reload.
            took = ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; const line = Object.keys(p.chosen || {})[0] || 'l1';"
                      " const bytes = PlaysCore.encodeWav(new Float32Array(4800), 48000, 24); await st.importTake(p.id, 'fit-take.wav', bytes);"
                      " await st.save(PlaysCore.addTake(st.production(p.id), { id: 'fit-take', lineID: line, part: 'x', file: 'fit-take.wav', created: PlaysCore.now(), frames: 4800,"
                      " sampleRate: 48000, capture: 'direct', heard: {}, peak: 0.1, bleed: false })); return st.production(p.id).takes.length; })()", True)
            if took != 1: bad(f'the fit could not give the production a first take: {took!r}')
            here = ev('location.href')
            cdp.call('Page.navigate', {'url': here + ('' if 'mute=1' in here else '&mute=1')}, timeout=30)
            if not wait("document.querySelector('.vc-chip[data-state=missing]')", 'the missing-voice chip'): return
            # Parts are held, put down and done (PLAYS-DESIGN 2.13, WEB-DESIGN 4.10d item 1): the largest part held by Pat
            # sits beside open parts that all still offer Take part; Put down gives it back and loses nothing.
            ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; const sc = await st.script(p);"
               " await st.save(PlaysCore.take(st.production(p.id), sc, PlaysCore.castParts(sc)[0].id, 'Pat')); })()", True)
            cdp.call('Page.navigate', {'url': here + ('' if 'mute=1' in here else '&mute=1')}, timeout=30)
            if not wait("document.querySelector('.pl-part[data-state=recording]')", 'the held part'): return
            settle()
            CARDS = ("JSON.stringify([...document.querySelectorAll('.pl-part')].map(c => ({ state: c.dataset.state, who: c.querySelector('.pl-part-who').textContent,"
                     " acts: [...c.querySelectorAll('.pl-part-acts .btn')].map(b => b.textContent.trim()), ink: c.querySelectorAll('.pl-part-acts .btn-primary').length,"
                     " out: [...c.querySelectorAll('.pl-part-acts .btn')].some(b => { const r = b.getBoundingClientRect(), k = c.getBoundingClientRect(); return r.right > k.right + 1 || r.left < k.left - 1 || r.height < 40; }) })))")
            cards = json.loads(ev(CARDS))
            held = cards[0]
            if held['state'] != 'recording' or not held['who'].startswith('Pat \u00b7 0 of '): bad(f'the held part does not read "Pat \u00b7 0 of N": {held}')
            if held['acts'][:2] != ['Record', 'Put down']: bad(f'the held part\'s buttons are {held["acts"]}, want Record and Put down')
            opens = [c for c in cards if c['state'] == 'open']
            if not opens or any('Take part' not in c['acts'] for c in opens): bad(f'an open part beside a held one lost Take part: {[c for c in opens if "Take part" not in c["acts"]][:2]}')
            if any(c['ink'] > 1 for c in cards): bad(f'a card has more than one ink button: {[c for c in cards if c["ink"] > 1][:1]}')
            if any(c['out'] for c in cards): bad('a part card\'s button spills out of its card or is under 40 px')
            gone = ev("['Open part', 'Done with this part', 'Discard unused takes'].filter(t => [...document.querySelectorAll('#plays-body button, #plays-body a')].some(b => b.textContent.trim() === t)).join()")
            if gone: bad(f'a retired button is drawn: {gone}')
            if not ev("!!document.querySelector('#pl-performer')"): bad('Recording as is hidden while a part is held')
            if ev(sideways): bad('the cast sheet with a held part scrolls sideways')
            lead('Record', 'a part held')
            shot('held')
            # A second part of Pat's says which scene both speak in (bible C2), and says nothing where they never meet.
            want = ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; const sc = await st.script(p); const ps = PlaysCore.castParts(sc);"
                      " await st.save(PlaysCore.take(st.production(p.id), sc, ps[1].id, 'Pat')); dispatchEvent(new PopStateEvent('popstate'));"
                      " const f = PlaysCore.doubledFacts(sc, [0, 1].map(i => ({ part: ps[i].id, holder: 'Pat' })));"
                      " return f.length ? f[0].line : ''; })()", True)
            if not wait("document.querySelectorAll('.pl-part[data-state=recording]').length === 2", 'the second held part'): return
            settle()
            got = ev("[...document.querySelectorAll('.pl-part[data-state=recording] .pl-part-fact')].map(x => x.textContent).join('|')")
            if got != want: bad(f'two held parts say {got!r}, want {want!r}')
            if ev(sideways): bad('the cast sheet with two held parts scrolls sideways')
            shot('doubled')
            ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; const sc = await st.script(p);"
               " await st.save(PlaysCore.putDown(st.production(p.id), sc, PlaysCore.castParts(sc)[1].id)); dispatchEvent(new PopStateEvent('popstate')); })()", True)
            if not wait("document.querySelectorAll('.pl-part[data-state=recording]').length === 1", 'the second part put down'): return
            settle()
            before = ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; return JSON.stringify([p.takes.map(t => t.id), p.chosen]); })()", True)
            ev("[...document.querySelectorAll('.pl-part[data-state=recording] .pl-part-acts button')].find(b => b.textContent.trim() === 'Put down').click()")
            if not wait("!document.querySelector('.pl-part[data-state=recording]') && document.querySelector('.vc-chip')", 'the part put down'): return
            after = ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; return JSON.stringify([p.takes.map(t => t.id), p.chosen]); })()", True)
            if before != after: bad(f'Put down changed the takes: {before} -> {after}')
            first = json.loads(ev(CARDS))[0]
            if first['state'] != 'open' or 'Take part' not in first['acts'] or 'Pat' in first['who']: bad(f'a part put down is not open again without its name: {first}')
            if not wait("document.querySelector('.vc-chip[data-state=missing]')", 'the missing-voice chip, after Put down'): return
            label = ev("document.querySelector('.vc-chip[data-state=missing]').getAttribute('aria-label')")
            if 'Allison (Enhanced) is not in this browser' not in (label or ''): bad(f'the fallback is not named: {label!r}')
            if w in (375, 1440): shot('fallback')
            ev("document.querySelector('.vc-chip[data-state=missing]').click()")
            if wait("document.querySelector('dialog.vc-sheet[open] .vc-missing:not([hidden])')", 'the missing-voice warning in the picker'):
                if w in (375, 1440): shot('picker-missing')
                ev("document.querySelector('dialog.vc-sheet[open]').close()")
            # The picker for the largest part, and Hear reads its own first line.
            ev("document.querySelector('.vc-chip').click()")
            if not wait("document.querySelector('dialog.vc-sheet[open]')", 'the voice picker'): return
            pk = json.loads(ev("JSON.stringify((() => { const d = document.querySelector('dialog.vc-sheet[open]'); const r = d.getBoundingClientRect();"
                               " return { w: r.width, right: r.right, rows: d.querySelectorAll('.vc-row').length, checked: (d.querySelector('input:checked') || {}).value || null, sw: d.scrollWidth > d.clientWidth + 1 }; })())"))
            if pk['right'] > w + 1 or pk['sw']: bad(f'the picker is wider than the screen: {pk}')
            if pk['rows'] != 8: bad(f'the picker lists {pk["rows"]} rows, want Default and the 7 local English voices')
            if not pk['checked']: bad('no voice is checked in the picker')
            shot('picker')
            ev("window.__spoken.length = 0; document.querySelectorAll('dialog.vc-sheet[open] .vc-hear')[2].click()")
            time.sleep(0.2)
            heard = ev("JSON.stringify(window.__spoken)")
            first = next(l for l in script['lines'] if l['kind'] == 'speech' and l['role'] == max(script['roles'], key=lambda r: r['lines'])['name'])
            want = ' '.join(p['say'] for p in first['parts'] if 'say' in p).replace('_', '').strip()
            got = json.loads(heard or '[]')
            if not got or got[0]['text'] != want: bad(f'Hear did not read the part\'s first line: {got[:1]} want {want[:40]!r}')
            if got and got[0]['volume'] != 0: bad('a preview under ?mute=1 was not muted')
            if w == 375: shot('picker-hearing')
            ev("document.querySelector('dialog.vc-sheet[open]').close()")
            # Stage directions: Not read first.
            ev("[...document.querySelectorAll('.pl-part')].find(c => c.querySelector('.pl-part-name').textContent === 'Stage directions').querySelector('.vc-chip').click()")
            if wait("document.querySelector('dialog.vc-sheet[open]')", 'the directions picker'):
                v = ev("(document.querySelector('dialog.vc-sheet[open] input:checked') || {}).value")
                if v != 'default': bad(f'Stage directions picker: {v!r} checked, want Default (Not read)')
                if w in (375, 1440): shot('picker-directions')
                ev("document.querySelector('dialog.vc-sheet[open]').close()")
            # The reader: Voices, then Hear the cast.
            cdp.call('Page.navigate', {'url': f'http://127.0.0.1:{port}/?read={script["id"]}&mute=1'}, timeout=30)
            if not wait("!!document.querySelector('.rd-line') && document.querySelector('.rd-page').textContent.length > 0", 'the reader'): return
            settle()
            ev("document.querySelector('[aria-label=Voices]').click()")
            if wait("document.querySelectorAll('dialog[open] .vc-cast-row .vc-chip').length > 0 && !document.querySelector('dialog[open] .vc-chip[data-state=none]')", "the reader's Voices"):
                if ev("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth > d.clientWidth + 1; })()"): bad('Voices scrolls sideways')
                shot('reader-voices')
                ev("document.querySelector('dialog[open]').close()")
            bars = json.loads(ev("JSON.stringify([...document.querySelectorAll('.rd-bar')].map(b => Math.round(b.getBoundingClientRect().height)))"))
            if any(b > 64 for b in bars): bad(f'a reader bar wraps: {bars}')
            ev("document.querySelector('.rd-hear').click()")
            if wait("document.querySelector('.rd-now') && !document.querySelector('.rd-dock').hidden", 'Hear the cast following a line', 8):
                dock = ev("document.querySelector('.rd-dock').textContent")
                if not dock.startswith('Device voice'): bad(f'the dock does not label the device voice: {dock!r}')
                if ev(sideways): bad('the reader scrolls sideways while reading')
                shot('reader-hearing')
            ev("document.querySelector('.rd-hear').click()")
            # The same production shared (W10, W11; PLAYS-DESIGN 2.13 rule 6): the Worker's record is a stub in the page. My
            # held part, another person's held part and their done part sit beside open parts that all offer Take part;
            # my take waits to send itself, and no Upload, Release or Done with this part is drawn.
            cdp.call('Page.navigate', {'url': here + ('' if 'mute=1' in here else '&mute=1')}, timeout=30)
            if not wait("document.querySelector('#plays-body') && typeof PlaysUI !== 'undefined' && document.querySelector('#plays-body').children.length", 'the sheet before sharing'): return
            ev("(async () => { const st = await PlaysUI.openStore(); const p = st.productions[0]; const sc = await st.script(p); const ps = PlaysCore.castParts(sc);"
               " const lid = PlaysCore.linesFor(sc, ps[0].id)[0].id; await st.importTake(p.id, 'fit-mine.wav', PlaysCore.encodeWav(new Float32Array(4800), 48000, 24));"
               " await st.save(PlaysCore.addTake(st.production(p.id), { id: 'fit-mine', lineID: lid, part: ps[0].id, file: 'fit-mine.wav', created: PlaysCore.now(), frames: 4800,"
               "   sampleRate: 48000, capture: 'direct', heard: {}, peak: 0.1, bleed: false }));"
               " const parts = {}; ps.forEach((x, i) => { parts[x.id] = i === 0 ? { status: 'recording', user_id: 'u-me', performer: 'Pat' } : i === 1 ? { status: 'recording', user_id: 'u-2', performer: 'Sam' }"
               "   : i === 2 ? { status: 'done', user_id: 'u-2', performer: 'Sam' } : { status: 'open' }; });"
               " window.__rec = { id: 'PX', title: p.title, scriptID: sc.id, scriptRevision: sc.revision, director: 'u-2', parts, takes: [], chosen: {}, uploads: true, next: ps[3].id, archive: null,"
               "   members: [{ user_id: 'u-2', display_name: 'Sam', director: true, performer: true, consented: false }, { user_id: 'u-me', display_name: 'Pat', director: false, performer: true, consented: false }] };"
               " API.account.signedIn = () => true; API.account.state = () => ({ user_id: 'u-me', provider: 'google' }); API.plays.available = () => true;"
               " API.plays.get = async () => window.__rec; API.plays.receiver = async () => ({ receiving: false, name: 'Sam' });"
               " await st.setShare(p.id, { pid: 'PX' }); dispatchEvent(new PopStateEvent('popstate')); })()", True)
            if wait("document.querySelector('#plays-body .pl-part[data-state=recording] .pl-part-fact')", 'the shared sheet with my held part', 15):
                settle()
                sh = json.loads(ev(CARDS))
                fact = ev("document.querySelector('#plays-body .pl-part .pl-part-fact').textContent")
                if not sh[0]['who'].startswith('Pat \u00b7 1 of ') or sh[0]['acts'] != ['Record', 'Put down']: bad(f'shared, my held part: {sh[0]}')
                if fact != '1 take on this device': bad(f'shared, the fact under my card reads {fact!r}')
                if sh[1]['state'] != 'recording' or not sh[1]['who'].startswith('Sam \u00b7 0 of ') or sh[1]['acts']: bad(f'shared, another person\'s held part: {sh[1]}')
                if sh[2]['state'] != 'done' or sh[2]['who'] != 'Sam \u00b7 recorded' or sh[2]['acts']: bad(f'shared, another person\'s done part: {sh[2]}')
                speaking_open = [c for c in sh[3:] if c['state'] == 'open']
                if not speaking_open or any('Take part' not in c['acts'] for c in speaking_open): bad('shared: an open part has no Take part while two parts are held (W04)')
                if any(c['ink'] > 1 or c['out'] for c in sh): bad('shared: a card has two ink buttons or a button outside it')
                gone = ev("[...document.querySelectorAll('#plays-body button, #plays-body a')].map(b => b.textContent.trim()).filter(t => /^Upload |^Release$|^Open part$|^Done with this part$/.test(t)).join()")
                if gone: bad(f'shared: a retired button is drawn: {gone}')
                if not ev("!!document.querySelector('#plays-body .g-head-name') && !document.querySelector('#plays-body .cast-list[aria-label=Parts]')"): bad('shared: the sheet is not the local sheet\'s board and cards (W10)')
                sending = ev("(document.querySelector('#plays-body .parts-line [role=status]') || {}).textContent")
                if not (sending or '').startswith('On this device'): bad(f'shared: my take does not show its state: {sending!r}')
                if ev(sideways): bad('the shared cast sheet scrolls sideways')
                lead('Record', 'shared, my part held')
                shot('shared')
            ev("PlaysUI.openStore().then((st) => st.unshare(st.productions[0].id))", True)
            # Recorded (Decision 100, PLAYS-DESIGN 2.14): every line has a take, so the sheet says Recorded and leads with Play,
            # Share (only where files can be shared) and Save a copy; Mixing shows a bar; the file is named for the play.
            ev("(async () => { const st = await PlaysUI.openStore(); const p0 = st.productions[0]; const sc = await st.script(p0); const bytes = PlaysCore.encodeWav(new Float32Array(4800), 48000, 24);"
               " let p = st.production(p0.id); const ids = PlaysCore.speechLineIDs(sc);"
               " for (let i = 0; i < ids.length; i++) { const f = 'rec' + i + '.wav'; await st.importTake(p.id, f, bytes);"
               " p = PlaysCore.addTake(p, { id: 'rec' + i, lineID: ids[i], part: PlaysCore.linePart(sc.lines.find(l => l.id === ids[i])), file: f, created: PlaysCore.now(), frames: 4800, sampleRate: 48000, capture: 'direct', heard: {}, peak: 0.1, bleed: false }, sc); }"
               " await st.save(p); return true; })()", True)
            def finished_block(shareable):
                cdp.call('Page.addScriptToEvaluateOnNewDocument', {'source': "navigator.canShare = " + ("(d) => !!(d && d.files && d.files.length)" if shareable else "() => false")
                                                                              + "; navigator.share = async (d) => { window.__shared = d.files.map(f => f.name + ' ' + f.type); };"})
                cdp.call('Page.navigate', {'url': here + ('' if 'mute=1' in here else '&mute=1')}, timeout=30)
                if not wait("document.querySelector('.listen.pl-recorded')", 'the finished block'): return False
                words = ev("document.querySelector('#plays-body').textContent")
                if 'Recorded' not in words or 'Finished' in words: bad('the sheet does not say Recorded, or still says Finished')
                acts = json.loads(ev("JSON.stringify([...document.querySelectorAll('.listen.pl-recorded .actions .btn')].map(b => b.textContent.trim()))"))
                want = ['Play', 'Share', 'Save a copy'] if shareable else ['Play', 'Save a copy']
                if [a for a in acts if a in ('Play', 'Share', 'Save a copy')] != want: bad(f'the finished block offers {acts}, want {want} (Share only where files can be shared)')
                if 'Export' in words: bad('Export is still on the sheet')
                if ev("document.querySelectorAll('.listen.pl-recorded .btn-primary').length") != 1: bad('the finished block does not have exactly one lead')
                rung = ev("PlaysEncode.rung()", True)
                quiet = ev("[...document.querySelectorAll('.listen.pl-recorded .actions .btn-ghost')].map(b => b.textContent.trim()).join()")
                if quiet != ('' if rung == 'wav' else 'WAV'): bad(f'the quiet second choice reads {quiet!r} where the rung is {rung}')
                return True
            if not finished_block(False): return
            ev("window.__dl = []; HTMLAnchorElement.prototype.click = function () { window.__dl.push(this.download); }; window.__prog = false;"
               " new MutationObserver(() => { const b = document.querySelector('.pl-mixing'); if (b && !b.hidden) window.__prog = true; }).observe(document.body, { subtree: true, childList: true, attributes: true }); true")
            ev("[...document.querySelectorAll('.listen.pl-recorded .btn')].find(b => b.textContent.trim() === 'Save a copy').click()")
            if wait("window.__dl.length > 0", 'Save a copy writing a file', 40):
                name = ev("window.__dl[0]")
                rung = ev("PlaysEncode.rung()", True)
                print(f'     the file rung in this Chrome: {rung}', flush=True)
                title = ev(f"PlaysCore.mixFileName((document.querySelector('#plays-body .view-heading, #plays-body h1') || {{}}).textContent, '{rung}')")
                if name != title: bad(f'the file is named {name!r}, want {title!r}')
                if not wait("[...document.querySelectorAll('.listen.pl-recorded [role=status]')].some(n => n.textContent === 'Saved to your downloads.')", 'the saved line', 5): pass
                if not ev("window.__prog"): bad('Mixing showed no progress bar')
                if rung != 'wav':
                    ev("[...document.querySelectorAll('.listen.pl-recorded .btn')].find(b => b.textContent.trim() === 'WAV').click()")
                    if wait("window.__dl.length > 1", 'WAV writing a file', 20) and ev("window.__dl[1]") != title.rsplit('.', 1)[0] + '.wav':
                        bad(f'WAV saved {ev("window.__dl[1]")!r}')
            shot('recorded')
            ev("[...document.querySelectorAll('.listen.pl-recorded .btn')].find(b => b.textContent.trim() === 'Play').click()")
            wait("document.querySelector('.listen.pl-recorded audio.mix-audio')", 'Play bringing up the recording', 20)
            if ev(sideways): bad('the Recorded sheet scrolls sideways')
            if not finished_block(True): return
            ev("[...document.querySelectorAll('.listen.pl-recorded .btn')].find(b => b.textContent.trim() === 'Share').click()")
            if wait("window.__shared", 'Share handing the file to the system', 40):
                kind = ev("PlaysEncode.rung()", True)
                mime = {'m4a': 'audio/mp4', 'ogg': 'audio/ogg', 'wav': 'audio/wav'}[kind]
                if not str(ev("window.__shared[0]")).endswith(f'.{kind} {mime}'): bad(f'Share handed over {ev("window.__shared")}, want .{kind} {mime}')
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
