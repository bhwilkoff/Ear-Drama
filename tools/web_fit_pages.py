#!/usr/bin/env python3
"""Fit gate and frames for Stations, Surprise, Search and a person's page (WEB-DESIGN 4.6, 4.9, 4.13, 4.14; D3-8): light and
dark, at 320, 375, 390 and 430 px. Rows are 64 px with a 48 px window, button rows stay on one line, the page never
scrolls sideways, and no tile or head name overflows.
Reads the live catalog (network) in headless Chrome, muted; never presses Play.

    python3 tools/web_fit_pages.py              # exit 1 on any problem
    python3 tools/web_fit_pages.py --shots DIR  # also write a PNG per frame
    python3 tools/web_fit_pages.py --widths 375,1440   # only these widths (default: 320, 375, 390, 430 and each item page's own)

Negative control: delete the `.g-round` rule from css/styles.css; a person's window stops being round and the check fails.

V7 (WEB-DESIGN 6.4g, item pages wear Home's hero) adds item routes chosen from the data (the most downloaded
series with a picture and the most downloaded dated one without, that one's first dated episode, the voice
with the most episodes and a portrait and the one without, a play) at 375 and 1440 px, plus fixtures
injected over the live data: a series whose `gallery` holds two pictures (the row must draw) and one whose
holds one (it must not), an episode whose title carries an upload's `#NNN` tag, and a finished ear drama.
It fails on: an item page's head art that is a blank box (no loaded picture, no drawn label); an upload's
catalog number or identifier in an item page's h1; a recordings disclosure open on load, or copies outside
it; a pictures row with fewer than two pictures, or none where two were given. `--only PREFIX` runs only
the routes whose name starts with PREFIX.
Negative controls (each seen to fail 2026-11-19): in js/app.js heroArt return `{ node: el('span'), shape:
'label' }` for the label -> "the head art is a blank box"; drop the `API.uploadTagged` branch of the episode
title -> "raw upload title in the head" (episode-raw); give the recordings `details` `open: true` -> "the
recordings disclosure is open on load"; change `>= 2` to `>= 1` in API.galleryOf -> "a pictures row with
fewer than 2" (series-gallery1); set the g-head-hero .g-shaped width back to min(100%, 400px * a) -> "a 39 px
strip of board beside the head picture" (series-nearfill, 2026-11-24).

B25 (series-run): a stubbed history of two runs on a real show. It fails when the counted run does not list
its count, the heading or All episodes misbehaves, or an uncounted run is a button.
SEEN RED 2026-12-25: js/app.js showRun `drawList(runRows[i], '')` -> `drawList(s.episodes, '')`;
js/api.js runEpisodes `!unaired.has(e.id) && ` -> `` ("the run says 58 and lists 59").
"""
import datetime, json, os, re, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fixture, web_run  # noqa: E402
import web_fit_ports  # noqa: E402

ZONE = 'America/Denver'


def after_the_evening():
    """An instant (ISO, UTC) a minute after the fixture's recorded evening ends, for the harness's ?now= door. The day
    is web_fixture.today() (New York, where the fixture moves its dates): only that evening's episodes are recorded,
    so the browser's own zone must not pick the day (from 10 PM to midnight in Denver it picked the evening before)."""
    import datetime
    day = web_fixture.get('tonight.json')['days'][web_fixture.today()]
    last = max(datetime.datetime.fromisoformat(s['utc_end'].replace('Z', '+00:00')) for s in day['slots'])
    return (last + datetime.timedelta(minutes=1)).strftime('%Y-%m-%dT%H:%M:%SZ')


FIXTURE_PEOPLE = {'fixture:mae': 'Mae Wells', 'fixture:tail': 'Anne Quade'}


def person_fixture(pid):
    """A portrait-less person that exists only in this gate (the page reads it through the STUB, never the
    published catalog), so the monogram checks do not move with whoever the live voices list ranks first."""
    import urllib.request
    fields = web_fixture.get('manifest.json')['fields']['person']
    row = [None] * len(fields)
    row[fields.index('name')] = FIXTURE_PEOPLE[pid]
    if 'credits' in fields:
        row[fields.index('credits')] = []
    return {'person': {'id': pid, 'row': row}}


def person_routes():
    """A person with a portrait, from the published voices (never pinned: a name's art changes), and two
    portrait-less fixture people: one whose initials have no tail and one ending in a Q."""
    import urllib.request
    voices = web_fixture.get('index/voices.json')
    VF = {k: i for i, k in enumerate(voices['fields'])}
    vs = sorted(voices['rows'], key=lambda v: (-(v[VF['episodes']] or 0), v[VF['id']]))
    face = next(v for v in vs if v[VF['art']])
    last = lambda v: re.escape(v[VF['name']].split()[-1])
    mono = lambda pid: (f"person-monogram-{pid.split(':')[1]}", f"?person={pid}&mute=1", re.escape(FIXTURE_PEOPLE[pid].split()[-1]),
                        '.g-head .g-window[data-fill="block"]', 1, person_fixture(pid))
    return [('person-portrait', f"?person={face[VF['id']]}&mute=1", last(face), '.g-head .g-window img', 1, {}),
            mono('fixture:mae'), mono('fixture:tail')]


def item_routes():
    """V7's item pages, chosen from the live data (never pinned), and the fixtures each needs: (name, query,
    ready, selector, widths, stub)."""
    import urllib.parse, urllib.request
    get = web_fixture.get
    idx = get('index/series.json')
    F = {k: i for i, k in enumerate(idx['fields'])}
    rows = sorted(idx['rows'], key=lambda r: (-(r[F['downloads']] or 0), r[F['key']]))
    pic = next(r for r in rows if r[F['picture']] and r[F['picture']][1] and r[F['picture']][2])
    nopic = next(r for r in rows if not r[F['picture']] and r[F['first']])
    # A picture the 400 px cap leaves just short of a 343 px board (375 px window): 0.85 to 1 of its width.
    near = next((r for r in rows if r[F['picture']] and r[F['picture']][1] and r[F['picture']][2]
                 and 0.86 * 343 < 400 * r[F['picture']][1] / r[F['picture']][2] < 0.99 * 343
                 and min(r[F['picture']][1:3]) >= 160), None)
    ser = get(f"series/{urllib.parse.quote(nopic[F['key']])}.json")
    EF = {k: i for i, k in enumerate(ser['fields'])}
    ep = next(e for e in ser['episodes'] if e[EF['date']] and len(e[EF['date']]) == 10)
    voices = get('index/voices.json')
    VF = {k: i for i, k in enumerate(voices['fields'])}
    vs = sorted(voices['rows'], key=lambda v: -(v[VF['episodes']] or 0))
    face = next(v for v in vs if v[VF['art']])
    plays = get('plays/library/index.json')['plays']
    play = sorted(plays, key=lambda p: (p['voices'], p['id']))[len(plays) // 2]
    title_at = get('manifest.json')['fields']['detail'].index('title')
    q, k = urllib.parse.quote, pic[F['key']]
    others = [r[F['picture']] for r in rows if r[F['picture']] and r[F['picture']][1] and r[F['key']] != k][:2]
    gal = lambda n: {'series': {k: {'gallery': others[:n]}}}
    raw = {'episode': {'id': ep[EF['id']], 'at': title_at, 'title': 'AbyM #026 ' + (ep[EF['title']] or '')}}
    drama = {'drama': {'id': 'd0', 'script_id': play['id'], 'title': play['title'], 'source': None,
                       'credits': [{'part': 'role:' + r, 'name': n} for r, n in zip(['A', 'B'], ['Pat', 'Sam'])],
                       'archive_url': 'https://archive.org/details/eardrama-d0', 'published_at': 1763500000000}}
    # A history of two runs on a real show (B25): one holding that show's own dated broadcasts on their weekday,
    # one as an older catalog publishes it (no count), which must stay text.
    sys.path.insert(0, os.path.join(ROOT, 'catalog', 'tools'))
    import broadcast as BR
    kser = get(f"series/{q(k)}.json")
    KF = {n: i for i, n in enumerate(kser['fields'])}
    days_of = [e[KF['date']] for e in kser['episodes'] if e[KF['date']] and BR.FULL_DATE.match(e[KF['date']])]
    base = {'start': min(days_of), 'end': max(days_of), 'time': '20:00', 'network': 'CBS',
            'days': [BR.DAYS[datetime.date.fromisoformat(min(days_of)).weekday()]]}
    # One of them stands in for an audition: the pipeline lists it, so the run neither counts nor lists it.
    off = next(e[KF['id']] for e in kser['episodes'] if e[KF['date']] and BR.in_run(base, e[KF['date']]))
    base['unaired'] = [off]
    held = sum(BR.in_run(base, e[KF['date']]) for e in kser['episodes'] if e[KF['date']] and e[KF['id']] != off)
    history = {'series': {k: {'runs': [{**base, 'count': held, 'first': 'x'}, {**base, 'network': 'NBC'}]}}}
    W = (375, 1440)
    last = lambda name: re.escape(name.split()[-1])
    return [('series-picture', f'?series={q(k)}&mute=1', last(pic[F['name']]), '.g-head-hero', W, {}),
            *([('series-nearfill', f"?series={q(near[F['key']])}&mute=1", last(near[F['name']]), '.g-head-hero', W, {})] if near else []),
            ('series-label', f"?series={q(nopic[F['key']])}&mute=1", last(nopic[F['name']]), '.g-head-hero svg.lb', W, {}),
            ('series-gallery2', f'?series={q(k)}&mute=1', last(pic[F['name']]), '.g-gallery', W, gal(2)),
            ('series-gallery1', f'?series={q(k)}&mute=1', last(pic[F['name']]), '.g-head-hero', (375,), gal(1)),
            ('series-run', f'?series={q(k)}&mute=1', last(pic[F['name']]), '.history-open', (320, 375, 1440), history),
            ('episode-label', f"?item={q(ep[EF['id']])}&mute=1", r'Recording', '.g-head-hero svg.lb', W, {}),
            ('episode-raw', f"?item={q(ep[EF['id']])}&mute=1", r'Recording', '.g-head-hero', (375,), raw),
            ('person-face', f"?person={q(face[VF['id']])}&mute=1", last(face[VF['name']]), '.g-head-hero .g-shaped img, .g-head-hero svg.lb', W, {}),
            ('person-label', '?person=fixture:mae&mute=1', 'Wells', '.g-head-hero svg.lb', W, person_fixture('fixture:mae')),
            ('play', f"?play={q(play['id'])}&mute=1", r'Parts', '.g-head-hero', W, {}),
            ('drama', '?drama=d0&mute=1', r'Credits', '.g-head-hero svg.lb', W, drama)]


STUB = r"""(() => {
  const F = %s;
  const orig = window.fetch.bind(window);
  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } }));
  window.fetch = async (input, init) => {
    const u = String(input && input.url ? input.url : input);
    for (const [k, extra] of Object.entries(F.series || {})) if (u.endsWith(`/series/${k}.json`)) { const d = await (await orig(input, init)).json(); return json({ ...d, ...extra }); }
    if (F.episode && /\/episodes\/[^/]+\.json$/.test(u)) { const d = await (await orig(input, init)).json(); if (d[F.episode.id]) d[F.episode.id][F.episode.at] = F.episode.title; return json(d); }
    if (F.person && /\/people\/[^/]+\.json$/.test(u)) return json({ [F.person.id]: F.person.row });
    if (F.drama && u.includes('archive.org/metadata/')) return json({ files: [{ name: 'a.mp3', format: 'VBR MP3' }] });
    if (F.drama && u.includes('/v1/plays/finished/')) return json(F.drama);
    return orig(input, init);
  };
})()"""

STATIC_ROUTES = [('stations', '?view=radio&mute=1', r'Stations', '.station.g-row', 1),
          ('stations-ended', '?view=radio&mute=1&now=' + after_the_evening(), r'Stations',
           '.station.g-row .station-go[aria-label^="Replay"]', 1),
          ('surprise', '?view=surprise&mute=1', r'Surprise', '.pick .g-head', 2),
          ('search', '?view=search&q=welles&mute=1', r'People', '#search-body .g-row .g-window', 2),
          ('search-singles', '?view=search&q=suspense&mute=1', r'Single recordings', '#search-body h2', 2),
          ('search-filtered', '?view=search&q=welles&genre=drama&mute=1', r'Episodes', '#search-body .ep-list .g-row', 2),
          ('episode-air', '?item=xminusone%7C1956-04-24&mute=1', r'On the air', '.g-face .g-window[data-fill="block"]', 1)]
JS = r"""(async () => {
  const bad = [], name = '%s';
  await new Promise(r => setTimeout(r, 2500));
  const de = document.documentElement;
  if (de.scrollWidth > innerWidth) {
    const wide = [...document.querySelectorAll('body *')].find(n => n.getClientRects().length && n.getBoundingClientRect().right > innerWidth + 0.5);
    bad.push(`page scrolls sideways: ${de.scrollWidth} > ${innerWidth}${wide ? ` (${wide.tagName.toLowerCase()}.${String(wide.className).split(' ')[0]})` : ''}`);
  }
  document.querySelectorAll('.btn').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && r.height > 64) bad.push('button wraps: ' + b.textContent.slice(0, 20)); });
  document.querySelectorAll('.g-name, .g-head-name').forEach(n => { if (n.scrollWidth > n.clientWidth + 1) bad.push('name overflows: ' + n.textContent.slice(0, 30)); });
  const view = document.querySelector('.view:not([hidden])');
  view.querySelectorAll('.g-row').forEach(r => {
    const h = r.getBoundingClientRect().height, w = r.querySelector('.g-window, .g-date');
    if (h < 63.5) bad.push('row under 64 px: ' + r.textContent.slice(0, 30));
    if (!w) bad.push('row without its visual: ' + r.textContent.slice(0, 30));
    else if (Math.abs(w.getBoundingClientRect().width - 48) > 1) bad.push('visual is not 48 px: ' + r.textContent.slice(0, 30));
  });
  view.querySelectorAll('a[href*="person="] > .g-window').forEach(w => { if (getComputedStyle(w).borderRadius !== '50%%') bad.push('a person window is not round'); });
  // A monogram in a round window is centered on its cap height, not the line box and not a tail: the box runs
  // from the cap top to the baseline, so a Q's or a J's tail (below the baseline) never moves it. It is within
  // 2 %% of the circle's center, both ways.
  await document.fonts.load('700 100px "Big Shoulders"');
  const cx = document.createElement('canvas').getContext('2d');
  view.querySelectorAll('.g-face > .g-window[data-fill="block"], .g-round[data-fill="block"]').forEach(w => {
    const t = w.querySelector('svg.lb text.lb-display'), box = w.getBoundingClientRect();
    if (!t || !box.width) return;
    const u = box.width / 100, size = parseFloat(t.getAttribute('font-size'));
    cx.font = `700 ${size * u}px "Big Shoulders"`;
    const m = cx.measureText(t.textContent);
    const top = parseFloat(t.getAttribute('y')) * u - m.actualBoundingBoxAscent, bot = parseFloat(t.getAttribute('y')) * u;
    const left = parseFloat(t.getAttribute('x')) * u - m.width / 2 - m.actualBoundingBoxLeft + 0, right = parseFloat(t.getAttribute('x')) * u - m.width / 2 + m.actualBoundingBoxRight;
    const dy = Math.abs((top + bot) / 2 - box.height / 2) / box.height, dx = Math.abs((left + right) / 2 - box.width / 2) / box.width;
    const tr = t.getBoundingClientRect(), bb = t.getBBox(), svg = t.ownerSVGElement.getBoundingClientRect(), k = svg.width / t.ownerSVGElement.viewBox.baseVal.width;
    const sx = (tr.left + tr.width / 2 - svg.left - (bb.x + bb.width / 2) * k) / box.width, sy = (tr.top + tr.height / 2 - svg.top - (bb.y + bb.height / 2) * k) / box.height;
    if (Math.abs(sx) > 0.02 || Math.abs(sy) > 0.02) bad.push(`monogram ${t.textContent} is drawn off its place: dx ${(sx * 100).toFixed(1)} %% dy ${(sy * 100).toFixed(1)} %%`);
    if (dy > 0.02 || dx > 0.02) bad.push(`monogram off center in ${t.textContent}: dy ${(dy * 100).toFixed(1)} %% dx ${(dx * 100).toFixed(1)} %%`);
    if (t.getAttribute('text-anchor') !== 'middle') bad.push('round monogram is not anchored in the middle: ' + t.textContent);
  });
  if (!view.querySelector(%r)) bad.push('nothing drew for %s');
  // Decision 092: a filter hides the sections it cannot describe (People, Plays, Characters, Lines, Your scripts).
  if (new URLSearchParams(location.search).get('genre') && [...view.querySelectorAll('#search-body h2')].some(h => /^(People|Plays|Characters|Lines|Your scripts)$/.test(h.textContent))) bad.push('a section a filter cannot describe is shown');
  // H3: Search puts the shows before the single recordings, and a show's row is never filed under Single recordings.
  const heads = [...view.querySelectorAll('#search-body h2')].map(h => h.textContent);
  if (heads.includes('Single recordings') && heads.includes('Shows') && heads.indexOf('Shows') > heads.indexOf('Single recordings')) bad.push('Search lists single recordings before the shows');
  // V7 (WEB-DESIGN 6.4g): an item page's head art is never a blank box, and its h1 never raw upload text.
  const hero = view.querySelector('.g-head-hero');
  if (hero) {
    const art = hero.querySelector('.g-head-art'), img = art && art.querySelector('.g-shaped img');
    if (img && !img.complete) await Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 8000))]);
    const now = art && art.querySelector('.g-shaped img'), lb = art && art.querySelector('svg.lb'), box = art && art.getBoundingClientRect();
    const drew = (now && now.complete && now.naturalWidth > 0) || (lb && lb.childElementCount > 0) || (art && art.querySelector('.pl-open .pl-open-sp'));
    if (!box || box.width < 40 || box.height < 40 || !drew) bad.push('the head art is a blank box');
    const h1 = hero.querySelector('h1');
    if (h1 && API.uploadTagged(h1.textContent)) bad.push('raw upload title in the head: ' + h1.textContent.slice(0, 40));
  }
  // B15b (6.4g rule 2): a picture over the words never leaves a strip of board under 15 %% of its width beside it.
  const shaped = hero && hero.querySelector('.g-head-art > .g-shaped'), words = hero && hero.querySelector('.g-head-text');
  if (shaped && words && words.getBoundingClientRect().top >= shaped.getBoundingClientRect().bottom - 1) {
    const w = shaped.getBoundingClientRect().width, b = hero.clientWidth;
    if (w < b - 1 && w >= 0.85 * b) bad.push(`a ${(b - w).toFixed(0)} px strip of board beside the head picture`);
  }
  // B25 (6.4d3): a run opens its broadcasts, counted; All episodes brings the list back. The shot is narrowed.
  if (name === 'series-run') {
    const rows = () => view.querySelectorAll('.ep-list > li').length;
    const open = view.querySelector('.history-open'), total = rows();
    open.closest('details').open = true;
    if (view.querySelectorAll('.history-rows > li').length !== 2 || view.querySelectorAll('.history-open').length !== 1) bad.push('a run with no count is not plain text');
    const held = Number(open.querySelector('.history-count').textContent.replace(/\D/g, ''));
    open.click();
    await new Promise(r => setTimeout(r, 300));
    const head = view.querySelector('.run-head');
    if (rows() !== held || !held) bad.push(`the run says ${held} and lists ${rows()}`);
    if (!head || !head.offsetHeight || !head.textContent.includes('CBS') || document.activeElement !== head.querySelector('h2')) bad.push('no focused heading in the row\'s words');
    if (view.querySelector('.segmented-scroll') && view.querySelector('.segmented-scroll').offsetHeight) bad.push('the season control still shows');
    head.querySelector('button').click();
    if (rows() !== total || head.offsetHeight || document.activeElement !== open) bad.push(`All episodes shows ${rows()} of ${total} or lost focus`);
    open.click();
    await new Promise(r => setTimeout(r, 300));
    if (de.scrollWidth > innerWidth) bad.push('the narrowed page scrolls sideways');
    if (open.getBoundingClientRect().height < 44) bad.push('the row is under 44 px');
  }
  view.querySelectorAll('details.recordings').forEach(d => { if (d.open) bad.push('the recordings disclosure is open on load'); });
  if (view.querySelector('.versions') && !view.querySelector('details.recordings .versions')) bad.push('recordings outside their disclosure');
  const gal = view.querySelector('.g-gallery');
  if (gal && gal.querySelectorAll('figure').length < 2) bad.push('a pictures row with fewer than 2');
  const shown = document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map(n => n.getAttribute('aria-label')).join(' ');
  const iso = shown.match(/\d{4}[-‑](0[1-9]|1[0-2])([-‑](0[1-9]|[12]\d|3[01]))?(?!\d)/);
  if (iso) bad.push('an ISO date is on screen: ' + iso[0]);
  document.querySelectorAll('.versions .version').forEach(v => {
    const id = v.querySelector('label').textContent.match(/\w*_\w*|[A-Za-z]{4,}\d{3,}|\d{3,}[A-Za-z]{4,}/);
    if (id) bad.push('an archive.org identifier is in the Recordings list: ' + id[0]);
  });
  return JSON.stringify(bad);
})()"""


def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    work = scratch.temp_dir(prefix='fit-pages-')
    for f in os.listdir(ROOT):
        if f not in ('index.html', '.git', 'build', 'android', 'apple', 'catalog', 'docs', 'worker', 'windows'):
            os.symlink(os.path.join(ROOT, f), os.path.join(work, f))
    html = open(os.path.join(ROOT, 'index.html')).read().replace(
        '<head>', '<head><meta name="ed-data" content="' + web_fixture.base() + '">', 1)
    open(os.path.join(work, 'index.html'), 'w').write(html)
    srv_code = ("import sys,http.server,functools\n"
                "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
                "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    srv, port = web_fit_ports.start_server(srv_code, work)
    state = {'dark': False, 'js': '', 'out': [], 'stub': None}
    orig = web_run.CDP.call

    def call(self, method, params=None, timeout=20):
        if method == 'Page.navigate':
            orig(self, 'Emulation.setTimezoneOverride', {'timezoneId': ZONE})
            orig(self, 'Emulation.setEmulatedMedia', {'features': [
                {'name': 'prefers-color-scheme', 'value': 'dark' if state['dark'] else 'light'}]})
            if state['stub']:
                orig(self, 'Page.addScriptToEvaluateOnNewDocument', {'source': STUB % json.dumps(state['stub'])})
        if method == 'Page.captureScreenshot':
            r = orig(self, 'Runtime.evaluate', {'expression': state['js'], 'returnByValue': True,
                                                'awaitPromise': True}, 30)
            state['out'] = json.loads(r['result']['value'])
        return orig(self, method, params, timeout)
    web_run.CDP.call = call
    problems = 0
    try:
        only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
        given = tuple(int(x) for x in sys.argv[sys.argv.index('--widths') + 1].split(',')) if '--widths' in sys.argv else None
        routes = [(n, q, r, s, given or (320, 375, 390, 430), {}) for n, q, r, s, _ in STATIC_ROUTES] + [(n, q, r, s, given or (320, 375, 390, 430), st) for n, q, r, s, _, st in person_routes()] + item_routes()
        if given:
            routes = [(n, q, r, s, tuple(w for w in ws if w in given), st) for n, q, r, s, ws, st in routes]
        for name, query, ready, sel, widths, stub in routes:
            if only and not name.startswith(only):
                continue
            for dark in (False, True):
                for w in widths:
                    state.update(dark=dark, js=JS % (name, sel, name), out=['never measured'], stub=stub or None)
                    png = f'{name}-{"dark" if dark else "light"}-{w}.png'
                    out = os.path.join(shots, png) if shots else os.path.join(work, 'fit.png')
                    web_run.shoot(f'http://127.0.0.1:{port}/{query}', w, 900, out, ready)
                    problems += len(state['out'])
                    print(('FAIL ' if state['out'] else 'ok   ') + f"{name} {w} {'dark' if dark else 'light'} {state['out'] or ''}")
    finally:
        srv.terminate()
    print(f'{"FAIL" if problems else "PASS"}: {problems} problems')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
