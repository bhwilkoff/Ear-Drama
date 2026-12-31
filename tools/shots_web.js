// Ear Drama's web pictures (tools/shots.json). The catalog is the frozen one the web gates read (tools/fixtures/web-data),
// so a picture changes when the code does. The Worker is answered inside the page with invented people (Sam Rivera, Ana
// Whitfield and their class): no request reaches the deployed Worker, and nobody's account or library is in a picture.
//
// `window.shot.run(name)` puts the page on a screen no address opens, a sheet or a dialog, by pressing what a person would.
(() => {
  const real = window.fetch.bind(window);
  const NOW = Date.now();
  const TOKEN = 'A'.repeat(43);
  // A scenario from the last picture leaves nothing behind.
  for (const db of ['ed-auth', 'ed-plays']) { try { indexedDB.deleteDatabase(db); } catch (e) { /* none */ } }
  if (new URLSearchParams(location.search).get('view') === 'invite') sessionStorage.setItem('ed.invite', TOKEN);

  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } }));
  const later = (ms, fn) => new Promise((r) => setTimeout(() => r(fn()), ms));

  /* ---- The bundled scripts, and what is built from them ---- */

  const SCRIPT = 'gut-47826';
  let bundle = null;
  const scripts = () => bundle || (bundle = real('/catalog/plays/castable-scripts.json').then((r) => r.json()).then((j) => j.scripts));
  const partOf = (l) => (l.kind === 'speech' ? 'role:' + (l.role || '') : l.kind === 'direction' ? 'directions' : 'sound');
  const NAMES = ['Sam Rivera', 'Maya Chen', 'Noah Brooks', 'Ivy Osei', 'Leo Marin', 'Zoe Patel'];
  const seats = NAMES.map((label, i) => ({ id: `S${i + 1}`, label, claimed: i < 2, claimed_at: null }));
  const klass = { id: 'C1', name: 'Room 7 Radio', code: 'ABCD2345', under13: false, school_consent: false, ends_on: '2027-06-15', deletes_on: null, members: [], seats };

  // The class's play has acts and scenes, so the casting board can split a part and the reader has contents.
  const CLASS_PLAY = 'gut-49295';

  async function data() {
    const all = await scripts();
    const s = all.find((x) => x.id === SCRIPT);
    const c = all.find((x) => x.id === CLASS_PLAY);
    const speech = s.lines.filter((l) => l.kind === 'speech');
    const spoken = c.lines.filter((l) => l.kind === 'speech');
    const roles = [...new Set(spoken.map(partOf))];
    const count = (role) => spoken.filter((l) => partOf(l) === role).length;
    const assignments = [{ part: roles[0], seat: 'S1' }, { part: roles[1], seat: 'S2' }];
    const rec = { id: 'P1', scriptID: c.id, scriptRevision: c.revision, title: c.title, class_id: 'C1', director: 'teacher', parts: {}, reviews: {}, members: [], next: null, uploads: true, assignments, takes: [], chosen: {} };
    const progress = [{ id: 'P1', title: c.title, seats: [0, 1].map((i) => ({ id: `S${i + 1}`, label: NAMES[i], parts: [{ part: roles[i], lines: count(roles[i]), recorded: 1, approved: 0, again: 0 }] })) }];

    // The invitation: one part held and half recorded, two done, the rest open.
    const held = { EBEN: 'Maya Chen', CLAP: 'Sam Rivera', HOR: 'Noah Brooks' };
    const chosen = {}, takes = [];
    const hor = speech.filter((l) => l.role === 'HOR').map((l) => l.id);
    const skip = new Set(hor.slice(hor.length >> 1));
    for (const l of speech) {
      if (held[l.role] && !skip.has(l.id)) { chosen[l.id] = `t-${l.id}`; takes.push({ id: `t-${l.id}`, lineID: l.id, part: 'role:' + l.role, frames: 24000, sampleRate: 24000, audio: 'wav' }); }
    }
    const parts = ['EBEN', 'CLAP', 'HOR', 'TIM', 'OAK', 'PIC', 'LOOP', 'directions'].map((p) => ({
      id: p === 'directions' ? p : 'role:' + p, lineCount: p === 'directions' ? 24 : speech.filter((l) => l.role === p).length,
      status: p === 'HOR' ? 'recording' : held[p] ? 'done' : 'open', ...(held[p] ? { performer: held[p] } : {}),
    }));
    const invite = { id: 'p1', scriptID: s.id, scriptRevision: s.revision, title: s.title, parts, takes, chosen, next: 'role:TIM', archive: null, uploads: true,
      members: [{ name: 'Ana Whitfield', director: true }, { name: 'Sam Rivera', director: false }, { name: 'Maya Chen', director: false }] };

    const dramas = ['gut-47826', 'gut-28051', 'gut-7364', 'gut-2265', 'gut-49295'].map((sid, i) => {
      const sc = all.find((x) => x.id === sid);
      return { id: `d${i}`, script_id: sid, title: sc.title.trim(), source: sc.source, archive_url: `https://archive.org/details/eardrama-d${i}`, published_at: NOW - i * 86400000 * 9,
        credits: sc.roles.slice(0, 6).map((r, j) => ({ part: 'role:' + r.name, name: NAMES[(i + j) % NAMES.length] })) };
    });
    const cut = c.lines.filter((l) => l.kind === 'speech');
    const whole = { id: 'P2', scriptID: c.id, scriptRevision: c.revision, title: c.title, director: 'teacher', uploads: true, reviews: {}, next: null,
      parts: Object.fromEntries(roles.map((r) => [r, { status: 'done', performer: 'Sam Rivera', user_id: 'teacher' }])),
      members: [{ user_id: 'teacher', display_name: 'Sam Rivera', director: true, performer: true, consented: true }],
      takes: cut.map((l) => ({ id: `t-${l.id}`, lineID: l.id, part: partOf(l), frames: 24000, sampleRate: 24000, user_id: 'teacher' })),
      chosen: Object.fromEntries(cut.map((l) => [l.id, `t-${l.id}`])) };
    return { rec, progress, invite, dramas, whole };
  }

  /* ---- The Worker ---- */

  const session = { user_id: 'teacher', provider: 'google', access_token: 'A', access_expires_at: NOW + 3600e3, refresh_token: 'R', refresh_expires_at: NOW + 30 * 864e5 };
  const rooms = {};
  let asAdult = false;      // only an adult reading offers Parts to its leader
  const snap = (room, me) => ({ v: 1, type: 'snapshot', code: room.code, kind: asAdult ? 'adult' : room.kind, sound_by: room.sound_by || null, mode: room.mode, script_id: room.script_id, script_revision: room.script_revision,
    production_id: room.production_id, class_id: room.class_id, cursor: room.cast[0].id, cursor_gen: 1, generation: 1, locked: false, ended: false, leader: 'm0', leader_name: null, read_open: false, waiting_for_leader: false,
    you: { id: me.id, role: me.role, seat: null, name: null, leads: true, owner: true, receives: true, parts: [] },
    next_mine: null, reads_now: { part: room.cast[0].part, seat: null, holder: null, members: [] },
    members: [{ id: 'm0', role: 'reader', seat: null, name: null, live: true }], receiver: 'm0', present: 1, claims: {},
    seats: seats.map((x) => ({ id: x.id, label: x.label })), assignments: [], done: [], read_at: NOW - 760000, server_time: Date.now() });
  const ready = { published: false };

  async function worker(method, p, body, headers) {
    const d = await data();
    if (p === '/v1/auth/google' || p === '/v1/auth/refresh') return json(session);
    if (p.startsWith('/v1/sync')) return json({ history: [], follows: [], queue: null, server_time: Date.now(), next_since: Date.now() });
    if (p === '/v1/account') return json({ user_id: 'teacher', providers: ['google'], counts: { history: 12, follows: 3 } });
    if (p === '/v1/read' && method === 'POST') {
      const room = { code: '7K3M9Q', kind: body.kind || 'adult', class_id: body.class_id || null, production_id: body.production_id || null, mode: body.mode || 'read',
        script_id: body.script_id, script_revision: body.script_revision, cast: body.cast, members: [{ id: 'm0', role: 'reader', key: 'k0' }] };
      rooms[room.code] = room;
      return json({ ...snap(room, room.members[0]), member_key: 'k0', transport: 'poll' }, 201);
    }
    const m = /^\/v1\/read\/([^/]+)(?:\/(send|takes\/inbox))?$/.exec(p);
    if (m) {
      const room = rooms[m[1]];
      if (!room) return json({ error: 'no_such_room' }, 404);
      const me = room.members.find((x) => x.key === headers['x-read-key']) || room.members[0];
      if (m[2] === 'takes/inbox') return later(20000, () => new Response(null, { status: 204 }));
      if (m[2] === 'send') {
        if (body.type === 'mode') room.mode = body.mode;
        if (body.type === 'sound') room.sound_by = body.take ? me.id : null;
        room.generation = (room.generation || 1) + 1;
        return json({ ...snap(room, me), generation: room.generation });
      }
      return later(8000, () => new Response(JSON.stringify(snap(room, me)), { headers: { 'content-type': 'application/json' } }));
    }
    if (p === '/v1/plays/consent') return json({ version: 'v1', text: 'You give up your rights in your recording, so anyone may use it.\n\nIt cannot be taken back once it is published.', uploads: true, publishes: true });
    if (p === '/v1/plays/classes' && method === 'GET') return json({ teaching: [{ id: klass.id, name: klass.name, code: klass.code, under13: false, school_consent: false, ends_on: klass.ends_on, deletes_on: null }], member_of: [] });
    if (p === '/v1/plays/classes/C1') return json(klass);
    if (p === '/v1/plays/classes/C1/progress') return json({ class_id: 'C1', productions: d.progress });
    if (p === '/v1/plays/productions' && method === 'GET') return json({ productions: [] });
    if (p === '/v1/plays/productions/P1' && method === 'GET') return json(d.rec);
    if (p === '/v1/plays/productions/P2' && method === 'GET') return json(d.whole);
    if (p === '/v1/plays/productions/P2/takes/inbox') return later(20000, () => new Response(null, { status: 204 }));
    if (p.startsWith('/v1/plays/productions/P2/takes/')) return Promise.resolve(new Response(new ArrayBuffer(44)));
    if (p === '/v1/plays/productions/P1/assign') return json({ assignments: (body.assignments || []).map((a) => ({ part: a.part, seat: a.seat, from: a.from || null, to: a.to || null })) });
    if (p === '/v1/plays/productions/P1/takes/inbox') return later(20000, () => new Response(null, { status: 204 }));
    if (p === '/v1/plays/finished') return json({ productions: d.dramas, next_cursor: null });
    if (p.startsWith('/v1/plays/finished/')) { const found = d.dramas.find((x) => x.id === decodeURIComponent(p.split('/finished/')[1])); return found ? json(found) : json({ error: 'not_found' }, 404); }
    if (p.startsWith('/v1/plays/open/invite/takes/')) return Promise.resolve(new Response(new ArrayBuffer(44)));
    if (p.startsWith('/v1/plays/open/invite')) return json(d.invite);
    if (p === '/v1/plays/invites/view') return json({ ...d.invite, member: false });
    return json({ error: 'not_found' }, 404);
  }

  const WORDS = ['This is the story of a lunch kit.', 'I left it on the seat of the bus.', 'Somebody is going to open it.', 'Do you know what time it is?', 'It is nearly five o\'clock.',
    'Then we have less than an hour.', 'Call the depot and ask for the driver.', 'He will not pick up.', 'Try him again.', 'There is something ticking.'];
  const vtt = () => ['WEBVTT', '', ...Array.from({ length: 30 }, (_, i) => {
    const t = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${(x % 60).toFixed(3).padStart(6, '0')}`;
    return [`${t(1.5 + 2 * i)} --> ${t(3.5 + 2 * i)}`, WORDS[i % WORDS.length], ''];
  }).flat()].join('\n');

  window.fetch = (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href);
    if (url.pathname.startsWith('/v1/')) {
      let body = {};
      try { body = typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch { body = {}; }
      const headers = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
      return worker((init.method || 'GET').toUpperCase(), url.pathname, body, headers);
    }
    if (url.pathname.endsWith('plays/castable-scripts.json')) return real('/catalog/plays/castable-scripts.json', init);
    if (url.pathname.endsWith('plays/craft-words.json')) return real('/catalog/plays/craft-words.json', init);
    if (url.hostname === 'archive.org' && url.pathname.startsWith('/cors/')) return Promise.resolve(new Response(vtt()));
    if (url.hostname === 'archive.org' && url.pathname.startsWith('/metadata/eardrama-')) return json({ files: [{ name: 'a.wav', format: 'WAV' }, { name: 'a.mp3', format: 'VBR MP3' }] });
    if (url.origin === location.origin && url.pathname.startsWith('/data/')) {
      return real('/tools/fixtures/web-data/' + url.pathname.slice('/data/'.length) + url.search, init);
    }
    return real(input, init);
  };

  // A microphone and a voice that nobody hears, so a studio opens on a machine with neither.
  const md = new EventTarget();
  md.enumerateDevices = async () => [];
  md.getUserMedia = async () => {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator(), gain = ctx.createGain(), dest = ctx.createMediaStreamDestination();
    gain.gain.value = 0.0005; osc.connect(gain); gain.connect(dest); osc.start();
    return dest.stream;
  };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: md });
  const voice = (name, lang) => ({ name, voiceURI: name, lang, localService: true, default: name === 'Samantha' });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => [voice('Samantha', 'en-US'), voice('Daniel', 'en-GB'), voice('Karen', 'en-AU')],
    speak() {}, cancel() {}, pause() {}, resume() {}, speaking: false, pending: false, addEventListener() {}, removeEventListener() {},
  } });
  window.confirm = () => true;

  /* ---- Screens no address opens ---- */

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const seen = (e) => e && e.getClientRects().length > 0;
  async function wait(test, what, ms = 9000) {
    const end = performance.now() + ms;
    for (;;) {
      const got = typeof test === 'string' ? $(test) : test();
      if (got) return got;
      if (performance.now() > end) throw new Error(`never appeared: ${what || test}`);
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const press = async (label, root = 'body') => {
    const b = await wait(() => $$('button, a.btn, a.icon-btn', $(root) || document).find((x) => (x.textContent.trim() === label || x.getAttribute('aria-label') === label) && !x.disabled && seen(x)), `the button ${label}`);
    b.click();
  };
  const click = async (selector) => { const e = await wait(() => $$(selector).find(seen), selector); e.click(); };
  const go = (query) => { history.pushState(null, '', query); dispatchEvent(new PopStateEvent('popstate')); };
  const signIn = async () => { await wait(() => typeof API !== 'undefined' && API.account); await API.account.signIn('google', 'id-token', 'nonce'); };

  const PLAY = SCRIPT;
  const EPISODE = 'suspense%7C1949-06-09';
  const reader = async (id = PLAY) => { go(`?read=${id}&mute=1`); await wait(() => $('.rd-line') && $('.rd-page').textContent, 'the reader'); };
  const classPage = async () => { await signIn(); go('?class=C1&mute=1'); await wait(() => $$('#class-body button').find((b) => b.textContent.trim() === 'Start a reading'), 'the class page'); };
  const room = async () => { await classPage(); await press('Start a reading', '#class-body'); await wait('.rr-bar'); };
  const board = async () => { await signIn(); go('?class=C1&cast=P1&mute=1'); await wait('.cb-chip'); };
  const cast = async () => { go(`?cast=${EPISODE}&mute=1`); await wait('.ec-line'); };
  const own = async () => {
    go('?view=record&add=1');
    const field = await wait('#os-text');
    field.value = ['THE LANTERN', '', 'ANNA: Who is there?', '', '(A knock.)', '', 'BEN: Only me.', '', 'ANNA: Come in out of the rain.', '', 'BEN: Is the lamp lit?', '', 'ANNA: It always is.', '', 'BEN: Then I am home.'].join('\n');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    const title = $('#os-title') || $$('.os input[type=text]').find(seen);
    if (title) { title.value = 'The Lantern'; title.dispatchEvent(new Event('input', { bubbles: true })); }
    await wait(() => !$('.os-next').disabled);
    $('.os-next').click();
    await wait('.os-list .os-line');
  };
  // A play's page, Record this, and a part taken: the reader with its studio.
  const studio = async (take) => {
    go(`?play=${PLAY}&mute=1`); await press('Record this'); await click(take);
    await wait('.rd-line'); $$('dialog[open]').forEach((d) => d.close());
  };
  // A wide page keeps the pane beside the script; a narrow one opens it as a sheet.
  const open = async (button) => { await new Promise((r) => setTimeout(r, 400)); if ($$(button).some(seen)) await click(button); };
  // A word of the play selected, as a finger does it: the marking bar answers.
  const select = async (find, lines = '.rd-line.rd-speech .rd-said') => {
    await reader();
    for (const line of $$(lines)) {
      const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const at = n.textContent.toLowerCase().search(find);
        if (at < 0 || !line.getClientRects().length) continue;
        line.scrollIntoView({ block: 'center' });
        const word = /^[A-Za-z']+/.exec(n.textContent.slice(at))[0];
        const range = document.createRange(); range.setStart(n, at); range.setEnd(n, at + word.length);
        getSelection().removeAllRanges(); getSelection().addRange(range);
        await wait('.mk-bar .mk-btn', 'the marking bar');
        return true;
      }
    }
    return false;
  };

  // Every line of a kept script or casting says it has a take, so its sheet opens the way a recorded line's does.
  const recorded = () => {
    const own = OwnScripts.shared();
    // A line is given its id with its first take, so a line said to have one needs an id too.
    const get = own.get.bind(own);
    own.get = async (id) => {
      const rec = await get(id);
      if (rec) rec.doc.lines.forEach((l) => { l.id = l.id || `L${String(l.k).padStart(4, '0')}`; });
      return rec;
    };
    own.takes = async (id) => (await own.get(id)).doc.lines.map((l) => l.id);
  };

  const SCENES = {
    'own-taken-line': async () => {
      await own();
      const back = location.search;
      recorded(); go('?view=library&mute=1'); go(back);
      await click('.os-list .os-line'); await wait('dialog.os-line-sheet[open] .refusal');
    },
    'cast-taken-line': async () => {
      await SCENES['cast-title'](); $$('dialog[open]').forEach((d) => d.close());
      recorded(); go('?view=library&mute=1'); go(`?cast=${EPISODE}&mute=1`);
      await click('.ec-line'); await wait('dialog[open] .refusal');
    },
    // A finished ear drama the director has not published: every line has its take, so Publish asks the consent.
    'publish': async () => {
      await signIn();
      const script = (await scripts()).find((x) => x.id === CLASS_PLAY);
      const store = await PlayStore.open();
      await store.load();
      const made = await store.create(script);
      await store.setShare(made.id, { pid: 'P2' });
      go(`?production=${encodeURIComponent(made.id)}&mute=1`);
      await press('Publish');
      const year = await wait('.age-sheet[open] input');
      year.value = '1984'; year.dispatchEvent(new Event('input'));
      $('.age-sheet[open] form').requestSubmit();
      await wait(() => $$('dialog[open]').find((d) => /CC0|cannot be taken back/.test(d.textContent)), 'the consent');
    },
    'now-playing': async () => { go(`?item=${EPISODE}&mute=1`); await click('#view-episode .btn-primary, #episode-body .btn-primary'); await click('#mini-open'); await wait('#now-playing[open]'); },
    'sleep-menu': async () => { await SCENES['now-playing'](); $('#np-sleep').click(); await wait(() => $('#sleep-menu').matches(':popover-open')); },
    'account': async () => { await signIn(); go('?view=library&mute=1'); AccountUI.openSheet(); await wait('dialog.account-sheet[open] .facts'); },
    'sign-out': async () => { await SCENES.account(); await press('Sign out', 'dialog.account-sheet[open]'); await wait('#signout-h'); },
    'age-ask': async () => { go('?view=record&mute=1'); await wait('#record-body'); AgeGate.ask({ el: CastUI.el }); await wait('.age-sheet[open] input'); },
    'age-refuse': async () => {
      go('?view=record&mute=1'); await wait('#record-body'); AgeGate.ask({ el: CastUI.el });
      const year = await wait('.age-sheet[open] input');
      year.value = String(new Date().getFullYear() - 9); year.dispatchEvent(new Event('input'));
      $('.age-sheet[open] form').requestSubmit(); await wait('#age-no');
    },
    'filters': async () => { go('?view=record&mute=1'); await click('.pl-facet-btn'); await wait('.pl-filters[open] .pl-chip'); },
    'voice-picker': async () => { await reader(); await press('Voices'); await click('dialog[open] .vc-chip'); await wait('.vc-sheet[open] .vc-row'); },
    'class-code': async () => { await classPage(); await press('Show code', '#class-body'); await wait('#class-body dialog[open], dialog[open] .share-card, dialog[open]'); },
    'board-split': async () => { await board(); await press('Split by scene'); await wait('dialog.rd-sheet[open] select'); },
    'board-code': async () => { await board(); await press('Show code'); await wait('dialog[open]'); },
    'make-class': async () => { await signIn(); go('?view=record&mute=1'); await click('#record-class'); await wait('dialog.mk-class[open] input'); },
    'print': async () => { await reader(); const s = await API.playScript(PLAY); PrintUI.open(s); await wait('.print-dialog[open] select'); },
    'word': async () => { await reader(); await press('Contents'); await click('dialog[open] .rd-word summary'); },
    'contents': async () => { await reader(CLASS_PLAY); await press('Contents'); await wait('dialog[open] .rd-toc-btn'); },
    'search-script': async () => { await reader(); await press('Search'); await wait('dialog[open] input'); },
    'text': async () => { await reader(); await press('Text'); await wait('dialog[open]'); },
    'voices': async () => { await reader(); await press('Voices'); await wait('dialog[open] .vc-chip'); },
    'notebook': async () => { await reader(); await press('Marks'); await wait('dialog.mk-notebook[open]'); },
    'together': async () => { go('/?mute=1'); TogetherUI.open('K7M4QP'); await wait('.together-sheet[open]'); },
    'cast-title': async () => {
      await cast(); await click('.ec-verb[data-do=add]');
      (await wait('dialog[open] input')).value = 'Narrator'; $('dialog[open] form').requestSubmit();
      await wait(() => !$('dialog[open]'));
      await click('.ec-line'); await click('dialog.os-line-sheet[open] .os-chip[data-hue]');
      // The title opens once the casting is kept; the page is drawn again to read it.
      await new Promise((r) => setTimeout(r, 1500));
      go(`?view=library&mute=1`); go(`?cast=${EPISODE}&mute=1`);
      await wait(() => $('.os-title-btn') && !$('.os-title-btn').disabled, 'a kept casting');
      $('.os-title-btn').click(); await wait('dialog[open] .os-sheet-head');
    },
    'cast-part': async () => { await cast(); await click('.ec-verb[data-do=add]'); await wait('dialog[open] input'); },
    'cast-line': async () => { await cast(); await click('.ec-line'); await wait('dialog.os-line-sheet[open]'); },
    'own-title': async () => { await own(); await click('.os-title-btn'); await wait('dialog[open] input'); },
    'own-new-part': async () => { await own(); await click('.os-chips [data-act=part]'); await wait('dialog[open] .os-form'); },
    'own-part': async () => { await own(); await click('.os-chips .os-chip[data-part]'); await wait('dialog[open] .os-form'); },
    'own-line': async () => { await own(); await click('.os-list .os-line'); await wait('dialog.os-line-sheet[open]'); },
    'mark-note': async () => { await select(/[a-z]{4,}/); await click('.mk-bar .mk-btn[aria-label^=Note]'); await wait('dialog.mk-sheet[open] .mk-field'); },
    'word-meaning': async () => {
      // Scrolling, so a direction further down can be brought into view.
      localStorage.setItem('ed.reader.prefs', JSON.stringify({ layout: 'scroll' }));
      await reader(); await press('Contents');
      // The words are read from the script after the sheet is built: wait for them, or any word would do.
      await wait('.rd-word summary', 'the words of this script');
      const terms = $$('.rd-word summary').map((s) => s.textContent.trim().toLowerCase()); $$('dialog[open]').forEach((d) => d.close());
      if (!await select(new RegExp(`\\b(${terms.join('|')})\\b`), '.rd-line')) throw new Error(`no line of the page says ${terms}`);
      await press('Meaning', '.mk-bar'); await wait('dialog[open] .rd-meaning');
    },
    'studio-panel': async () => { await studio('button[aria-label^="Take part:"]:not([aria-label="Take part: Sound"])'); await open('.st-open'); await wait('.st-takes, .st-panel'); },
    'sound-board': async () => { await studio('button[aria-label="Take part: Sound"]'); await open('.st-open'); await wait('.sb-find'); },
    'exit': async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Return', keyCode: 10009, bubbles: true, cancelable: true })); await wait('#tv-exit[open]'); },
    'room-people': async () => { await room(); await wait('dialog.rd-sheet[open]', 'the people sheet').catch(async () => { await click('.rr-here'); await wait('dialog[open]'); }); },
    'room-parts': async () => { asAdult = true; await room(); $$('dialog[open]').forEach((d) => d.close()); await click('.rr-parts'); await wait('dialog[open]'); },
    'room-takes': async () => { await room(); $$('dialog[open]').forEach((d) => d.close()); await click('input[name=rr-mode][value=record]'); await click('.rr-takes'); await wait('dialog[open]'); },
    'room-sounds': async () => { await room(); $$('dialog[open]').forEach((d) => d.close()); await click('.rr-sound-take'); await wait('.rr-sound .rr-pads', 'the sound pads', 15000); await press('Add a sound', '.rr-sound'); await wait('dialog[aria-label="Add a sound"][open]'); },
  };

  window.shot = { run: async (name) => { await wait(() => document.readyState === 'complete'); await SCENES[name](); return true; }, wait, press, click, go, signIn };
})();
