#!/usr/bin/env python3
"""Fit gate and frames for the class page (WEB-DESIGN 4.15 item 4, 4.19, 4.20; PLAYS-DESIGN 12.4; the December
2026 audit's W03, W05, W20, W21, W25, W27, W36, W38 and R5), light and dark, at 375 and 1440 px by default, in
headless Chrome over the DevTools protocol (tools/web_run.py's launcher). Muted; no microphone; nothing plays
aloud.

The Worker is a stub inside the page (fetch is answered from fixtures; no request reaches the deployed Worker):
one class with six names and two class plays (one part-recorded, one with every line in), a second class that
is under 13, and a pickup that hands this device one take, once, as the real relay does (it is never served
again). The catalog reads are live; the play is picked from the bundled castable scripts, never named.

What it presses and asserts, per width and theme:
  Record     signed out, no Classes heading is drawn and Make a class in the head opens the sign-in sheet
             with "Classes need an account."; signed in, a taught class is above Today's Scene and the
             head's Make a class makes one in a dialog.
  the page   the order is the share card, Now, the plays, Review, Seats, Class; Mode offers Record; each play
             is a card with Cast and Open; the play with every line in leads with Listen through.
  a take     the take that arrives is listed with Play; after a RELOAD it still plays, from this browser's
             store (W03); a take this device never received says "On another device" with Approve and
             Again disabled.
  offline    the `offline` event disables the writes and says "You are offline."; `online` brings them back,
             with no reload (W27).
  a reading  the mode chosen on the class page is the room bar's visible Mode control; the class page offers
             Rejoin the reading while the tab holds the room; Close lands on the class page (W36).
  under 13   the school-approval button reads "Confirm approval" (W38).
  Your parts a seat only stored on the device asks who is here before showing its parts; the seat is headed
             by the name with Not you, which forgets it (W20).
No page scrolls sideways and no button wraps.

    python3 tools/web_fit_class.py                       # exit 1 on any problem
    python3 tools/web_fit_class.py --shots DIR           # also write a full-height PNG per frame
    python3 tools/web_fit_class.py --widths 375,1440 --themes light

  seat cards a Code and name class offers no cards; a Seat cards class offers New PIN on every seat and Print seat
             cards, whose page carries each seat's name, PIN, the class, the address, the code and the QR code of
             /parts#class=, 8 to a page; printed it is the cards alone, two across, black on white, 2 pages of A4
             and of Letter for 10 cards (Page.printToPDF); New PIN prints that seat's one card (H7).
Seen to fail (2026-12-18) on the code before the change: "375 light: Classes on Record, signed out never appeared".
"""
import base64, json, os, re, shutil, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fixture, web_run  # noqa: E402
import web_fit_ports  # noqa: E402

WIDTHS = (375, 1440)
BUNDLE = os.path.join(ROOT, 'catalog', 'plays', 'castable-scripts.json')
OPENED = ['7K3M9Q', '9T4N8R', '2W6P3D', '5H8J4F']
CLASS_CODE = 'ABCD2345'
CARD_CODE = 'CARD2345'
CARD_NAMES = ['Maya', 'Noah', 'Ivy', 'Leo', 'Zoe', 'Eli', 'Ada', 'Max', 'Kai', 'Bea']
CARD_PINS = ['0427', '3816', '9052', '1174', '6630', '2408', '7791', '5263', '8845', '4019']
WAV_BYTES = 44 + 9600

STUB = r"""(() => {
  const F = __F__;
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason && (e.reason.message || e.reason.code) || e.reason)));
  window.__worker = [];
  const orig = window.fetch.bind(window);
  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } }));
  const later = (ms, fn) => new Promise((r) => setTimeout(() => r(fn()), ms));
  const get = (k, d) => { try { const v = JSON.parse(sessionStorage.getItem(k)); return v === null ? d : v; } catch { return d; } };
  const set = (k, v) => sessionStorage.setItem(k, JSON.stringify(v));
  let rooms = get('fit.rooms', {});
  let made = get('fit.made', 0);
  const wav = () => {
    const b = new ArrayBuffer(F.wavBytes), v = new DataView(b), tag = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    tag(0, 'RIFF'); v.setUint32(4, F.wavBytes - 8, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 48000, true); v.setUint32(28, 96000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, F.wavBytes - 44, true);
    return b;
  };
  const snapOf = (room, me) => ({ v: 1, type: 'snapshot', code: room.code, kind: room.kind, mode: room.mode, script_id: room.script_id, script_revision: room.script_revision,
    production_id: room.production_id, class_id: room.class_id, cursor: room.cast[0].id, cursor_gen: 1, generation: 1, locked: false, ended: false, leader: room.leader,
    leader_name: null, read_open: false, waiting_for_leader: false,
    you: { id: me.id, role: me.role, seat: null, name: null, leads: me.id === room.leader, owner: me.id === room.owner, receives: me.id === room.leader, parts: [] },
    next_mine: null, reads_now: { part: room.cast[0].part, seat: null, holder: null, members: [] },
    members: room.members.map((m) => ({ id: m.id, role: m.role, seat: null, name: null, live: true })), receiver: room.leader, present: room.members.length,
    claims: {}, seats: F.klass.seats.map((s) => ({ id: s.id, label: s.label })), assignments: [], done: [], read_at: Date.now() - 760000, server_time: Date.now() });
  const session = { user_id: 'teacher', provider: 'google', access_token: 'A', access_expires_at: Date.now() + 3600e3, refresh_token: 'R', refresh_expires_at: Date.now() + 30 * 864e5 };
  /** P1 as the Worker shows it: the take that passed through is listed once it has. */
  const p1 = () => {
    const got = get('fit.delivered', false);
    return { ...F.p1, takes: [...F.p1.takes, ...(got ? [F.take] : [])], chosen: { ...F.p1.chosen, ...(got ? { [F.take.lineID]: F.take.id } : {}) } };
  };

  function worker(method, p, q, body, headers) {
    window.__worker.push(`${method} ${p}`);
    if (p === '/v1/auth/google' || p === '/v1/auth/refresh') return json(session);
    if (p.startsWith('/v1/sync')) return json({ history: [], follows: [], queue: null, server_time: Date.now(), next_since: Date.now() });
    if (p === '/v1/account') return json({ user_id: 'teacher', providers: ['google'], counts: { history: 0, follows: 0 } });
    if (p === '/v1/read' && method === 'POST') {
      const code = F.opened[made % F.opened.length];
      made += 1; set('fit.made', made);
      const room = { code, kind: body.kind || 'adult', class_id: body.class_id || null, production_id: body.production_id || null, mode: body.mode || 'read',
        script_id: body.script_id, script_revision: body.script_revision, cast: body.cast, leader: 'm0', owner: 'm0', members: [{ id: 'm0', role: 'reader', key: `k${code}0` }] };
      rooms[code] = room; set('fit.rooms', rooms);
      return json({ ...snapOf(room, room.members[0]), member_key: room.members[0].key, transport: 'poll' }, 201);
    }
    const m = /^\/v1\/read\/([^/]+)(?:\/(send|takes\/inbox))?$/.exec(p);
    if (m) {
      const room = rooms[m[1]];
      if (!room) return json({ error: 'no_such_room' }, 404);
      const me = room.members.find((x) => x.key === headers['x-read-key']);
      if (!me) return json({ error: 'not_a_member' }, 401);
      if (m[2] === 'takes/inbox') return later(20000, () => new Response(null, { status: 204 }));
      if (m[2] === 'send') {
        if (body.type === 'mode') { room.mode = body.mode; set('fit.rooms', rooms); }
        return json(body.type === 'leave' ? {} : snapOf(room, me));
      }
      return q.has('gen') ? later(8000, () => new Response(JSON.stringify(snapOf(room, me)), { status: 200, headers: { 'content-type': 'application/json' } })) : json(snapOf(room, me));
    }
    if (p === '/v1/plays/consent') return json({ version: 'v1', text: '', uploads: true, publishes: false });
    if (p === '/v1/plays/classes' && method === 'GET') return json({ teaching: [F.klass, F.young].map((c) => ({ id: c.id, name: c.name, code: c.code, under13: c.under13, school_consent: false, ends_on: c.ends_on, deletes_on: null })), member_of: [] });
    if (p === '/v1/plays/classes' && method === 'POST') return json({ id: 'C9', name: body.name, code: 'NEWC2345', under13: false }, 201);
    if (p === '/v1/plays/classes/C9') return json({ ...F.klass, id: 'C9', name: 'Room 9', seats: [] });
    if (p === '/v1/plays/classes/C9/progress') return json({ class_id: 'C9', productions: [] });
    if (p === '/v1/plays/classes/C1') return json(F.klass);
    if (p === '/v1/plays/classes/C2') return json(F.young);
    if (p === '/v1/plays/classes/C1/progress') return json({ class_id: 'C1', productions: F.progress });
    if (p === '/v1/plays/classes/C2/progress') return json({ class_id: 'C2', productions: [] });
    if (p === '/v1/plays/classes/C3' && method === 'GET') return json(F.cards);
    if (p === '/v1/plays/classes/C3/progress') return json({ class_id: 'C3', productions: [] });
    if (p === '/v1/plays/classes/C3/cards' && method === 'POST') return json({ class: { id: 'C3', name: F.cards.name, code: F.cards.code }, cards: F.cards.seats.map((x) => ({ id: x.id, label: x.label, pin: F.pins[x.id] })) });
    const pin = /^\/v1\/plays\/classes\/C3\/seats\/([^/]+)\/pin$/.exec(p);
    if (pin && method === 'POST') return json({ seat: { id: pin[1], label: F.cards.seats.find((x) => x.id === pin[1]).label }, pin: F.newPin });
    if (p === '/v1/plays/productions' && method === 'GET') return json({ productions: [] });
    if (p === '/v1/plays/productions/P1' && method === 'GET') return json(p1());
    if (p === '/v1/plays/productions/P2' && method === 'GET') return json(F.p2);
    if (p === '/v1/plays/productions/P1/takes/T1/review') { window.__review = body; return json({}); }
    if (p === '/v1/plays/productions/P1/takes/inbox') {
      if (get('fit.delivered', false)) return later(20000, () => new Response(null, { status: 204 }));
      set('fit.delivered', true);
      return later(400, () => new Response(wav(), { status: 200, headers: { 'content-type': 'audio/wav', 'x-take': JSON.stringify(F.take) } }));
    }
    if (p === '/v1/plays/productions/P2/takes/inbox') return later(20000, () => new Response(null, { status: 204 }));
    if (p === '/v1/plays/finished') return json({ productions: [], next_cursor: null });
    if (p === '/v1/plays/seat/join') return body.code === F.klass.code ? json({ error: 'seat_required' }, 409) : json({ error: 'class_not_found' }, 404);
    if (p === '/v1/plays/seat/list') return body.code === F.klass.code ? json({ class: { id: 'C1', name: F.klass.name }, seats: F.klass.seats.map((s) => ({ id: s.id, label: s.label, taken: !!s.claimed })) }) : json({ error: 'class_not_found' }, 404);
    if (p === '/v1/plays/seat') return json({ seat: { id: 'S1', label: F.klass.seats[0].label }, class: { id: 'C1', name: F.klass.name, under13: false }, productions: [] });
    return json({ error: 'not_found' }, 404);
  }
  window.fetch = (input, init = {}) => {
    const u = new URL(String(input && input.url ? input.url : input), location.href);
    if (u.pathname.startsWith('/v1/')) {
      let body = {};
      try { body = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch { body = {}; }
      const headers = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
      return worker((init.method || 'GET').toUpperCase(), u.pathname, u.searchParams, body, headers);
    }
    if (u.pathname.endsWith('plays/castable-scripts.json')) return orig('/castable.json');
    return orig(input, init);
  };
  window.WebSocket = undefined;
})();"""

FIT = r"""(() => {
  const bad = [];
  const de = document.documentElement;
  if (de.scrollWidth > innerWidth) bad.push(`the page scrolls sideways: ${de.scrollWidth} > ${innerWidth}`);
  const m = document.querySelector('main');
  if (m && m.scrollWidth > m.clientWidth + 1) bad.push(`the page's body scrolls sideways: ${m.scrollWidth} > ${m.clientWidth}`);
  document.querySelectorAll('.btn').forEach((b) => { const r = b.getBoundingClientRect(); if (r.width && r.height > 64) bad.push('a button wraps: ' + b.textContent.trim().slice(0, 24)); });
  return JSON.stringify(bad);
})()"""

# The class page's facts, read from the page.
PAGE = r"""(() => {
  const body = document.getElementById('class-body');
  const top = (sel) => { const n = body.querySelector(sel); return n && n.getClientRects().length ? Math.round(n.getBoundingClientRect().top) : null; };
  const card = (pid) => {
    const li = body.querySelector(`.cl-play[data-production="${pid}"]`);
    return li ? { acts: [...li.querySelectorAll('.cl-play-acts > *')].map((b) => b.textContent.trim()), prog: li.querySelectorAll('.cl-prog-row').length } : null;
  };
  const row = (id) => {
    const li = [...body.querySelectorAll('.cl-review-row')].find((x) => x.dataset.take === id || x.querySelector(`[data-take="${id}"]`));
    return li ? li : null;
  };
  const other = [...body.querySelectorAll('.cl-review-row')].find((li) => !li.querySelector('[data-take]'));
  return JSON.stringify({
    order: ['.cl-head .share-card', '#cl-now', '#cl-plays', '#cl-review', '#cl-seats', '#cl-class'].map(top),
    modes: [...body.querySelectorAll('.cl-modes input')].map((i) => i.value),
    p1: card('P1'), p2: card('P2'),
    held: !!row('T1'),
    other: other ? { words: (other.querySelector('.cl-review-acts .caption') || {}).textContent || '', live: [...other.querySelectorAll('.cl-review-acts button')].filter((b) => !b.disabled).map((b) => b.textContent.trim()) } : null,
  });
})()"""


def pick_script():
    """The smallest bundled play with four or more speaking parts."""
    rows = [s for s in json.load(open(BUNDLE))['scripts'] if len([r for r in s['roles'] if r['lines'] >= 1]) >= 4]
    if not rows:
        raise SystemExit('no script with four speaking parts in the bundle')
    return sorted(rows, key=lambda s: (len(s['lines']), s['id']))[0]


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def main():
    shots = arg('--shots', None)
    if shots:
        os.makedirs(shots, exist_ok=True)
    widths = [int(x) for x in arg('--widths', ','.join(map(str, WIDTHS))).split(',')]
    themes = arg('--themes', 'light,dark').split(',')
    script = pick_script()
    part = lambda l: 'role:' + (l.get('role') or '') if l['kind'] == 'speech' else 'directions' if l['kind'] == 'direction' else 'sound'
    speech = [l for l in script['lines'] if l['kind'] == 'speech']
    roles = []
    for l in speech:
        if part(l) not in roles:
            roles.append(part(l))
    names = ['Lucy', 'Tom', 'Ana', 'Ben', 'Mia', 'Sam'] + [f'Pupil {i}' for i in range(7, 25)]
    seats = [{'id': f'S{i + 1}', 'label': n, 'claimed': i < 2, 'claimed_at': None} for i, n in enumerate(names)]
    first = lambda role: next(l for l in speech if part(l) == role)
    count = lambda role: len([l for l in speech if part(l) == role])
    take = lambda tid, l, seat: {'id': tid, 'lineID': l['id'], 'part': part(l), 'file': f'{tid}.wav', 'created': 1766000000000, 'frames': 4800,
                                 'sampleRate': 48000, 'capture': 'studio', 'seat': seat}
    assignments = [{'part': roles[0], 'seat': 'S1'}, {'part': roles[1], 'seat': 'S2'}]
    base_rec = {'scriptID': script['id'], 'scriptRevision': script['revision'], 'title': script['title'], 'class_id': 'C1', 'director': 'teacher',
                'parts': {}, 'reviews': {}, 'members': [], 'next': None, 'uploads': True, 'assignments': assignments}
    other = take('T2', first(roles[1]), 'S2')
    whole = [take(f'W{i}', l, 'S1') for i, l in enumerate(speech)]
    seat_rows = lambda done: [{'id': f'S{i + 1}', 'label': names[i], 'parts': [{'part': roles[i], 'lines': count(roles[i]), 'recorded': count(roles[i]) if done else 1, 'approved': count(roles[i]) if done else 0, 'again': 0}]} for i in range(2)]
    klass = {'id': 'C1', 'name': 'Room 7', 'code': CLASS_CODE, 'under13': False, 'school_consent': False, 'ends_on': '2027-07-31', 'deletes_on': None, 'members': [], 'seats': seats}
    data = {
        'opened': OPENED, 'wavBytes': WAV_BYTES, 'klass': klass,
        'young': {**klass, 'id': 'C2', 'name': 'Room 2', 'code': 'WXYZ6789', 'under13': True, 'access': 'card', 'seats': []},
        'cards': {**klass, 'id': 'C3', 'name': 'Room 9', 'code': CARD_CODE, 'access': 'card',
                  'seats': [{'id': f'K{i + 1}', 'label': n, 'claimed': False, 'claimed_at': None, 'pin': True} for i, n in enumerate(CARD_NAMES)]},
        'pins': {f'K{i + 1}': p for i, p in enumerate(CARD_PINS)}, 'newPin': '5150',
        'take': take('T1', first(roles[0]), 'S1'),
        'p1': {**base_rec, 'id': 'P1', 'takes': [other], 'chosen': {other['lineID']: 'T2'}},
        'p2': {**base_rec, 'id': 'P2', 'title': script['title'] + ' (Period 2)', 'takes': whole, 'chosen': {t['lineID']: t['id'] for t in whole},
               'reviews': {t['id']: {'state': 'approved', 'note': ''} for t in whole}},
        'progress': [{'id': 'P1', 'title': script['title'], 'seats': seat_rows(False)}, {'id': 'P2', 'title': script['title'] + ' (Period 2)', 'seats': seat_rows(True)}],
    }
    stub = STUB.replace('__F__', json.dumps(data))
    work = scratch.temp_dir(prefix='fit-class-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'catalog', 'docs', 'worker', 'windows'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    os.symlink(BUNDLE, os.path.join(work, 'castable.json'))
    html = open(os.path.join(ROOT, 'index.html')).read().replace('<head>', '<head><meta name="ed-data" content="' + web_fixture.base() + '">', 1)
    open(os.path.join(work, 'index.html'), 'w').write(html)
    srv_code = ("import sys,http.server,functools\n"
                "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work)
    base = f'http://127.0.0.1:{port}'
    print(f'script {script["id"]} ({len(script["lines"])} lines, {len(speech)} spoken)')
    problems = []

    def run(w, dark):
        tag = f'{w} {"dark" if dark else "light"}'
        h = 900 if w > 600 else 760
        profile = scratch.temp_dir(prefix='fit-class-chrome-')
        proc = None
        try:
            proc, ws = web_run._launch(profile)
            cdp = web_run.CDP(ws)
            cdp.call('Page.enable')
            cdp.call('Page.addScriptToEvaluateOnNewDocument', {'source': stub})
            size = lambda height: cdp.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': height, 'deviceScaleFactor': 1, 'mobile': w < 600})
            size(h)
            cdp.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            ev = lambda js, aw=False: cdp.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': aw, 'userGesture': True}, timeout=30).get('result', {}).get('value')
            settle = lambda: ev("document.fonts.ready.then(() => new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 250)))", True)

            def bad(msg):
                problems.append(f'{tag}: {msg}')

            def shot(name):
                settle()
                for b in json.loads(ev(FIT)):
                    bad(f'{name}: {b}')
                # The frame is the whole page: grow the viewport by what <main> scrolls.
                extra = ev("(() => { const m = document.querySelector('main'); return m ? m.scrollHeight - m.clientHeight : 0; })()") or 0
                if extra > 0 and not ev("!!document.querySelector('dialog[open]')"):
                    size(min(h + extra, 6000))
                    settle()
                png = base64.b64decode(cdp.call('Page.captureScreenshot', {'format': 'png'}, timeout=30)['data'])
                open(os.path.join(shots or work, f'class-{name}-{"dark" if dark else "light"}-{w}.png'), 'wb').write(png)
                size(h)

            def wait(js, what, secs=25):
                t0 = time.time()
                while not ev(f"!!({js})"):
                    if time.time() - t0 > secs:
                        bad(f'{what} never appeared (page errors: {ev("JSON.stringify(window.__errors)")}; state: {web_fit_ports.page_state(ev)})'); shot('timeout'); return False
                    time.sleep(0.2)
                return True

            def go(q):
                cdp.call('Page.navigate', {'url': f'{base}/{q}'}, timeout=30)

            def press(text, within='document'):
                return ev(f"(() => {{ const b = [...{within}.querySelectorAll('button, a.btn')].find(x => x.textContent.trim() === {json.dumps(text)} && !x.disabled && x.getClientRects().length); if (!b) return false; b.click(); return true; }})()")

            has = lambda text, within="document.getElementById('class-body')": f"[...{within}.querySelectorAll('button, a.btn')].some(b => b.textContent.trim() === {json.dumps(text)} && b.getClientRects().length)"
            above = "(() => { const c = document.getElementById('classes-h'), g = document.querySelector('#view-record .pl-scene'); return !!c && !!g && !!(c.compareDocumentPosition(g) & 4) && c.getBoundingClientRect().top < g.getBoundingClientRect().top; })()"
            tap = "(() => { const b = document.getElementById('record-class'); if (!b || !b.getClientRects().length) return false; b.click(); return true; })()"

            # ---- Record, signed out: Make a class is in the head, no empty Classes heading (W05) ----
            go('?view=record&mute=1')
            if not wait("document.querySelector('#view-record .pl-facets')", "Record's plays"): return
            settle()
            if ev("!!document.getElementById('classes-h')"): bad('signed out, a Classes heading stands over nothing')
            shot('record-signed-out')
            if not ev(tap): bad('signed out, Record has no Make a class')
            elif wait("[...document.querySelectorAll('dialog[open]')].some(d => d.textContent.includes('Classes need an account.'))", 'the sign-in sheet with its reason', 8):
                shot('record-sign-in')
            ev("document.querySelectorAll('dialog[open]').forEach(d => d.close())")

            # ---- Record, signed in ----
            ev("API.account.signIn('google', 'id-token', 'nonce').then(() => true)", True)
            wait("document.getElementById('classes-h')", 'the taught classes after signing in, with no reload', 10)
            go('?view=record&mute=1')
            if not wait("document.getElementById('classes-h') && document.querySelector('#view-record .pl-scene')", 'the taught classes, signed in'): return
            if not ev(above): bad("signed in, Classes is not above Today's Scene")
            shot('record')
            ev(tap)
            if wait("document.querySelector('dialog.mk-class[open] .class-form input')", 'the Make a class dialog', 8):
                shot('record-make-class')
                ev("(() => { const f = document.querySelector('dialog.mk-class .class-form'); f.querySelector('input[type=text]').value = 'Room 9'; f.requestSubmit(); })()")
                wait("location.search.startsWith('?class=C9') && !document.querySelector('dialog[open]')", 'the new class, opened', 8)

            # ---- The class page: the order of the period, the cards, a take arriving ----
            go('?class=C1&mute=1')
            if not wait("[...document.querySelectorAll('#class-body .cl-review-row .cl-review-acts button')].some(b => b.textContent.trim() === 'Play')", 'the take that passed through, with Play'): return
            wait("document.querySelector('#class-body .cl-play[data-production=\"P2\"][data-whole=\"1\"]')", 'the play with every line in, known whole', 8)
            f = json.loads(ev(PAGE))
            if None in f['order'] or f['order'] != sorted(f['order']):
                bad(f'the page is not in the order share card, Now, plays, Review, Seats, Class: {f["order"]}')
            if f['modes'] != ['read', 'rehearse', 'record']: bad(f'Mode offers {f["modes"]}')
            if not f['p1'] or f['p1']['acts'] != ['Cast', 'Open']: bad(f'a play still being recorded offers {f["p1"] and f["p1"]["acts"]}, not Cast and Open')
            if not f['p2'] or f['p2']['acts'] != ['Listen through', 'Cast', 'Open']: bad(f'the play with every line in offers {f["p2"] and f["p2"]["acts"]}, not Listen through first')
            if f['p1'] and f['p1']['prog'] != 2: bad(f'progress by seat shows {f["p1"]["prog"]} rows, not 2')
            if not f['other'] or f['other']['words'] != 'On another device' or f['other']['live']:
                bad(f'a take this device does not hold: {f["other"]}')
            shot('class')
            # The projector view (WK-09): the share card offers Show on screen, and in full screen the code is as large as the window.
            if ev("document.fullscreenEnabled"):
                if not ev("!!document.querySelector('#class-body .sc-screen')"): bad('the class code card does not offer Show on screen (WK-09)')
                else:
                    ev("document.querySelector('#class-body .sc-screen').click()")
                    entered = False
                    for _ in range(15):
                        if ev('!!document.fullscreenElement'): entered = True; break
                        time.sleep(0.2)
                    if entered:
                        size_of = json.loads(ev("JSON.stringify((() => { const q = document.fullscreenElement.querySelector('.qr').getBoundingClientRect(), c = document.fullscreenElement.querySelector('.sc-code').getBoundingClientRect(); return { qr: Math.round(q.width), code: Math.round(c.height), vw: innerWidth, vh: innerHeight }; })())"))
                        if size_of['qr'] < min(size_of['vw'], size_of['vh']) * 0.4: bad(f'in full screen the QR code is {size_of["qr"]} px in a {size_of["vw"]} by {size_of["vh"]} window')
                        ev("document.exitFullscreen()")
                    else: print('  (full screen did not open in this headless Chrome: the scaling is not measured)')
            else: print('  (no full screen in this headless Chrome: Show on screen is not asserted)')

            # ---- The reload (W03): what was received is still here and plays ----
            go('?class=C1&mute=1')
            if not wait("document.querySelector('#class-body .cl-review-row')", 'the review after a reload'): return
            if wait("[...document.querySelectorAll('#class-body .cl-review-row .cl-review-acts button')].some(b => b.textContent.trim() === 'Play')", 'after a reload, Play on the take this device received (W03)', 10):
                ev("document.querySelector('#class-body [data-take=\"T1\"]').click()")
                wait("document.querySelector('#class-body [data-take=\"T1\"]').dataset.played === '1'", 'the take playing from the store', 8)
            kept = ev("PlaysUI.openStore().then(async (s) => { const p = s.findShared('P1'); const t = p && p.takes.find((x) => x.id === 'T1'); return t ? (await s.readTake(p.id, t.file)).byteLength : 0; })", True)
            if kept != WAV_BYTES: bad(f'the take this device received is {kept} bytes in its store, not {WAV_BYTES} (W03)')
            asked = [x for x in json.loads(ev('JSON.stringify(window.__worker)')) if x.endswith('/P1/takes/inbox')]
            if not asked: bad('the pickup was not held after the reload')
            shot('class-reloaded')

            # ---- One-tap notes (PLAYS-DESIGN §12.4): a tapped word, then typing, are sent as one note ----
            T1 = "document.querySelector('#class-body [data-take=\"T1\"]').closest('.cl-review-row')"
            chips = ev(f"[...{T1}.querySelectorAll('.note-chips button')].map((b) => b.textContent)")
            if chips != ['Slower', 'Faster', 'Louder', 'Softer', 'Closer', 'Farther', 'Once more']: bad(f'the note chips read {chips}')
            ev(f"(() => {{ const li = {T1}; li.querySelector('.note-chips button').click(); const n = li.querySelector('textarea'); n.value += ' on the last line'; [...li.querySelectorAll('.cl-review-acts button')].find((b) => b.textContent === 'Again').click(); }})()")
            if wait('window.__review', 'the review being sent', 8):
                sent = json.loads(ev('JSON.stringify(window.__review)'))
                if sent != {'state': 'again', 'note': 'Slower on the last line'}: bad(f'the note sent was {sent}')

            # ---- Listen through, from the card ----
            if press('Listen through', "(document.querySelector('#class-body .cl-play[data-production=\"P2\"]') || document.createElement('i'))"):
                if wait("document.querySelector('#class-body .cl-play[data-production=\"P2\"] .cl-listen .listen')", 'the listen-through on the card', 8):
                    press('Stop', "document.querySelector('#class-body .cl-listen')")

            # ---- Offline and back, with no reload (W27) ----
            go('?class=C1&mute=1')
            if not wait(has('Start a reading'), 'Start a reading'): return
            live = "[...document.querySelectorAll('#class-body button')].filter(b => ['Start a reading', 'Add', 'Change date', 'Export class', 'Delete class'].includes(b.textContent.trim()) && !b.disabled).length"
            if ev(live) != 5: bad(f'online, {ev(live)} of 5 writes are live')
            ev("Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); dispatchEvent(new Event('offline'))")
            settle()
            if ev(live) != 0: bad(f'offline, {ev(live)} writes stayed live (W27)')
            if not ev("(() => { const l = document.getElementById('cl-offline'); return !!l && !l.hidden && l.textContent === 'You are offline.'; })()"): bad('offline is not said')
            shot('class-offline')
            ev("Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true }); dispatchEvent(new Event('online'))")
            settle()
            if ev(live) != 5: bad(f'back online, only {ev(live)} of 5 writes came back without a reload (W27)')
            if ev("(() => { const l = document.getElementById('cl-offline'); return !!l && !l.hidden; })()"): bad('"You are offline." stayed after the network returned')

            # ---- A reading: the mode on the bar, Rejoin, and where Close lands (W25, W36) ----
            ev("document.querySelector('#class-body .cl-modes input[value=\"rehearse\"]').click()")
            press('Start a reading', "document.getElementById('class-body')")
            if not wait("(() => { const i = document.querySelector('.rr-bar .rr-mode input[value=\"rehearse\"]'); return !!i && i.checked && i.getClientRects().length; })()", "the room bar's Mode, showing the mode chosen"): return
            if ev("!!document.querySelector('.rr-menu-body .rd-choice')"): bad('Mode is still inside the Reading disclosure')
            if ev("!!document.querySelector('.rr-took:not([hidden])')"): bad('a rehearsal shows a table read time')
            ev("document.querySelector('.rr-bar .rr-mode input[value=\"read\"]').click()")
            wait("/^12:4\\d of about \\d+ min$/.test((document.querySelector('.rr-took:not([hidden])') || {}).textContent || '')", "the table read's time against the play's", 8)
            shot('room-time')
            ev("document.querySelector('.rr-bar .rr-mode input[value=\"rehearse\"]').click()")
            ev("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
            shot('room')
            go('?class=C1&mute=1')
            if not wait(has('Rejoin the reading'), 'Rejoin the reading'): return
            shot('class-rejoin')
            press('Rejoin the reading', "document.getElementById('class-body')")
            if not wait("document.querySelector('.rr-bar .rr-mode input')", 'the room again'): return
            ev("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
            ev("(() => { const b = [...document.querySelectorAll('button[aria-label=\"Close\"]')].find(x => !x.closest('dialog') && x.getClientRects().length); if (b) b.click(); })()")
            if not wait("location.search.startsWith('?class=C1') && " + has('Start a reading'), 'the class page after Close (W36)', 10):
                bad(f'Close landed on {ev("location.search")}'); return
            if ev(has('Rejoin the reading')): bad('Rejoin is offered for a reading this tab left')

            # ---- Under 13: the approval button says what it does (W38) ----
            go('?class=C2&mute=1')
            if not wait(has('Confirm approval'), 'Confirm approval', 10): return
            if ev("!!document.getElementById('cl-way')"): bad('an under-13 class offers a way in other than seat cards')
            shot('class-under13')

            # ---- Seat cards (PLAYS-DESIGN 12.4, H7): Print seat cards, 8 to a page; New PIN; the way in ----
            go('?class=C1&mute=1')
            if not wait(has('Start a reading'), 'the Code and name class'): return
            if ev(has('Print seat cards')) or ev(has('New PIN')): bad('a Code and name class offers seat cards')
            if ev("(document.getElementById('cl-way') || {}).value") != 'name': bad('the Code and name class does not say so in Way in')
            go('?class=C3&mute=1')
            if not wait(has('Print seat cards'), 'Print seat cards on a Seat cards class'): return
            n_pin = ev("[...document.querySelectorAll('#cl-seats .cl-new-pin')].length")
            if n_pin != len(CARD_NAMES): bad(f'{n_pin} seats offer New PIN, not {len(CARD_NAMES)}')
            if ev("(document.getElementById('cl-way') || {}).value") != 'card': bad('the Seat cards class does not say so in Way in')
            if not ev(has('New code')): bad('the Class section has no New code')
            shot('class-cards')
            press('Print seat cards', "document.getElementById('class-body')")
            if not wait(f"document.querySelectorAll('#seat-cards .seat-card').length === {len(CARD_NAMES)}", 'the seat cards page'): return
            cards = json.loads(ev("""JSON.stringify((() => { const p = document.getElementById('seat-cards');
              return { sheets: [...p.querySelectorAll('.cards-sheet')].map((s) => s.children.length),
                cards: [...p.querySelectorAll('.seat-card')].map((c) => ({ name: c.querySelector('.seat-card-name').textContent, pin: c.querySelector('.seat-card-pin').textContent,
                  klass: c.querySelector('.seat-card-class').textContent, where: c.querySelector('.seat-card-where').textContent, code: c.querySelector('.seat-card-code').textContent,
                  link: (c.querySelector('svg.qr') || { dataset: {} }).dataset.link, qr: Math.round((c.querySelector('svg.qr') || { getBoundingClientRect: () => ({ width: 0 }) }).getBoundingClientRect().width),
                  inside: c.getBoundingClientRect().right <= innerWidth + 0.5 })), covers: document.activeElement === p }; })())"""))
            if cards['sheets'] != [8, 2]: bad(f'the cards are in pages of {cards["sheets"]}, not 8 and 2')
            want = [{'name': n, 'pin': p} for n, p in zip(CARD_NAMES, CARD_PINS)]
            if [{'name': c['name'], 'pin': c['pin']} for c in cards['cards']] != want: bad(f'the cards do not carry each seat and its PIN: {cards["cards"][:2]}')
            for c in cards['cards']:
                if c['klass'] != 'Room 9' or c['where'] != f'127.0.0.1:{port}/parts' or c['code'] != 'CARD 2345' or c['link'] != f'{base}/parts#class={CARD_CODE}' or c['qr'] < 80 or not c['inside']:
                    bad(f'a card is missing its class, address, code or QR code: {c}'); break
            # The frame is the whole card page.
            settle()
            for b in json.loads(ev(FIT)): bad(f'cards: {b}')
            extra = ev("(() => { const p = document.getElementById('seat-cards'); return p.scrollHeight - p.clientHeight; })()") or 0
            size(min(h + extra, 6000)); settle()
            open(os.path.join(shots or work, f'class-cards-page-{"dark" if dark else "light"}-{w}.png'), 'wb').write(base64.b64decode(cdp.call('Page.captureScreenshot', {'format': 'png'}, timeout=30)['data']))
            size(h)
            # Printed: only the cards, two across and four down, on A4 and on Letter.
            cdp.call('Emulation.setEmulatedMedia', {'media': 'print', 'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            pr = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#seat-cards .cards-sheet'), c = document.querySelector('#seat-cards .seat-card');
              return { bar: getComputedStyle(document.querySelector('#seat-cards .cards-bar')).display, main: (document.querySelector('main') || document.body.firstElementChild).getClientRects().length ? 'shown' : 'none',
                cols: getComputedStyle(s).gridTemplateColumns.split(' ').length, ground: getComputedStyle(c).backgroundColor, ink: getComputedStyle(c.querySelector('.seat-card-pin')).color }; })())"""))
            if pr['bar'] != 'none' or pr['main'] != 'none' or pr['cols'] != 2: bad(f'printed, the page is not the cards alone, two across: {pr}')
            if pr['ground'] != 'rgb(255, 255, 255)' or pr['ink'] != 'rgb(0, 0, 0)': bad(f'printed, a card is not black on white: {pr}')
            for paper, (pw, ph) in (('a4', (8.27, 11.69)), ('letter', (8.5, 11.0))):
                pdf = base64.b64decode(cdp.call('Page.printToPDF', {'paperWidth': pw, 'paperHeight': ph, 'printBackground': True, 'marginTop': 0, 'marginBottom': 0, 'marginLeft': 0, 'marginRight': 0}, timeout=60)['data'])
                pages = len(re.findall(rb'/Type\s*/Page[^s]', pdf))
                if pages != 2: bad(f'{len(CARD_NAMES)} cards print on {pages} {paper} pages, not 2')
                if shots and w == widths[0] and not dark:
                    open(os.path.join(shots, f'class-cards-{paper}.pdf'), 'wb').write(pdf)
            cdp.call('Emulation.setEmulatedMedia', {'media': '', 'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            press('Done', "document.getElementById('seat-cards')")
            if not wait("!document.getElementById('seat-cards') && !document.documentElement.classList.contains('cards-open') && " + has('Print seat cards'), 'the class page after Done', 10): return
            ev("[...document.querySelectorAll('#cl-seats .cast-row')].find((r) => r.textContent.includes('Noah')).querySelector('.cl-new-pin').click()")
            if not wait("document.querySelectorAll('#seat-cards .seat-card').length === 1", 'the one card after New PIN'): return
            one = ev("[...document.querySelectorAll('#seat-cards .seat-card p')].map((p) => p.textContent).slice(0, 3).join('|')")
            if one != 'Room 9|Noah|5150': bad(f'New PIN printed {one!r}, not Noah and the new PIN')
            shot('cards-new-pin')
            press('Done', "document.getElementById('seat-cards')")

            # ---- Library, Making: a class waiting on the school says so whole; a class is told apart by its code (G07, WK-22) ----
            go('?view=library&side=make&mute=1')
            if wait("document.querySelector('[aria-labelledby=lib-classes-h] .lib-line-warn')", 'the warning row in Library > Classes', 10):
                warn = json.loads(ev("""JSON.stringify((() => { const v = document.querySelector('[aria-labelledby=lib-classes-h] .lib-line-warn .lib-value'); const l = document.querySelector('[aria-labelledby=lib-classes-h] .lib-line-warn .lib-label');
                  const code = [...document.querySelectorAll('[aria-labelledby=lib-classes-h] .lib-line:not(.lib-line-warn) .lib-value')].map(x => x.textContent); return { text: v.textContent, cut: v.scrollWidth > v.clientWidth + 1, labelCut: l.scrollWidth > l.clientWidth + 1, code }; })())"""))
                if warn['cut'] or warn['labelCut']: bad(f'a warning in Library > Classes is cut with an ellipsis: {warn}')
                if warn['code'] != ['ABCD 2345']: bad(f'a class row does not show its code (WK-22): {warn["code"]}')
                shot('library-classes')

            # ---- The casting board: names that outnumber the parts are said before Save, and Share lines gives each one some (WK-01) ----
            go('?class=C1&cast=P1&mute=1')
            if not wait("document.querySelector('.cb-chip')", 'the casting board'): return
            names_n = ev("document.querySelectorAll('.cb-chip').length")
            if not wait("document.querySelector('.cb-none') && !document.querySelector('.cb-none').hidden", 'the line that says some names have no lines'): return
            first_line = ev("document.querySelector('.cb-none').textContent")
            if not re.fullmatch(r'\d+ names have no lines\.', first_line or ''): bad(f'the board says {first_line!r} of names with no lines')
            press('Fill evenly')
            settle()
            empty = lambda: ev("[...document.querySelectorAll('.cb-chip')].filter(c => /^0 lines/.test(c.querySelector('.caption').textContent.trim())).length")
            before = empty()
            if before == 0: bad('the board has no name with no lines to share across; the check is blind')
            if not ev("[...document.querySelectorAll('.cb-tools button')].some(b => b.textContent.trim() === 'Share lines' && !b.hidden)"): bad('Fill evenly left names with nothing and the board offers no Share lines')
            shot('board-fill')
            press('Share lines', "document.querySelector('.cb-tools')")
            settle()
            after = empty()
            want = max(0, names_n - len(speech))
            if after != want: bad(f'after Share lines {after} names still have no lines, want {want}')
            if after == 0 and not ev("document.querySelector('.cb-none').hidden"): bad('every name has lines and the board still says some do not')
            shot('board-shared')

            # ---- Your parts, no seat: the names come with a focus, a taken name says so in place (WK-02, WK-04) ----
            sess = "sessionStorage.removeItem('ed.seats'); ReadUI.holdClass(null);"
            ev(f"PlaysUI.openStore().then(async (s) => {{ for (const p of s.productions.slice()) {{ await s.unshare(p.id).catch(() => {{}}); await s.delete(p.id); }} {sess} return true; }})", True)
            go('?read-room=parts&mute=1')
            if not wait("document.querySelector('#readroom-body .class-code-input')", 'the class code field'): return
            ev(f"(() => {{ const i = document.querySelector('#readroom-body .class-code-input'); i.value = {json.dumps(CLASS_CODE)}; i.form.requestSubmit(); }})()")
            if not wait("document.querySelectorAll('#readroom-body .rr-name').length > 10", "the class's names"): return
            if not ev("!!document.activeElement.closest && !!document.activeElement.closest('.rr-names')"): bad(f'after the code, focus fell to {ev("document.activeElement.tagName")} (WK-04)')
            if ev("document.querySelectorAll('.rr-name[aria-disabled=true]').length") != 2: bad('the two names held on other devices are not marked')
            ev("[...document.querySelectorAll('.rr-name')].find(b => b.firstChild.textContent === 'Tom').click()")
            if not wait("[...document.querySelectorAll('.rr-name-said')].some(n => !n.hidden)", 'the sentence under a taken name', 5): return
            said = json.loads(ev("""JSON.stringify((() => { const n = [...document.querySelectorAll('.rr-name-said')].find(x => !x.hidden); const b = n.previousElementSibling; const r = n.getBoundingClientRect();
              return { text: n.textContent, sameItem: n.parentElement === b.parentElement, below: r.top >= b.getBoundingClientRect().bottom - 1, name: b.firstChild.textContent, shown: r.top < innerHeight }; })())"""))
            if said['name'] != 'Tom' or not said['sameItem'] or not said['below'] or not said['shown']: bad(f'a taken name has no sentence under it, in view: {said}')
            if 'Someone is already in on another device.' not in said['text'] or 'free' not in said['text']: bad(f'the taken name says {said["text"]!r}, not that a teacher can free it')
            shot('parts-taken')

            # ---- Your parts on a shared device (W20) ----
            ev(f"PlaysUI.openStore().then(async (s) => {{ const l = await s.create(await API.playScript({json.dumps(script['id'])})); await s.setShare(l.id, {{ pid: 'PX', seat: {{ key: 'seat-S1', class_id: 'C1', label: 'Lucy' }}, assignments: [] }}); sessionStorage.removeItem('ed.seats'); return true; }})", True)
            go('?read-room=parts&mute=1')
            if not wait("[...document.querySelectorAll('#readroom-body .rr-name')].some(b => b.textContent.trim() === 'Lucy') || document.querySelector('#readroom-body .block')", 'Your parts'): return
            if ev("!!document.querySelector('#readroom-body .block')"): bad("a stored seat's parts are shown before anyone says who is here (W20)"); return
            if not ev(has('Not you', "document.getElementById('readroom-body')")): bad('no Not you where the name is asked')
            shot('parts-who')
            press('Lucy', "document.getElementById('readroom-body')")
            if not wait("(document.querySelector('#readroom-body .parts-head .section-header') || {}).textContent === 'Lucy · Room 7'", "the seat's block, headed by the name"): return
            if not ev(has('Not you', "document.querySelector('#readroom-body .parts-head')")): bad('the seat block has no Not you')
            # A seat holds what the teacher cast: no Take part, Put down or Leave silent, and no retired button (PLAYS-DESIGN 2.13 rule 1).
            moves = ev("['Take part', 'Put down', 'Leave silent', 'Open part', 'Done with this part'].filter(t => [...document.querySelectorAll('#readroom-body button, #readroom-body a')].some(b => b.textContent.trim() === t)).join()")
            if moves: bad(f'a seat is offered a move that is the teacher\'s: {moves}')
            shot('parts')
            press('Not you', "document.querySelector('#readroom-body .parts-head')")
            if not wait("document.querySelector('#readroom-body .class-code-input')", 'the class code, after Not you'): return
            if ev("PlaysUI.openStore().then((s) => PartsUI.seatKeys(s).length)", True) != 0: bad('Not you left the seat on the device')
            # ---- Shared devices (Decision 099): sign-out asks Keep or Clear; Clear this device wipes the last student's work ----
            go('?view=library&mute=1')
            if not wait("[...document.querySelectorAll('#export-row button')].some(b => b.textContent.trim() === 'Clear this device')", 'Clear this device in the Library foot'): return
            ev("AccountUI.openSheet(); true")
            if wait("[...document.querySelectorAll('dialog[open] button')].some(b => b.textContent.trim() === 'Sign out')", 'the account sheet', 6):
                ev("[...document.querySelectorAll('dialog[open] button')].find(b => b.textContent.trim() === 'Sign out').click()")
                if wait("document.querySelector('#signout-h')", 'the sign-out question', 4):
                    asks = ev("[...document.querySelectorAll('#signout-h ~ .actions button')].map(b => b.textContent.trim()).join()")
                    if asks != 'Keep on this device,Clear this device,Cancel': bad(f'sign-out offers {asks!r}, want Keep on this device, Clear this device, Cancel')
                    shot('sign-out')
                    ev("[...document.querySelectorAll('#signout-h ~ .actions button')].find(b => b.textContent.trim() === 'Cancel').click()")
                ev("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
            if not ev("API.account.signedIn()"): bad('Cancel at the sign-out question signed the person out')
            ev(f"PlaysUI.openStore().then(async (s) => {{ await s.create(await API.playScript({json.dumps(script['id'])})); localStorage.setItem('ed.marks.fit-x', JSON.stringify({{ script: 'fit-x', marks: [] }})); window.confirm = () => true; return true; }})", True)
            if ev("PlaysUI.openStore().then((s) => s.productions.length)", True) < 1: bad('the harness made no ear drama to clear')
            # ---- My work on this device (H7): the place lists what is kept, Delete removes one, Clear this device names the counts ----
            ev("PlaysUI.openStore().then(async (s) => { const p = s.production(s.productions[0].id); p.takes.push({ id: 'T1', lineID: 'L1', file: 'T1.wav' }); await s.save(p); await s.backend.put(p.id + '/takes/T1.wav', new ArrayBuffer(3000)); return true; })", True)
            ev(f"PlaysUI.openStore().then(async (s) => {{ const x = await s.create(await API.playScript({json.dumps(script['id'])})); x.takes.push({{ id: 'T2', lineID: 'L1', file: 'T2.wav' }}); await s.save(x); return true; }})", True)
            go('?view=library&side=make&mute=1')
            if wait("[...document.querySelectorAll('#library-body .lib-line')].some(a => /On this device/.test(a.textContent))", 'the On this device line on Making', 12):
                ev("[...document.querySelectorAll('#library-body .lib-line')].find(a => /On this device/.test(a.textContent)).click()")
                if wait("document.querySelector('#library-body .device-row')", 'the On this device list', 12):
                    row = ev("document.querySelector('#library-body .device-row').textContent")
                    if not re.search(r'Ear drama .*· \d+(\.\d)? ?(B|KB|MB)', row or ''): bad(f'a row does not name its kind and size: {row!r}')
                    if not ev("[...document.querySelectorAll('#library-body .device-row button')].every(b => b.textContent.trim() === 'Delete')"): bad('a row action is not Delete')
                    shot('on-this-device')
                    n = ev("document.querySelectorAll('#library-body .device-row').length")
                    ev("sessionStorage.removeItem('fit.asked'); window.confirm = (t) => { sessionStorage.setItem('fit.asked', (sessionStorage.getItem('fit.asked') || '') + '|' + t); return true; }; true")
                    press('Delete', "document.getElementById('library-body')")
                    wait(f"document.querySelectorAll('#library-body .device-row').length === {n - 1} || document.querySelector('#library-body .state')", 'the row gone after Delete', 8)
                    if 'Delete' not in (ev("sessionStorage.getItem('fit.asked')") or ''): bad('Delete did not ask first')
            go('?view=library&mute=1')
            wait("[...document.querySelectorAll('#export-row button')].some(b => b.textContent.trim() === 'Clear this device')", 'the foot after the device place')
            ev("document.querySelectorAll('#export-row').forEach(r => { let d = r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }); true")
            settle()
            shot('library-foot')
            ev("document.querySelectorAll('#export-row details').forEach(d => { d.open = true; }); true")
            # Export my data and History (CSV) work, say Preparing while they do, and the CSV needs no sounds (G04).
            ev("window.__saved = []; DataExport.save = (n, t, x) => window.__saved.push([n, t, x.length]); true")
            for label, kind in (('Everything', 'application/json'), ('History (CSV)', 'text/csv')):
                press(label, "document.getElementById('export-row')")
                if not wait("window.__saved.some(x => x[1] === " + json.dumps(kind) + ")", f'{label} writing its file', 10): break
                if ev("!!document.querySelector('#export-row [aria-busy]') || !!document.querySelector('#export-row .refusal:not([hidden])')"): bad(f'{label}: the button is still busy or a failure is shown')
            go('?view=library&mute=1')
            wait("[...document.querySelectorAll('#export-row button')].some(b => b.textContent.trim() === 'Clear this device')", 'the foot again')
            ev("document.querySelectorAll('#export-row').forEach(r => { let d = r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }); sessionStorage.removeItem('fit.asked'); window.confirm = (t) => { sessionStorage.setItem('fit.asked', (sessionStorage.getItem('fit.asked') || '') + '|' + t); return true; }; true")
            press('Clear this device', "document.getElementById('export-row')")
            time.sleep(3)
            if not re.search(r'Clear this device\? .*ear drama', ev("sessionStorage.getItem('fit.asked')") or ''): bad('Clear this device did not name the counts')
            if not wait("document.readyState === 'complete' && !localStorage.getItem('ed.marks.fit-x')", 'the marks gone after Clear this device', 10): return
            time.sleep(1.5)
            left = ev("PlaysUI.openStore().then((s) => s.productions.length)", True)
            if left != 0: bad(f'Clear this device left {left} ear dramas')
            errs = json.loads(ev('JSON.stringify(window.__errors)'))
            if errs: bad(f'page errors: {errs}')
        except Exception as e:  # a blind instrument says so
            problems.append(f'{tag}: harness error {e!r}')
        finally:
            if proc:
                web_run._kill(proc)
            shutil.rmtree(profile, ignore_errors=True)

    try:
        for theme in themes:
            for w in widths:
                n = len(problems)
                run(w, theme == 'dark')
                print(('FAIL ' if len(problems) > n else 'ok   ') + f'{w} {theme} {problems[n:] or ""}')
    finally:
        srv.terminate()
        shutil.rmtree(work, ignore_errors=True)
    print(f'{"FAIL" if problems else "PASS"}: {len(problems)} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
