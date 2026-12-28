#!/usr/bin/env python3
"""Fit gate and frames for Join and the share card (WEB-DESIGN 4.15 item 0, 4.17 items 0 and 9, 4.18, 4.19;
PLAYS-DESIGN 12.1 rules 2 and 2a; the December 2026 audit's W01, W02, W06, W22), light and dark, at 375 and
1440 px by default, in headless Chrome over the DevTools protocol (tools/web_run.py's launcher). Muted; no
microphone; nothing plays.

The Worker is a stub inside the page (fetch is answered from fixtures; no request reaches the deployed
Worker): two read rooms that already exist (an adult's and a class's), rooms this page opens, one class
with six names, one class production. The catalog reads are live; the play is picked from the bundled
castable scripts, never named.

What it presses and asserts, per width and theme:
  Record     Join with a code is a button in Record's head, at least 44 by 44, and no text field stands above
             Today's Scene; with a seat held, Your parts is Yours' first row and carries no name.
  the Join   the page `?read-room=` (the `/read` a share card names) says what a reading and a class are
  page       before one field labeled Code, which has focus; a string that is no code, a reading code nobody
             opened and a class code nobody has are each refused there with one sentence; a reading's code
             typed in lower case with a space reaches that reading's join page.
  a class    a class room's link (`#class=`) on a device with no seat shows the class's names with no press
             and no second code, and the code leaves the address; a class code typed at Record does too.
  the leader Read together on a play: the Here sheet opens by itself with the share card (the address, the
             code, a QR code of the room's link, Share link); "1 here" opens it again; a reload does not.
  the screen the shared screen's corner carries the address, the code and the QR code.
  the class  Show code is the card for `/parts`; the casting board's first Save opens it; a class reading's
             card carries the class code in its link.
Every QR code is square, at least 80 px, black on white, inside the window; when `zbarimg` is on the PATH
each frame with one is decoded and must read the link (without it the run says the frames were not decoded).
No page scrolls sideways and no button wraps.

    python3 tools/web_fit_join.py                       # exit 1 on any problem
    python3 tools/web_fit_join.py --shots DIR           # also write a PNG per frame
    python3 tools/web_fit_join.py --widths 375,1440 --themes light

  seat cards a Seat cards class's code (typed, or a card's link) shows the PIN field and no name; a short PIN, a
             wrong PIN, a closed door and offline each have their sentence; the right PIN heads the seat with its own
             name and Not you; the link asks for no class code (H7).
Seen to fail (2026-12-18) on the code before the change: "375 light: the Join field never appeared".
"""
import base64, json, os, shutil, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fixture, web_run  # noqa: E402
import web_fit_ports  # noqa: E402

WIDTHS = (375, 1440)
BUNDLE = os.path.join(ROOT, 'catalog', 'plays', 'castable-scripts.json')
ADULT, CLASSROOM, OPENED = 'AD47KT', 'C4S5RM', ['7K3M9Q', '9T4N8R', '2W6P3D', '5H8J4F']
CLASS_CODE = 'ABCD2345'
CARD_CODE = 'CARD2345'

STUB = r"""(() => {
  const F = __F__;
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason && (e.reason.message || e.reason.code) || e.reason)));
  window.__worker = [];
  const orig = window.fetch.bind(window);
  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } }));
  const later = (ms, fn) => new Promise((r) => setTimeout(() => r(fn()), ms));
  const load = () => { try { return JSON.parse(sessionStorage.getItem('fit.rooms')) || null; } catch { return null; } };
  const save = (r) => sessionStorage.setItem('fit.rooms', JSON.stringify(r));
  const seedRoom = (code, kind) => ({ code, kind, class_id: kind === 'class' ? 'C1' : null, production_id: null, mode: 'read', script_id: F.script.id, script_revision: F.script.revision,
    cast: F.cast, leader: 'm0', owner: 'm0', members: [{ id: 'm0', role: 'reader', key: 'k0' }] });
  let rooms = load();
  if (!rooms) { rooms = { [F.adult]: seedRoom(F.adult, 'adult'), [F.classroom]: seedRoom(F.classroom, 'class') }; save(rooms); }
  let made = Number(sessionStorage.getItem('fit.made') || 0);
  const snapOf = (room, me) => ({ v: 1, type: 'snapshot', code: room.code, kind: room.kind, mode: room.mode, script_id: room.script_id, script_revision: room.script_revision,
    production_id: room.production_id, class_id: room.class_id, cursor: room.cast[0].id, cursor_gen: 1, generation: 1, locked: false, ended: false, leader: room.leader,
    leader_name: null, read_open: false, waiting_for_leader: false,
    you: { id: me.id, role: me.role, seat: me.seat || null, name: null, leads: me.id === room.leader, owner: me.id === room.owner, receives: me.id === room.leader, parts: [] },
    next_mine: null, reads_now: { part: room.cast[0].part, seat: null, holder: null, members: [] },
    members: room.members.map((m) => ({ id: m.id, role: m.role, seat: m.seat || null, name: null, live: true })), receiver: room.leader, present: room.members.length,
    claims: {}, seats: room.kind === 'class' ? F.klass.seats.map((s) => ({ id: s.id, label: s.label })) : [], assignments: [], done: [], server_time: Date.now() });
  const add = (room, role, seat) => { const me = { id: `m${room.members.length}`, role, seat: seat || null, key: `k${room.code}${room.members.length}` }; room.members.push(me); save(rooms); return me; };
  const session = { user_id: 'teacher', provider: 'google', access_token: 'A', access_expires_at: Date.now() + 3600e3, refresh_token: 'R', refresh_expires_at: Date.now() + 30 * 864e5 };

  function worker(method, p, q, body, headers) {
    window.__worker.push(`${method} ${p}`);
    if (p === '/v1/auth/google' || p === '/v1/auth/refresh') return json(session);
    if (p.startsWith('/v1/sync')) return json({ history: [], follows: [], queue: null, server_time: Date.now(), next_since: Date.now() });
    if (p === '/v1/account') return json({ user_id: 'teacher', providers: ['google'], counts: { history: 0, follows: 0 } });
    if (p === '/v1/read' && method === 'POST') {
      const code = F.opened[made % F.opened.length];
      made += 1; sessionStorage.setItem('fit.made', String(made));
      const room = { code, kind: body.kind || 'adult', class_id: body.class_id || null, production_id: body.production_id || null, mode: body.mode || 'read',
        script_id: body.script_id, script_revision: body.script_revision, cast: body.cast, leader: 'm0', owner: 'm0', members: [{ id: 'm0', role: 'reader', key: `k${code}0` }] };
      rooms[code] = room; save(rooms);
      return json({ ...snapOf(room, room.members[0]), member_key: room.members[0].key, transport: 'poll' }, 201);
    }
    const m = /^\/v1\/read\/([^/]+)(?:\/(join|send))?$/.exec(p);
    if (m) {
      const room = rooms[m[1]];
      if (!room) return json({ error: 'no_such_room' }, 404);
      if (m[2] === 'join') {
        if (room.kind === 'class' && body.role !== 'screen' && !body.seat) return json({ error: 'seat_required' }, 409);
        const me = add(room, body.role || 'reader', body.seat);
        return json({ ...snapOf(room, me), member_key: me.key, transport: 'poll' });
      }
      const me = room.members.find((x) => x.key === headers['x-read-key']);
      if (!me) return json({ error: 'not_a_member' }, 401);
      if (m[2] === 'send') return json(body.type === 'leave' ? {} : snapOf(room, me));
      return q.has('gen') ? later(8000, () => new Response(JSON.stringify(snapOf(room, me)), { status: 200, headers: { 'content-type': 'application/json' } })) : json(snapOf(room, me));
    }
    if (p === '/v1/plays/consent') return json({ version: 'v1', text: '', uploads: true, publishes: false });
    if (p === '/v1/plays/classes' && method === 'GET') return json({ teaching: [{ id: 'C1', name: F.klass.name, code: F.klass.code, under13: false, school_consent: false, ends_on: F.klass.ends_on, deletes_on: null }], member_of: [] });
    if (p === '/v1/plays/classes/C1') return json(F.klass);
    if (p === '/v1/plays/classes/C1/progress') return json({ class_id: 'C1', productions: [{ id: 'P1', title: F.script.title, seats: [] }] });
    if (p === '/v1/plays/productions' && method === 'GET') return json({ productions: [] });
    if (p === '/v1/plays/productions/P1' && method === 'GET') return json(F.production);
    if (p === '/v1/plays/productions/P1/assignments' && method === 'PUT') return json({ assignments: body.assignments });
    if (p === '/v1/plays/productions/P1/takes/inbox') return later(20000, () => new Response(null, { status: 204 }));
    if (p === '/v1/plays/finished') return json({ productions: [], next_cursor: null });
    if (p === '/v1/plays/seat/join') {
      if (body.code === F.klass.code) return json({ error: 'seat_required' }, 409);
      if (body.code !== F.cards.code) return json({ error: 'class_not_found' }, 404);
      if (!/^[0-9]{4}$/.test(body.pin || '')) return json({ error: 'seat_pin_required' }, 400);
      if (body.pin === F.cards.locked) return json({ error: 'seat_pin_locked', detail: 300 }, 429);
      if (body.pin !== F.cards.pin) return json({ error: 'seat_pin_wrong' }, 403);
      return json({ seat_key: 'card-K1', seat: { id: 'K1', label: F.cards.label }, class: { id: 'C3', name: F.cards.name, under13: true } }, 201);
    }
    if (p === '/v1/plays/seat/list' && body.code === F.cards.code) return json({ error: 'joining_locked' }, 403);
    if (p === '/v1/plays/seat' && headers['x-seat-key'] === 'card-K1') return json({ seat: { id: 'K1', label: F.cards.label }, class: { id: 'C3', name: F.cards.name, under13: true }, productions: [] });
    if (p === '/v1/plays/seat/list') return body.code === F.klass.code ? json({ class: { id: 'C1', name: F.klass.name }, seats: F.klass.seats.map((s) => ({ id: s.id, label: s.label, taken: false })) }) : json({ error: 'class_not_found' }, 404);
    if (p === '/v1/plays/seat/claim') return json({ seat_key: `seat-${body.seat}`, seat: { id: body.seat }, class: { id: 'C1', name: F.klass.name, under13: false } }, 201);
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

# One share card's facts, read from the page: `sel` is the card's container.
CARD = r"""(() => {
  const box = document.querySelector(%s);
  const card = box && box.querySelector('.share-card');
  if (!card) return JSON.stringify({ missing: true });
  const qr = card.querySelector('svg.qr');
  const r = qr ? qr.getBoundingClientRect() : null;
  const share = [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Share link');
  return JSON.stringify({
    address: (card.querySelector('.sc-address') || {}).textContent, code: (card.querySelector('.sc-code') || {}).textContent,
    link: qr ? qr.dataset.link : null, share: !!share,
    qr: r ? { w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
      ground: qr.querySelector('rect').getAttribute('fill'), dark: qr.querySelector('path').getAttribute('fill') } : null,
    wide: card.scrollWidth > card.clientWidth + 1 || [...card.querySelectorAll('.sc-address, .sc-code')].some((n) => n.getBoundingClientRect().right > innerWidth + 0.5),
  });
})()"""

FIT = r"""(() => {
  const bad = [];
  const de = document.documentElement;
  if (de.scrollWidth > innerWidth) bad.push(`the page scrolls sideways: ${de.scrollWidth} > ${innerWidth}`);
  document.querySelectorAll('.btn').forEach((b) => { const r = b.getBoundingClientRect(); if (r.width && r.height > 64) bad.push('a button wraps: ' + b.textContent.trim().slice(0, 24)); });
  return JSON.stringify(bad);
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
    zbar = shutil.which('zbarimg')
    script = pick_script()
    part = lambda l: 'role:' + (l.get('role') or '') if l['kind'] == 'speech' else 'directions' if l['kind'] == 'direction' else 'sound'
    seats = [{'id': f'S{i + 1}', 'label': n, 'claimed': False, 'claimed_at': None} for i, n in enumerate(['Lucy', 'Tom', 'Ana', 'Ben', 'Mia', 'Sam'])]
    data = {
        'adult': ADULT, 'classroom': CLASSROOM, 'opened': OPENED,
        'script': {'id': script['id'], 'revision': script['revision'], 'title': script['title']},
        'cast': [{'id': l['id'], 'part': part(l)} for l in script['lines']],
        'cards': {'code': CARD_CODE, 'name': 'Room 9', 'label': 'Maya', 'pin': '0427', 'locked': '9999'},
        'klass': {'id': 'C1', 'name': 'Room 7', 'code': CLASS_CODE, 'under13': False, 'school_consent': False, 'ends_on': '2027-07-31', 'deletes_on': None, 'members': [], 'seats': seats},
        'production': {'id': 'P1', 'scriptID': script['id'], 'scriptRevision': script['revision'], 'title': script['title'], 'class_id': 'C1', 'director': 'teacher',
                       'parts': {}, 'takes': [], 'chosen': {}, 'reviews': {}, 'assignments': [], 'members': [], 'next': None, 'uploads': True},
    }
    stub = STUB.replace('__F__', json.dumps(data))
    work = scratch.temp_dir(prefix='fit-join-')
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
    host = f'127.0.0.1:{port}'
    print(f'script {script["id"]} ({len(script["lines"])} lines); QR frames {"decoded with zbarimg" if zbar else "NOT decoded: zbarimg is not installed"}')
    problems = []

    def run(w, dark):
        tag = f'{w} {"dark" if dark else "light"}'
        h = 900 if w > 600 else 760
        profile = scratch.temp_dir(prefix='fit-join-chrome-')
        proc = None
        try:
            proc, ws = web_run._launch(profile)
            cdp = web_run.CDP(ws)
            cdp.call('Page.enable')
            cdp.call('Page.addScriptToEvaluateOnNewDocument', {'source': stub})
            cdp.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': w < 600})
            cdp.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'dark' if dark else 'light'}]})
            ev = lambda js, aw=False: cdp.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': aw, 'userGesture': True}, timeout=30).get('result', {}).get('value')
            settle = lambda: ev("document.fonts.ready.then(() => new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 250)))", True)

            def bad(msg):
                problems.append(f'{tag}: {msg}')

            def shot(name, link=None):
                settle()
                for b in json.loads(ev(FIT)):
                    bad(f'{name}: {b}')
                png = base64.b64decode(cdp.call('Page.captureScreenshot', {'format': 'png'}, timeout=30)['data'])
                out = os.path.join(shots or work, f'join-{name}-{"dark" if dark else "light"}-{w}.png')
                open(out, 'wb').write(png)
                if link and zbar:
                    r = subprocess.run([zbar, '--quiet', '--raw', out], capture_output=True, text=True)
                    # The class page's own card can stand behind Show code: every code in the frame must read the one link.
                    if set(r.stdout.split()) != {link}:
                        bad(f'{name}: the QR code in the frame reads "{r.stdout.strip()}", not {link}')

            def wait(js, what, secs=25):
                t0 = time.time()
                while not ev(f"!!({js})"):
                    if time.time() - t0 > secs:
                        bad(f'{what} never appeared (page errors: {ev("JSON.stringify(window.__errors)")}; at {ev("location.search")}; calls {ev("JSON.stringify(window.__worker.slice(-4))")}; state: {web_fit_ports.page_state(ev)})'); shot('timeout'); return False
                    time.sleep(0.2)
                return True

            def go(q):
                cdp.call('Page.navigate', {'url': f'{base}/{q}'}, timeout=30)

            def press(text, within='document'):
                return ev(f"(() => {{ const b = [...{within}.querySelectorAll('button, a.btn')].find(x => x.textContent.trim() === {json.dumps(text)} && !x.disabled && x.getClientRects().length); if (!b) return false; b.click(); return true; }})()")

            def join(where, typed):
                ev(f"(() => {{ const f = document.querySelector('{where} .join-form'); f.querySelector('input').value = {json.dumps(typed)}; f.requestSubmit(); }})()")

            def card(name, sel, address, code, link, share=True, least=150):
                c = json.loads(ev(CARD % json.dumps(sel)))
                if c.get('missing'):
                    bad(f'{name}: no share card'); return
                if c['address'] != address: bad(f'{name}: the address reads "{c["address"]}", not {address}')
                if c['code'] != code: bad(f'{name}: the code reads "{c["code"]}", not {code}')
                if c['link'] != link: bad(f'{name}: the QR code carries {c["link"]}, not {link}')
                if c['share'] != share: bad(f'{name}: Share link is {"missing" if share else "on a screen nobody touches"}')
                q = c['qr']
                if not q: bad(f'{name}: no QR code'); return
                if q['w'] != q['h'] or q['w'] < least: bad(f'{name}: the QR code is {q["w"]} x {q["h"]} px')
                if not q['inside']: bad(f'{name}: the QR code is outside the window')
                if (q['ground'], q['dark']) != ('#fff', '#000'): bad(f'{name}: the QR code is {q["dark"]} on {q["ground"]}')
                if c['wide']: bad(f'{name}: the card is wider than its place')

            line = lambda where: f"(document.querySelector('{where} .join-form .refusal') || {{}}).textContent"
            seated = "[...document.querySelectorAll('#view-record .record-seat')]"

            # ---- Record: Join with a code is a button in its head, and no code field leads the page ----
            go('?view=record&mute=1')
            if not wait("document.querySelector('#view-record .pl-scene')", "Today's Scene"): return
            settle()
            box = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#view-record .pl-scene').getBoundingClientRect();
              const fields = [...document.querySelectorAll('#view-record input:not([type=checkbox])')].filter((i) => i.getClientRects().length && i.getBoundingClientRect().top < s.top);
              const b = document.getElementById('record-join'); const r = b && b.getBoundingClientRect();
              return { fields: fields.length, join: r ? { w: r.width, h: r.height, top: r.top, bottom: r.bottom, right: r.right, text: b.textContent.trim() } : null }; })())"""))
            if box['fields']: bad("a text field stands above Today's Scene")
            if not ev("(() => { const s = document.querySelector('#record-add span'); return !!s && !!s.getClientRects().length; })()"): bad('Add a script is a lone plus, with no words')
            if w < 720 and not ev("document.querySelector('#record-add').getBoundingClientRect().top > document.querySelector('#view-record .pl-scene').getBoundingClientRect().bottom"):
                bad("Add a script stands above Today's Scene on a phone")
            j = box['join']
            if not j or not j['w']: bad('Record has no Join with a code')
            else:
                title = ev("document.getElementById('record-h').getBoundingClientRect().bottom")
                if w < 720 and j['top'] >= title: bad('Join with a code has a line of its own above Today\'s Scene, not beside the title')
                if j['text'] != 'Join with a code': bad(f'the button reads "{j["text"]}", not "Join with a code"')
                if j['w'] < 44 or j['h'] < 44: bad(f'Join with a code is {j["w"]} x {j["h"]} px')
                if j['top'] < 0 or j['bottom'] > h or j['right'] > w: bad('Join with a code is not on the first screen')
            if ev(f"{seated}.length"): bad('Your parts is drawn with no seat on this device')
            shot('record')
            if not ev("(() => { const b = document.getElementById('record-join'); if (!b) return false; b.click(); return true; })()"): return

            # ---- The Join page: what a code is, then one labeled field ----
            if not wait("document.querySelector('#readroom-body .join-form input')", 'the Join page'): return
            if ev('location.search').split('&')[0] != '?read-room=': bad(f'Join with a code went to {ev("location.search")}')
            time.sleep(0.3)
            page = json.loads(ev("""JSON.stringify((() => { const i = document.querySelector('#readroom-body .join-form input'), dl = document.querySelector('#readroom-body .join-kinds');
              return { kinds: dl ? [...dl.querySelectorAll('dt')].map((n) => n.textContent) : [], before: !!dl && !!(dl.compareDocumentPosition(i) & 4),
                name: [...i.labels].map((l) => l.textContent.trim()).join(' '), shown: i.labels.length ? !!i.labels[0].getClientRects().length : false,
                placeholder: i.getAttribute('placeholder'), focused: document.activeElement === i,
                off: document.querySelector('#readroom-body .join-form button').disabled, parts: document.getElementById('readroom-body').textContent.includes('Your parts') }; })())"""))
            if page['kinds'] != ['A reading', 'A class'] or not page['before']: bad(f'the two descriptions do not come before the field: {page["kinds"]}')
            if page['name'] != 'Code' or not page['shown']: bad(f'the field is named "{page["name"]}", not a shown "Code"')
            if page['placeholder']: bad(f'the field has a placeholder: {page["placeholder"]}')
            if not page['focused']: bad('the field has no focus on opening')
            if not page['off']: bad('Join is not disabled while the field is blank')
            if page['parts']: bad('Your parts is offered with no seat on this device')
            shot('read-door')
            for typed, words in (('hello', 'That is not a code. Check it and try again.'), ('7k3 m9z', 'No reading with that code.'), ('wxyz 9876', 'No class has that code.'),
                                 ('https://example.com/read/AD47KT', 'That is not a code. Check it and try again.')):
                join('#readroom-body', typed)
                if not wait(f"{line('#readroom-body')} === {json.dumps(words)}", f'the refusal for "{typed}"', 10): return
                if ev("document.querySelector('#readroom-body .join-form input').value") != typed: bad(f'"{typed}" was not kept')
            shot('record-refused')
            ev("document.querySelector('#readroom-body .join-form input').dispatchEvent(new Event('input', { bubbles: true }))")
            if ev(line('#readroom-body')): bad('the refusal stays after an edit')
            join('#readroom-body', 'ad4 7kt')
            if not wait(f"!document.getElementById('view-readroom').hidden && (document.querySelector('#readroom-body .rr-code') || {{}}).textContent === '{ADULT[:3]} {ADULT[3:]}'", 'the join page for the typed code'): return
            if ev('location.search') != f'?read-room={ADULT}': bad(f'the typed code went to {ev("location.search")}')
            if not ev("!!document.querySelector('#readroom-body .rr-go')"): bad('the join page has no Join')
            shot('join-page')

            # ---- The door a share card names ----
            go('?read-room=&mute=1')
            if not wait("document.querySelector('#readroom-body .join-form input')", 'the Join field at /read'): return

            # ---- A class: one code, not two (W06) ----
            go(f'?read-room={CLASSROOM}&mute=1#class={CLASS_CODE}')
            if not wait("document.querySelectorAll('#readroom-body .rr-name').length === 6", "the class's names from a class room's link, with no press"): return
            if ev('location.hash'): bad(f'the class code stayed in the address: {ev("location.hash")}')
            if ev("(() => { const f = document.querySelector('#readroom-body .class-code-input'); return !!f && !!f.getClientRects().length; })()"): bad('a second code is asked for')
            shot('class-names')
            go('?read-room=&mute=1')
            if not wait("document.querySelector('#readroom-body .join-form input')", 'the Join field'): return
            join('#readroom-body', 'abcd 2345')
            if not wait("!document.getElementById('view-readroom').hidden && document.querySelectorAll('#readroom-body .rr-name').length === 6", "the class's names from a typed class code"): return
            shot('parts-names')

            # ---- A Seat cards class (PLAYS-DESIGN 12.4, H7): the code lists nothing; the PIN opens one seat, and only then its name ----
            ev("sessionStorage.removeItem('ed.seats'); ReadUI.holdClass(null); true")
            go('?read-room=&mute=1')
            if not wait("document.querySelector('#readroom-body .join-form input')", 'the Join field'): return
            join('#readroom-body', 'card 2345')
            if not wait("!document.getElementById('view-readroom').hidden && document.querySelector('#readroom-body .pin-input')", 'the PIN field from a typed card class code'): return
            alerts = "[...document.querySelectorAll('#readroom-body [role=alert]')].map((n) => n.textContent).join('|')"
            listed = ev("document.querySelectorAll('#readroom-body .rr-name').length + (document.getElementById('readroom-body').textContent.includes('Maya') ? 100 : 0)")
            if listed: bad('the code alone shows a name')
            if ev("document.querySelector('#readroom-body .pin-input').inputMode") != 'numeric': bad('the PIN field does not ask for the number pad')
            shot('cards-pin')
            def pin(typed, words, what):
                ev(f"(() => {{ const i = document.querySelector('#readroom-body .pin-input'); i.value = {json.dumps(typed)}; i.form.requestSubmit(); }})()")
                return wait(f"{alerts}.includes({json.dumps(words)})", what, 8)
            if not pin('12', 'Type the PIN on your card.', 'the sentence for a short PIN'): return
            if not pin('1234', 'No card has that PIN.', 'the sentence for a wrong PIN'): return
            if ev("document.querySelector('#readroom-body .pin-input').value"): bad('a wrong PIN stays in the field')
            if ev("document.getElementById('readroom-body').textContent.includes('Maya')"): bad('a wrong PIN shows a name')
            shot('cards-pin-wrong')
            if not pin('9999', 'Too many wrong PINs. Ask your teacher.', 'the sentence for a closed card door'): return
            ev("Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); dispatchEvent(new Event('offline')); true")
            pin('0427', 'You are offline.', 'the sentence offline')
            ev("Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true }); dispatchEvent(new Event('online')); true")
            if not pin('0427', '', 'the PIN accepted'): return
            if not wait("(document.querySelector('#readroom-body .parts-head .section-header') || {}).textContent === 'Maya · Room 9'", "the seat's own name, once the PIN is right"): return
            if not ev("[...document.querySelectorAll('#readroom-body .parts-head button')].some((b) => b.textContent.trim() === 'Not you')"): bad('the seat has no Not you')
            shot('cards-seat')
            # With a seat held, Your parts is Yours' first row on Record, and names nobody (W20).
            go('?view=record&mute=1')
            if wait("document.querySelector('#view-record .record-seat')", 'Your parts on Record with a seat held', 10):
                row = ev("(() => { const l = document.querySelector('#record-body [aria-labelledby=yours-h] li'); return l ? l.textContent : ''; })()")
                if not row.startswith('Your parts'): bad(f'the first row of Yours reads "{row}", not Your parts')
                if 'Maya' in row: bad('the Your parts row carries the name of the seat')
                shot('record-seat')
            # A class link from a seat card asks only for the PIN.
            ev("sessionStorage.removeItem('ed.seats'); ReadUI.holdClass(null); true")
            go(f'?read-room=parts&mute=1#class={CARD_CODE}')
            if not wait("document.querySelector('#readroom-body .pin-input')", "the PIN field from a seat card's link"): return
            if ev("(() => { const f = document.querySelector('#readroom-body .class-code-input'); return !!f && !!f.getClientRects().length; })()"): bad("a seat card's link asks for the class code")
            if ev('location.hash'): bad(f'the class code stayed in the address: {ev("location.hash")}')
            shot('cards-link')

            # ---- The leader: the share card opens itself, once (W02) ----
            go(f'?play={script["id"]}&mute=1')
            if not wait("[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Read together' && !b.disabled)", 'Read together'): return
            press('Read together')
            if not wait("document.querySelector('dialog.rr-people[open] .share-card svg.qr')", "the leader's share card, opened by itself"): return
            room = OPENED[0]
            link = f'{base}/read/{room}'
            card('leader', 'dialog.rr-people', f'{host}/read', f'{room[:3]} {room[3:]}', link)
            shot('leader-card', link)
            press('Done', "document.querySelector('dialog.rr-people')")
            if not wait("!document.querySelector('dialog[open]') && [...document.querySelectorAll('.rr-bar button.rr-here')].some(b => b.textContent.trim() === '1 here' && b.getClientRects().length)", '"1 here" as a button on the room bar'): return
            shot('leader-room')
            press('1 here', "document.querySelector('.rr-bar')")
            if not wait("document.querySelector('dialog.rr-people[open] .share-card')", 'the card again from "1 here"'): return
            go(f'?read-room={room}&mute=1')
            if not wait("document.querySelector('.rr-bar button.rr-here')", 'the room after a reload'): return
            time.sleep(1.0)
            if ev("!!document.querySelector('dialog[open]')"): bad('the share card opened itself a second time after a reload')

            # ---- The shared screen ----
            go(f'?read-room={room}&screen=1&mute=1')
            if not wait("[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Show here' && !b.disabled)", 'Show here'): return
            press('Show here')
            if not wait("document.querySelector('.rs .rs-corner .share-card.sc-row svg.qr')", "the screen's share card"): return
            ev("document.querySelector('.rs-foot').scrollIntoView({ block: 'end' })")  # a long line on a phone puts the foot below the fold
            card('screen', '.rs-corner', f'{host}/read', f'{room[:3]} {room[3:]}', link, share=False, least=80)
            shot('screen', link)

            # ---- The class: Show code, the board's Save, a class reading ----
            go('?view=record&mute=1')
            if not wait("typeof API !== 'undefined' && document.querySelector('#record-join')", 'the app'): return
            ev("API.account.signIn('google', 'id-token', 'nonce').then(() => true)", True)
            parts = f'{base}/parts#class={CLASS_CODE}'
            shown = f'{CLASS_CODE[:4]} {CLASS_CODE[4:]}'
            go('?class=C1&mute=1')
            if not wait("[...document.querySelectorAll('#class-body button')].some(b => b.textContent.trim() === 'Show code')", 'the class page'): return
            press('Show code', "document.getElementById('class-body')")
            if not wait("document.querySelector('dialog.cl-code-sheet[open] .share-card svg.qr')", "the class's share card"): return
            card('class-code', 'dialog.cl-code-sheet[open]', f'{host}/parts', shown, parts)
            shot('class-code', parts)
            go('?class=C1&cast=P1&mute=1')
            if not wait("[...document.querySelectorAll('#class-body button')].some(b => b.textContent.trim() === 'Fill evenly' && !b.disabled)", 'the casting board'): return
            if ev("!!document.querySelector('dialog[open]')"): bad('the board opens with a sheet in front')
            if not wait("document.querySelectorAll('#class-body .cb-part').length >= 4", "the board's parts"): return
            press('Fill evenly', "document.getElementById('class-body')")
            press('Save', "document.getElementById('class-body')")
            if not wait("document.querySelector('dialog.cl-code-sheet[open] .share-card svg.qr')", "the class's share card after the board's Save"): return
            card('board-saved', 'dialog.cl-code-sheet[open]', f'{host}/parts', shown, parts)
            shot('board-saved', parts)
            go('?class=C1&mute=1')
            if not wait("[...document.querySelectorAll('#class-body button')].some(b => b.textContent.trim() === 'Start a reading' && !b.disabled)", 'Start a reading'): return
            press('Start a reading', "document.getElementById('class-body')")
            room2 = OPENED[1]
            link2 = f'{base}/read/{room2}#class={CLASS_CODE}'
            if not wait(f"(document.querySelector('dialog.rr-people[open] svg.qr') || {{dataset: {{}}}}).dataset.link === {json.dumps(link2)}", "a class reading's card, its link carrying the class code"): return
            card('class-room', 'dialog.rr-people', f'{host}/read', f'{room2[:3]} {room2[3:]}', link2)
            shot('class-room-card', link2)
            hit = [x for x in json.loads(ev('JSON.stringify(window.__worker)')) if x.endswith('/v1/plays/classes/join')]
            if hit: bad('the account-based Join a class was called')

            # ---- Yours: two rows, then All N; a row says which part got how far (design review S10, Part 2) ----
            seeded = ev("""(async () => { const C = PlaysCore, st = PlayStore.open(); await st.load();
              for (const old of [...st.productions]) await st.delete(old.id);
              const s = (await (await fetch('/castable.json')).json()).scripts.find((x) => x.id === %s);
              const line = s.lines.find((l) => l.kind === 'speech'), part = C.linePart(line);
              for (let i = 0; i < 3; i++) { let p = await st.create(s);
                p = C.addTake(p, { id: 'fit' + i, lineID: line.id, part, file: 'fit.wav', created: 8e8 + i, frames: 4800, sampleRate: 48000, capture: 'direct', heard: {}, loudness: -16, peak: 0.5, bleed: false });
                await st.save(p); }
              return C.partTitle(part); })()""" % json.dumps(script['id']), True)
            go('?view=record&mute=1')
            rows = "document.querySelectorAll('#record-body [aria-labelledby=yours-h] li')"
            read = f"JSON.stringify([...{rows}].map((l) => l.textContent.trim()))"
            if not wait(f"{rows}.length && document.querySelector('#record-body [aria-labelledby=yours-h] .body-strong')", 'Yours with three ear dramas', 10): return
            time.sleep(0.5)
            got = json.loads(ev(read))
            made = [t for t in got if not t.startswith('Your parts')]
            if len(made) != 3 or made[-1] != 'All 3': bad(f'Yours reads {got}, not two rows then All 3')
            elif f'{seeded}, 1 of ' not in made[0]: bad(f'a row does not say how far its part got: {made[0]}')
            shot('yours')
            if ev("(() => { const a = document.querySelector('#record-body .yours-all'); if (!a) return false; a.click(); return true; })()"):
                if wait(f"[...{rows}].filter((l) => !l.textContent.startsWith('Your parts')).length === 3 && !document.querySelector('#record-body .yours-all')", 'every row behind All 3', 10):
                    if ev('location.search') != '?view=record&yours=all': bad(f'All 3 went to {ev("location.search")}')
                    head = ev("document.getElementById('record-h').textContent + '|' + [...document.querySelectorAll('#view-record .record-acts')].filter((a) => a.getClientRects().length).length")
                    if head != 'Yours|0': bad(f'the whole list is headed "{head}", not "Yours" with no buttons')
                    shot('yours-all')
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
    print(f'{"FAIL" if problems else "PASS"}: {len(problems)} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
