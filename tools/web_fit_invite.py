#!/usr/bin/env python3
"""Fit gate and frames for the invitation, the finished ear dramas and a finished drama's page (WEB-DESIGN 4.10c):
signed out and signed in, light and dark, at 320, 375, 390 and 430 px. Button rows stay on one line, the page never
scrolls sideways, no tile name overflows, a signed-out invitation shows every part and Take part and no play control
(takes pass through to the director's device and are never served, Decision 082), and nothing sits in front of the page. The Worker is a stub inside the page (fetch is answered with
fixtures); the catalog reads are live. Muted; never presses Play.

    python3 tools/web_fit_invite.py              # exit 1 on any problem
    python3 tools/web_fit_invite.py --shots DIR  # also write a PNG per frame

Negative control: `--break` leaves three parts in the fixture; the parts and Take part checks fail. On the code
before PLAYS-DESIGN 2.16 the invitation fails "a card says its count twice" and invite-take never shows its
reason (seen 2026-12-19).
"""
import json, os, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fixture, web_run  # noqa: E402
import web_fit_ports  # noqa: E402

TOKEN = 'A' * 43
SCRIPT = 'gut-47826'
PARTS = ['EBEN', 'CLAP', 'HOR', 'TIM', 'OAK', 'PIC', 'LOOP', 'directions']


def fixtures(scripts):
    s = next(x for x in scripts if x['id'] == SCRIPT)
    speech = [l for l in s['lines'] if l['kind'] == 'speech']
    held = {'EBEN': 'Pat', 'CLAP': 'Sam', 'HOR': 'Ada'}
    chosen, takes = {}, []
    # One part is held and half recorded: every open part must still offer Take part beside it (PLAYS-DESIGN 2.13 rule 6, W04).
    hor = [l['id'] for l in speech if l['role'] == 'HOR']
    skip = set(hor[len(hor) // 2:])
    for l in speech:
        if l['role'] in held and l['id'] not in skip:
            chosen[l['id']] = f"t-{l['id']}"
            takes.append({'id': f"t-{l['id']}", 'lineID': l['id'], 'part': 'role:' + l['role'], 'frames': 24000, 'sampleRate': 24000, 'audio': 'wav'})
    parts = []
    for p in PARTS:
        n = 24 if p == 'directions' else sum(1 for l in speech if l['role'] == p)
        parts.append({'id': p if p == 'directions' else 'role:' + p, 'lineCount': n, 'status': 'recording' if p == 'HOR' else 'done' if p in held else 'open', **({'performer': held[p]} if p in held else {})})
    invite = {'id': 'p1', 'scriptID': SCRIPT, 'scriptRevision': s['revision'], 'title': s['title'], 'parts': parts,
              'members': [{'name': 'Pat', 'director': True}, {'name': 'Sam', 'director': False}, {'name': 'Ada', 'director': False}],
              'takes': takes, 'chosen': chosen, 'next': 'role:TIM', 'archive': None, 'uploads': True}
    names = ['Pat', 'Sam', 'Ada', 'Lou', 'Kim', 'Jo']
    dramas = []
    for i, sid in enumerate(['gut-47826', 'gut-28051', 'gut-7364', 'gut-2265', 'gut-49295']):
        sc = next(x for x in scripts if x['id'] == sid)
        roles = [r['name'] for r in sc['roles']][:6]
        dramas.append({'id': f'd{i}', 'script_id': sid, 'title': sc['title'].strip(), 'source': sc['source'],
                       'credits': [{'part': 'role:' + r, 'name': names[(i + j) % len(names)] if j != 3 else ''} for j, r in enumerate(roles)],
                       'archive_url': f'https://archive.org/details/eardrama-d{i}', 'published_at': 1761800000000 - i * 86400000 * 9})
    # d2 keeps its sound (PLAYS-DESIGN 11.5a): line files, a performed cue, and a pack cue the pack cannot give here.
    d2 = dramas[2]
    sc = next(x for x in scripts if x['id'] == d2['script_id'])
    said = [l['id'] for l in sc['lines'] if l['kind'] == 'speech'][:3]
    f = {'frames': 4800, 'sample_rate': 48000, 'loudness': -20, 'peak': 0.2}
    one = {'at': 'before', 'startMs': 0, 'gainDb': 0, 'fadeInMs': 0, 'fadeOutMs': 0, 'loop': False, 'duckDb': None}
    d2.update(script_revision=sc['revision'], lines=[{'line_id': i, 'file': f'{n:04d}-X.wav', **f} for n, i in enumerate(said, 1)],
              performed=[{'take': 'K1', 'file': '0009-sound-k1.wav', **f}], cues=[{'id': 'doors-door-open', 'title': 'A door'}],
              sound={'v': 1, 'lanes': {}, 'slots': [{'id': 'S1', 'line': said[0], 'piece': None, 'added': True, 'silent': False,
                     'sounds': [{'id': 'C', 'src': {'take': 'K1'}, **one},
                                {'id': 'B', 'src': {'pack': 'eardrama-sounds-1', 'cue': 'doors-door-open'}, **one}]}]})
    return invite, {'productions': dramas, 'next_cursor': None}


STUB = r"""(() => {
  const F = %s;
  const orig = window.fetch.bind(window);
  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } }));
  // A short 48 kHz tone as a take-format WAV (the browser is muted, and so is the page).
  const wav = () => { const n = 4800, v = new DataView(new ArrayBuffer(44 + 2 * n)); const t = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    t(0, 'RIFF'); v.setUint32(4, 36 + 2 * n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 48000, true); v.setUint32(28, 96000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, 2 * n, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + 2 * i, Math.round(3000 * Math.sin(i / 20)), true); return v.buffer; };
  window.fetch = (input, init) => {
    const u = String(input && input.url ? input.url : input);
    if (u.includes('eardrama-sounds-1')) return json({ error: 'not_found' }, 404);
    if (u.includes('archive.org/download/eardrama-d2/')) return Promise.resolve(new Response(wav()));
    if (u.includes('archive.org/metadata/')) return u.endsWith('eardrama-d1') ? json({ files: [{ name: 'eardrama-d1_meta.xml', format: 'Metadata' }] })
      : json({ files: [{ name: 'a.wav', format: 'WAV' }, { name: 'a_64kb.mp3', format: '64Kbps MP3' }, { name: 'a.mp3', format: 'VBR MP3' }, { name: 'p.mp3', format: 'VBR MP3', private: true }] });
    if (u.includes('/v1/plays/finished/')) { const id = decodeURIComponent(u.split('/finished/')[1].split('?')[0]); const d = F.finished.productions.find(x => x.id === id); return d ? json(d) : json({ error: 'not_found' }, 404); }
    if (u.includes('/v1/plays/finished')) return json(F.finished);
    if (u.includes('/v1/plays/open/invite/takes/')) return Promise.resolve(new Response(new ArrayBuffer(44)));
    if (u.includes('/v1/plays/open/invite')) return F.gone ? json({ error: 'invite_gone' }, 410) : json(F.invite);
    if (u.includes('/v1/plays/invites/view')) return json({ ...F.invite, member: false });
    if (u.endsWith('plays/castable-scripts.json')) return orig('/castable.json');
    return orig(input, init);
  };
  sessionStorage.setItem('ed.invite', %s);
  if (F.signed) { const t = setInterval(() => { if (typeof API !== 'undefined' && API.account) { API.account.signedIn = () => true; clearInterval(t); } }, 1); }
  %s
})()"""

CHECK = r"""(() => {
  const bad = [];
  document.querySelectorAll('.btn, .pl-play-dot').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && r.height > 64) bad.push('button wraps: ' + b.textContent.slice(0, 20)); });
  const de = document.documentElement;
  if (de.scrollWidth > innerWidth) bad.push(`page scrolls sideways: ${de.scrollWidth} > ${innerWidth}`);
  document.querySelectorAll('.g-name').forEach(n => { if (n.scrollWidth > n.clientWidth + 1) bad.push('tile name overflows: ' + n.textContent.slice(0, 30)); });
  const q = (s) => document.querySelectorAll(s).length;
  const kind = %s, out = %s;
  const vis = (id) => { const e = document.getElementById(id); return e && !e.hidden; };
  if (kind === 'invite') {
    if (!vis('view-invite')) bad.push('invitation not shown');
    if (q('#invite-body .pl-part') !== 8) bad.push('parts drawn: ' + q('#invite-body .pl-part'));
    if (q('#invite-body .pl-play-dot')) bad.push('a play control: takes pass through to the director (Decision 082)');
    if (out && !/Taking a part needs an account\./.test(document.getElementById('invite-body').textContent)) bad.push('signed out, the page does not say before the press that taking a part needs an account');
    if (!out && /Taking a part needs an account\./.test(document.getElementById('invite-body').textContent)) bad.push('signed in, the page says taking a part needs an account');
    const take = [...document.querySelectorAll('#invite-body .pl-part-acts .btn')].filter(b => b.textContent.trim() === 'Take part').length;
    if (take !== 5) bad.push('Take part buttons: ' + take);
    const heldCard = document.querySelector('#invite-body .pl-part[data-state=recording]');
    if (!heldCard) bad.push('no held part drawn');
    else {
      if (!/^Ada \u00b7 \d+ of \d+$/.test(heldCard.querySelector('.pl-part-who').textContent)) bad.push('the held part does not show its holder and count: ' + heldCard.querySelector('.pl-part-who').textContent);
      if (heldCard.querySelector('.btn')) bad.push('a held part offers a button to a visitor');
    }
    const doneCard = document.querySelector('#invite-body .pl-part[data-state=done] .pl-part-who');
    if (!doneCard || !/ \u00b7 recorded$/.test(doneCard.textContent)) bad.push('a done part does not read "{name} \u00b7 recorded": ' + (doneCard && doneCard.textContent));
    if ([...document.querySelectorAll('#invite-body .pl-part[data-state=open]')].some(c => !c.querySelector('.btn'))) bad.push('an open part has no Take part while another is held');
    if (q('dialog[open]')) bad.push('a dialog sits in front of the page');
    if (!document.querySelector('#invite-body .g-head-name')) bad.push('no head board');
    if (!document.querySelector('#invite-body .pl-part-len')) bad.push('the invitation was drawn without its script (the fixture revision is stale)');
    if (!out && !document.getElementById('pl-performer')) bad.push('signed in has no name field');
    // A card says its line count once (WK-19), and one ink leads (PLAYS-DESIGN 2.16 rules 1 and 4).
    document.querySelectorAll('#invite-body .pl-part').forEach(c => {
      const len = c.querySelector('.pl-part-len'), who = c.querySelector('.pl-part-who');
      if (len && who && who.textContent.trim() && who.textContent.trim() === len.textContent.trim()) bad.push('a card says its count twice: ' + len.textContent);
    });
    const ink = [...document.querySelectorAll('#invite-body .btn-primary')].filter(b => b.getBoundingClientRect().width > 0).length;
    if (ink !== 1) bad.push('ink buttons on the invitation: ' + ink);
  }
  if (kind === 'invite-take') {
    const d = document.querySelector('dialog[open]');
    const t = d ? d.textContent : '';
    if (!/Taking a part needs an account\./.test(t)) bad.push('Take part signed out does not say why the account is needed: ' + t.slice(0, 80));
    if (/What this device has played/.test(t)) bad.push('the sign-in sheet talks about listening at Take part (WK-06)');
  }
  if (kind === 'drama-sound') {
    const listen = document.querySelector('#drama-body .drama-listen .btn-primary');
    // A scripted press gives the browser no gesture, so a made mix waits on the button for one.
    if (!listen || !(listen.textContent.trim() === 'Stop' || listen.dataset.ready)) bad.push('the drama with sound was not mixed: ' + (listen && listen.textContent.trim()));
    const said = [...document.querySelectorAll('#drama-body [role=status]')].map(e => e.textContent).join(' ');
    if (!/Not heard: A door\./.test(said)) bad.push('the cue that cannot be had is not named: ' + said.slice(0, 80));
  }
  if (kind === 'preparing' && document.querySelector('#drama-body .drama-listen .btn')) bad.push('a Play button with no file');
  if (kind === 'gone' && !/has ended/.test(document.getElementById('invite-body').textContent)) bad.push('gone not said');
  if (kind === 'dramas') {
    if (q('#browse-body .g-tile') !== 5) bad.push('tiles: ' + q('#browse-body .g-tile'));
    if (!document.querySelector('#browse-body .g-facts')) bad.push('no credits');
    if (document.getElementById('browse-filters').offsetParent) bad.push('filters shown on the dramas scope');
  }
  if (kind === 'home' && !document.querySelector('#dramas-h')) bad.push('Home has no New ear dramas shelf');
  if (kind === 'drama') {
    // The author's row comes first (bible B6), then the six parts.
    const rows = [...document.querySelectorAll('#drama-body .cast-row')];
    if (!/^(Author|Attributed to)/.test((rows[0] || {}).textContent || '')) bad.push('the author is not first on the bill');
    if (rows.length !== 7) bad.push('bill rows: ' + rows.length);
    if (!/Pat/.test(document.getElementById('drama-body').textContent)) bad.push('credits missing');
    if (q('#drama-body a[href*="archive.org"]') !== 1) bad.push('no View on archive.org link');
    if (!document.querySelector('#drama-body .drama-listen .btn-primary')) bad.push('no Play button');
    const pl = document.querySelector('#drama-body .drama-listen .btn-primary'), sh = document.querySelector('#drama-body .actions .btn-ghost');
    if (pl && sh && Math.abs(pl.getBoundingClientRect().top - sh.getBoundingClientRect().top) > 4) bad.push('Play and Share are on different rows');
  }
  return JSON.stringify(bad);
})()"""

FRAMES = [  # name, path, kind, ready, signed
    ('invite-out', '/?view=invite&mute=1', 'invite', r'Take part', False),
    ('invite-in', '/?view=invite&mute=1', 'invite', r'Take part', True),
    ('invite-gone', '/?view=invite&mute=1', 'gone', r'has ended', False),
    # The page says it once before the press (W28); the sheet says it again.
    ('invite-take', '/?view=invite&mute=1', 'invite-take', r'(?s)Taking a part needs an account.*Taking a part needs an account', False),
    ('dramas', '/?view=search&scope=dramas&mute=1', 'dramas', r'Newest first', False),
    ('drama', '/?drama=d0&mute=1', 'drama', r'Play', False),
    # The finished player mixes the line files and cues here (PLAYS-DESIGN 11.5a); Play is pressed, silently.
    ('drama-sound', '/?drama=d2&mute=1', 'drama-sound', r'Not heard', False),
    ('drama-wait', '/?drama=d1&mute=1', 'preparing', r'still being prepared', False),
    ('home', '/?mute=1', 'home', r'New ear dramas', False),
]


def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    broke = '--break' in sys.argv
    if shots:
        os.makedirs(shots, exist_ok=True)
    scripts = json.load(open(os.path.join(ROOT, 'catalog/plays/castable-scripts.json')))['scripts']
    invite, finished = fixtures(scripts)
    if broke:
        invite['chosen'] = {}
        invite['parts'] = invite['parts'][:3]
    work = scratch.temp_dir(prefix='fit-invite-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'catalog', 'docs', 'worker', 'windows'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    os.symlink(os.path.join(ROOT, 'catalog/plays/castable-scripts.json'), os.path.join(work, 'castable.json'))
    html = open(os.path.join(ROOT, 'index.html')).read().replace(
        '<head>', '<head><meta name="ed-data" content="' + web_fixture.base() + '">', 1)
    open(os.path.join(work, 'index.html'), 'w').write(html)
    srv_code = ("import sys,http.server,functools\n"
                "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work)
    state = {'dark': False, 'out': [], 'kind': '', 'signed': False}
    orig = web_run.CDP.call

    def call(self, method, params=None, timeout=20):
        if method == 'Page.navigate':
            orig(self, 'Emulation.setEmulatedMedia', {'features': [
                {'name': 'prefers-color-scheme', 'value': 'dark' if state['dark'] else 'light'}]})
            account = "localStorage.setItem('ed.account', JSON.stringify({user_id:'u1'}));" if state['signed'] else ''
            if state['kind'] == 'invite-take':
                # Signed out, the suggested part's Take part is pressed once it is drawn.
                account += ("const k = setInterval(() => { const b = [...document.querySelectorAll('#invite-body .pl-part-acts .btn')]"
                            ".find(x => x.textContent.trim() === 'Take part'); if (b) { clearInterval(k); b.click(); } }, 100);")
            if state['kind'] == 'drama-sound':
                account += ("const p = setInterval(() => { const b = document.querySelector('#drama-body .drama-listen .btn-primary');"
                            " if (b) { clearInterval(p); b.click(); } }, 100);")
            data = {'invite': invite, 'finished': finished, 'gone': state['kind'] == 'gone', 'signed': state['signed']}
            orig(self, 'Page.addScriptToEvaluateOnNewDocument',
                 {'source': STUB % (json.dumps(data), json.dumps(TOKEN), account)})
        if method == 'Page.captureScreenshot':
            r = orig(self, 'Runtime.evaluate', {'expression': CHECK % (
                json.dumps(state['kind']), 'false' if state['signed'] else 'true'), 'returnByValue': True})
            state['out'] = json.loads(r['result']['value'])
        return orig(self, method, params, timeout)
    web_run.CDP.call = call
    problems = 0
    try:
        for name, path, kind, ready, signed in FRAMES:
            for dark in (False, True):
                for w in (320, 375, 390, 430):
                    state.update(dark=dark, kind=kind, signed=signed, out=['never measured'])
                    out = os.path.join(shots, f'{name}-{"dark" if dark else "light"}-{w}.png') if shots else os.path.join(work, 'fit.png')
                    web_run.shoot(f'http://127.0.0.1:{port}{path}', w, 900, out, ready)
                    problems += len(state['out'])
                    print(('FAIL ' if state['out'] else 'ok   ') + f"{name} {w} {'dark' if dark else 'light'} {state['out'] or ''}")
    finally:
        srv.terminate()
    print(f'{"FAIL" if problems else "PASS"}: {problems} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
