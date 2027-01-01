/**
 * Reading together on the web: the join page, the room bar on the reader, and the shared screen
 * (WEB-DESIGN §4.17, §4.18; PLAYS-DESIGN §12). The rules are ReadCore's (the protocol's port);
 * the transport is ReadSession's; every call is API.read or API.plays. Every word drawn is a
 * label, a fact, a warning or a refusal (AGENTS.md "Only essential words on screen").
 */
const ReadUI = (() => {
  'use strict';
  const C = PlaysCore;
  const R = ReadCore;
  const SEATS_KEY = 'ed.seats';
  const num = new Intl.NumberFormat('en-US');
  let h = null;
  let token = 0;
  let screenSound = null;
  const params = () => new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  const muted = () => params().get('mute') === '1';
  const storage = (() => { try { return window.sessionStorage; } catch { return null; } })();

  const session = ReadSession.make({
    api: API, core: R, storage, diag: params().get('readdiag') === '1',
  });

  /* ---- Seat keys: this tab only (a shared iPad cart picks a name each session, R3c §4.2) ---- */
  function seats() { try { return JSON.parse(storage.getItem(SEATS_KEY) || '[]'); } catch { return []; } }
  function keepSeat(s) {
    const rest = seats().filter((x) => x.class_id !== s.class_id);
    try { storage.setItem(SEATS_KEY, JSON.stringify([...rest, s])); } catch { /* the seat lasts as long as the page */ }
    holdClass(null);
  }
  function dropSeat(classId) {
    try { storage.setItem(SEATS_KEY, JSON.stringify(seats().filter((x) => x.class_id !== classId))); } catch { /* none */ }
  }

  /* ---- A class code that came in a link or the Join field: held for this tab, never left in the address ---- */
  const CLASS_KEY = 'ed.classCode';
  let heldHere = null;
  /** `room` is the reading the code came with, so only that reading's page goes on without a press. */
  function holdClass(code, room = null) {
    heldHere = code ? { code, room } : null;
    try { if (code) storage.setItem(CLASS_KEY, JSON.stringify(heldHere)); else storage.removeItem(CLASS_KEY); } catch { /* held for the page */ }
  }
  function held() { try { return JSON.parse(storage.getItem(CLASS_KEY) || 'null') || heldHere; } catch { return heldHere; } }
  const heldClass = () => { const x = held(); return x ? x.code : null; };
  /** `#class=CODE` on a class's link (DEEP_LINKS.md): taken from the address as an invite's token is. */
  function takeClassLink() {
    const c = JoinCore.classOfHash(location.hash);
    if (!c) return;
    holdClass(c, R.normalizeCode(new URLSearchParams(location.search).get('read-room') || ''));
    history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  }

  const split = JoinCore.grouped;
  const spoken = JoinCore.spoken;
  const origin = () => location.origin;
  /** The class code of a class room, for its teacher's device only (the Worker gives it to no one else); null otherwise. */
  async function classCodeOf(snap) {
    if (!snap || snap.kind !== 'class' || !snap.class_id || !snap.you || !(snap.you.owner || snap.you.role === 'screen') || !API.account.signedIn()) return null;
    try { return (await API.plays.klass(snap.class_id)).code || null; } catch { return null; }
  }
  /** A room's share card; a class room's link gains its class code once the teacher's device has it. */
  function roomCard(el, snap, opts = {}) {
    const box = el('div', { class: 'sc-slot' });
    const draw = (klass) => box.replaceChildren(ShareCard.make(el, { address: JoinCore.address(location.host, 'read'), code: snap.code,
      url: JoinCore.roomLink(origin(), snap.code, klass), title: 'Read together', announce: h && h.announce, ...opts }));
    draw(null);
    classCodeOf(snap).then((klass) => { if (klass) draw(klass); });
    return box;
  }
  const castOf = (script) => R.castOf(script.lines.map((l) => ({ id: l.id, part: C.linePart(l) })));
  const sceneStarts = (script) => C.sectionsOf(script).map((s) => s.index);
  const seatLabel = (snap, id) => { const s = (snap.seats || []).find((x) => x.id === id); return s ? s.label : null; };
  const codeOf = (err) => (err && (err.code || err.kind)) || 'error';
  const NAME_KEY = 'ed.readName';
  /** The name an adult reads under: the account's chosen name when signed in, else the last one typed here. */
  function chosenName() {
    const a = API.account && API.account.state ? API.account.state() : null;
    if (a && a.display_name) return a.display_name;
    try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
  }
  function keepName(v) { try { if (v) localStorage.setItem(NAME_KEY, v); } catch { /* a convenience only */ } }

  function codeBlock(code, cls = '') {
    return h.el('p', { class: `rr-code tabular ${cls}`.trim(), 'aria-label': spoken(code) }, split(code));
  }

  /* ---- Opening a room (a play's Read together; the class page's Start a reading) ---- */

  /** Opens a room as leader and goes to it. `extra` carries a class room's `kind`, `class_id`, `production_id`. */
  async function start(script, mode = 'read', extra = {}, helpers = null) {
    if (helpers) h = helpers;
    if (!Array.isArray(script.lines)) script = await API.playScript(script.id);
    // A scene's room (PLAYS-DESIGN §2.12): the whole cast sheet, which the Worker hashes, and the range it keeps.
    const whole = C.wholeOf(script);
    const body = { script_id: whole.id, script_revision: whole.revision, cast: whole.lines.map((l) => ({ id: l.id, part: C.linePart(l) })), mode,
      ...(script.range ? { range: { from: script.range.from, to: script.range.to } } : {}), ...extra };
    const snap = await session.open(body);
    h.navigate(`?read-room=${snap.code}`);
    return snap;
  }

  /** Why a room's script or door was refused: an own script's words, else the room's. */
  const why = (err) => PlaysShare.scriptLine(err) || R.refusal(codeOf(err));

  /**
   * A play page's door: Read together, opening an adult room. Null where reading together is not offered.
   * `carry()` answers the production an own script's room carries (PLAYS-DESIGN §13 item 13), or null to open none;
   * `said` is where its refusal stands, when not beside it.
   */
  function startButton(script, helpers, carry = null, said = null) {
    h = helpers;
    if (!API.read.available() || document.documentElement.classList.contains('tv')) return null;
    const line = said || h.el('span', { class: 'caption refusal', role: 'alert' });
    const b = h.el('button', { type: 'button', class: 'btn btn-way', onclick: async () => {
      b.disabled = true; line.textContent = '';
      try {
        const extra = carry ? await carry() : {};
        if (extra) await start(script, 'read', extra, helpers); else b.disabled = false;
      } catch (err) { console.error(err); line.textContent = why(err); b.disabled = false; }
    } }, 'Read together');
    return h.el('span', { class: 'start-drama' }, b, said ? null : line);
  }

  /* ---- The join page ---- */

  function render(r, helpers) {
    h = helpers;
    const my = ++token;
    const body = document.getElementById('readroom-body');
    const raw = r.p.get('read-room') || '';
    const code = R.normalizeCode(raw);
    const screen = r.p.has('screen');
    document.body.classList.remove('reading');
    document.body.classList.toggle('read-screen', screen);
    h.setTitle(screen ? 'Screen' : code ? 'Read together' : 'Join');
    if (screen && raw.toLowerCase() === 'pair') { pairScreen(body, my); return; }
    if (raw.toLowerCase() === 'parts') { PartsUI.render(body, h); return; }
    if (!code) {
      // `/read` with no code is the address a share card names and Record's Join with a code: what a code is, then the field.
      const form = joinForm(h);
      const kind = (name, words) => h.el('div', {}, h.el('dt', { class: 'body-strong' }, name), h.el('dd', { class: 'body' }, words));
      const view = page(h.el('h1', { class: 'section-header rr-h', tabindex: '-1' }, form ? 'Join' : 'Read together'),
        raw && !screen ? h.el('p', { class: 'body refusal', role: 'alert' }, R.refusal('bad_code')) : null,
        form ? h.el('dl', { class: 'join-kinds' },
          kind('A reading', 'Read a play aloud with others. The code is six letters and numbers, from whoever started it.'),
          kind('A class', 'Open the parts you were given. The code is eight letters and numbers, from your teacher.')) : null,
        form);
      body.replaceChildren(view);
      // Your parts is offered only where this device holds a seat.
      PlaysUI.openStore().then((store) => {
        if (my === token && PartsUI.seatKeys(store).length) view.append(h.el('a', { class: 'btn btn-ghost', href: '?read-room=parts' }, 'Your parts'));
      }).catch((e) => console.error(e));
      // After the router has focused the heading.
      if (form) setTimeout(() => { if (my === token) form.querySelector('input').focus(); }, 0);
      return;
    }
    body.replaceChildren(h.stateBox('loading'));
    session.resume(code).then((back) => {
      if (my !== token) return;
      if (back && (session.state().role === 'screen') === screen) follow(body, my, screen);
      else joinPage(body, my, code, screen);
    });
  }

  function page(...kids) {
    return h.el('div', { class: 'rr-page' }, ...kids);
  }

  function joinPage(body, my, code, screen) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const slot = h.el('div', { class: 'rr-slot' });
    const offline = API.isOffline();
    const go = h.el('button', { type: 'button', class: 'btn btn-primary rr-go', disabled: offline || !API.read.available() }, screen ? 'Show here' : 'Join');
    // An adult reads under an optional name ("Waiting for Ann", "Ann is reading"); a class's names are its seats.
    const name = h.el('input', { class: 'field-input rr-name-input', type: 'text', maxlength: String(R.NAME_MAX), autocomplete: 'nickname',
      placeholder: 'Your name', 'aria-label': 'Your name, optional', value: chosenName() });
    const nameRow = screen ? null : h.el('label', { class: 'rr-name-field' }, name);
    if (offline) line.textContent = R.refusal('offline');
    else if (!API.read.available()) line.textContent = R.refusal('not_configured');
    go.addEventListener('click', async () => {
      go.disabled = true; line.textContent = '';
      try {
        if (screen) { await session.join(code, { role: 'screen' }); return done(); }
        for (const s of seats()) {
          try { await session.join(code, { seat: s.seat, seat_key: s.seat_key }); return done(); } catch (err) {
            if (codeOf(err) === 'seat_key_required') dropSeat(s.class_id);
            else if (!['seat_required', 'seat_in_use'].includes(codeOf(err))) throw err;
          }
        }
        const typed = name.value.trim();
        await session.join(code, typed ? { name: typed } : {});
        keepName(typed);
        return done();
      } catch (err) {
        if (my !== token) return;
        if (codeOf(err) === 'seat_required') { classStep(slot, my, code, line); go.hidden = true; if (nameRow) nameRow.hidden = true; return; }
        console.error(err);
        line.textContent = R.refusal(codeOf(err));
        go.disabled = false;
      }
    });
    const done = () => { if (my === token) follow(body, my, screen); };
    body.replaceChildren(page(
      h.el('h1', { class: 'section-header rr-h', tabindex: '-1' }, screen ? 'Screen' : 'Read together'),
      codeBlock(code), nameRow, h.el('div', { class: 'actions' }, go), slot, line,
      screen ? null : h.el('a', { class: 'btn btn-ghost', href: '?read-room=parts' }, 'Your parts')));
    // A class's link carried its code (W06): no second code to type, so no first press either.
    if (!screen && !go.disabled && (held() || {}).room === code) go.click();
  }

  /* ---- Join's one field (PLAYS-DESIGN §12.1 rule 2): a reading's code, a class's code, or a link ---- */

  const NOT_A_CODE = 'That is not a code. Check it and try again.';
  function joinForm(helpers) {
    h = helpers;
    if (document.documentElement.classList.contains('tv')) return null;
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const input = h.el('input', { class: 'field-input join-input', id: 'join-code', type: 'text', maxlength: '300', autocomplete: 'off', autocapitalize: 'characters',
      spellcheck: 'false', enterkeyhint: 'go' });
    const go = h.el('button', { type: 'submit', class: 'btn btn-primary', disabled: true }, 'Join');
    let busy = false;
    const rest = () => { busy = false; go.disabled = !input.value.trim(); go.removeAttribute('aria-busy'); go.removeAttribute('aria-label'); go.replaceChildren('Join'); };
    const wait = () => { busy = true; go.disabled = true; go.setAttribute('aria-busy', 'true'); go.setAttribute('aria-label', 'Join'); go.replaceChildren(h.el('span', { class: 'spinner', 'aria-hidden': 'true' })); };
    const refuse = (words) => { line.textContent = words; rest(); };
    input.addEventListener('input', () => { line.textContent = ''; if (!busy) rest(); });
    return h.el('form', { class: 'join-form', onsubmit: async (e) => {
      e.preventDefault();
      line.textContent = '';
      if (busy) return;
      if (!input.value.trim()) { input.focus(); return; }
      const t = JoinCore.target(input.value, location.host);
      if (!t) return refuse(NOT_A_CODE);
      if (t.kind === 'link') { location.assign(t.href); return; }
      if (API.isOffline()) return refuse(R.refusal('offline'));
      if (!API.read.available()) return refuse(R.refusal('not_configured'));
      wait();
      try {
        if (t.kind === 'class') {
          await classWay(t.code);
          holdClass(t.code);
          h.navigate('?read-room=parts');
        } else {
          // A poll with no key joins nothing: it says only whether the room is there.
          const gone = await API.read.poll(t.code, null).then(() => null, (err) => (['no_such_room', 'room_ended', 'rate_limited'].includes(codeOf(err)) ? codeOf(err) : null));
          if (gone) return refuse(R.refusal(gone));
          if (t.classCode) holdClass(t.classCode, t.code);
          h.navigate(`?read-room=${t.code}`);
        }
      } catch (err) {
        console.error(err);
        refuse(R.refusal(err.status === 404 ? 'class_not_found' : codeOf(err)));
      }
    } }, h.el('label', { class: 'body-strong', for: 'join-code' }, 'Code'), h.el('div', { class: 'join-row' }, input, go), line);
  }

  /**
   * Which way a class lets a student in (PLAYS-DESIGN §12.4): 'card' (the code and the PIN on a seat
   * card) or 'name' (the class's names). Asked as a join with no PIN, which names nobody and writes
   * nothing; any other answer is thrown with its code.
   */
  async function classWay(classCode) {
    try { await API.plays.seatJoin(classCode, ''); } catch (err) {
      if (codeOf(err) === 'seat_pin_required') return 'card';
      if (codeOf(err) === 'seat_required') return 'name';
      throw err.status === 404 ? Object.assign(err, { code: 'class_not_found' }) : err;
    }
    return 'card';
  }

  /**
   * The seat card door: the PIN, then the seat. `onSeat(got)` takes the Worker's answer (`seat_key`,
   * `seat`, `class`); the seat's name is first seen there. Each state is one sentence in `line`.
   */
  function pinStep(box, classCode, { alive, onSeat, line, helpers = null }) {
    if (helpers) h = helpers;
    const input = h.el('input', { class: 'field-input pin-input tabular', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4',
      autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': 'PIN', placeholder: 'PIN', required: true });
    const go = h.el('button', { type: 'submit', class: 'btn btn-primary' }, 'Join');
    const form = h.el('form', { class: 'take-form pin-form', onsubmit: async (e) => {
      e.preventDefault();
      line.textContent = '';
      const pin = R.cleanPin(input.value);
      if (!pin) { line.textContent = R.refusal('seat_pin_required'); input.focus(); return; }
      if (API.isOffline()) { line.textContent = R.refusal('offline'); return; }
      go.disabled = true; form.setAttribute('aria-busy', 'true');
      try {
        const got = await API.plays.seatJoin(classCode, pin);
        if (!alive()) return;
        await onSeat(got);
      } catch (err) {
        if (!alive()) return;
        const code = codeOf(err);
        if (!['seat_pin_wrong', 'seat_pin_locked', 'seat_in_use', 'offline', 'rate_limited'].includes(code)) console.error(err);
        line.textContent = code === 'seat_in_use' ? `${R.refusal('seat_in_use')} Your teacher can free it.` : R.refusal(code);
        if (code === 'seat_pin_wrong') input.value = '';
        input.focus();
      } finally {
        go.disabled = false; form.removeAttribute('aria-busy');
      }
    } }, input, go);
    box.replaceChildren(form);
    input.focus();
    return form;
  }

  /** A class room: the class code, then the PIN on a seat card or the class's names (no account, no typing a name). */
  function classStep(slot, my, code, line) {
    const input = h.el('input', { class: 'field-input class-code-input', type: 'text', maxlength: '12', autocomplete: 'off',
      autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Class code', placeholder: 'Class code', required: true });
    const next = h.el('button', { type: 'submit', class: 'btn btn-primary' }, 'Next');
    const names = h.el('div', { class: 'rr-names' });
    const form = h.el('form', { class: 'take-form', onsubmit: async (e) => {
      e.preventDefault(); next.disabled = true; line.textContent = '';
      try {
        if ((await classWay(input.value)) === 'card') {
          if (my !== token) return;
          form.hidden = true;
          pinStep(names, input.value, { line, alive: () => my === token, onSeat: async (got) => {
            keepSeat({ class_id: got.class.id, seat: got.seat.id, seat_key: got.seat_key, label: got.seat.label, code: JoinCore.clean(input.value) });
            await session.join(code, { seat: got.seat.id, seat_key: got.seat_key });
            if (my === token) follow(document.getElementById('readroom-body'), my, false);
          } });
          return;
        }
        const list = await API.plays.seatList(input.value);
        if (my !== token) return;
        form.hidden = true;
        pickName(names, my, code, input.value, list, line);
      } catch (err) { console.error(err); line.textContent = R.refusal(err.status === 404 ? 'class_not_found' : codeOf(err)); next.disabled = false; }
    } }, input, next);
    slot.replaceChildren(form, names);
    input.focus();
    const door = seatDoor();
    const held = door ? door.classCode : heldClass();
    if (held) { input.value = held; form.requestSubmit(); }
  }

  /** DEBUG doors `?read-part=<role name>` (claim it once in the room) and `?read-record=1` (then arm Record; the bench's stub microphone), local pages only. */
  function roomDoor() {
    if (typeof location === 'undefined' || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return {};
    const p = params();
    return { part: p.get('read-part') || null, record: p.get('read-record') === '1' };
  }

  /** The `?seat=<class code>:<seat id or label>` door picks that name without a person at the form; local pages only, so no shared link carries one. */
  function seatDoor() {
    if (typeof location === 'undefined' || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return null;
    const v = new URLSearchParams(location.search).get('seat') || '';
    const i = v.indexOf(':');
    return i > 0 ? { classCode: v.slice(0, i), seat: v.slice(i + 1) } : null;
  }

  function pickName(box, my, roomCode, classCode, list, line) {
    const ul = h.el('ul', { class: 'rr-name-list', 'aria-label': 'Names' });
    const claim = async (s, move, btn) => {
      btn.disabled = true; line.textContent = '';
      try {
        const got = await API.plays.seatClaim(classCode, s.id, move);
        keepSeat({ class_id: got.class.id, seat: got.seat.id || s.id, seat_key: got.seat_key, label: s.label });
        await session.join(roomCode, { seat: got.seat.id || s.id, seat_key: got.seat_key });
        if (my === token) follow(document.getElementById('readroom-body'), my, false);
      } catch (err) {
        if (my !== token) return;
        btn.disabled = false;
        if (codeOf(err) === 'seat_in_use') {
          line.replaceChildren(R.refusal('seat_in_use'), ' ',
            h.el('button', { type: 'button', class: 'btn btn-way', onclick: (e) => claim(s, true, e.currentTarget) }, 'Move here'));
          return;
        }
        console.error(err);
        line.textContent = R.refusal(codeOf(err));
      }
    };
    const door = seatDoor();
    for (const s of list.seats || []) {
      const b = h.el('button', { type: 'button', class: 'btn rr-name' }, s.label);
      b.addEventListener('click', () => claim(s, false, b));
      ul.append(h.el('li', {}, b));
      if (door && (s.id === door.seat || s.label === door.seat)) setTimeout(() => claim(s, true, b), 0);
    }
    box.replaceChildren(h.el('h2', { class: 'section-header' }, list.class ? list.class.name : 'Names'),
      (list.seats || []).length ? ul : h.el('p', { class: 'caption' }, 'No names yet.'));
  }

  /* ---- Following: the reader with a room attached ---- */

  async function follow(body, my, screen) {
    const snap = session.state().snap;
    body.replaceChildren(h.stateBox('loading'));
    let script = null;
    try {
      const store = await PlaysUI.openStore().catch(() => null);
      script = await PlaysShare.scriptOf({ api: API, store, id: snap.script_id, revision: snap.script_revision,
        who: { room: snap.code, key: session.state().key, pid: snap.production_id || null }, fit: PlaysShare.fits.room(snap) });
      // A room of one scene reads only the scene (PLAYS-DESIGN §2.12).
      if (script && snap.range) script = C.scoped({ range: snap.range }, script);
    } catch (err) {
      if (my !== token) return;
      console.error(err);
      if (codeOf(err) === 'revision_mismatch') body.replaceChildren(page(h.el('p', { class: 'body refusal', role: 'alert' }, R.refusal('revision_mismatch'))));
      else body.replaceChildren(page(h.stateBox(h.problem(err), { text: PlaysShare.scriptLine(err) || null, retry: codeOf(err) === 'script_removed' ? null : () => follow(body, my, screen) })));
      return;
    }
    if (my !== token) return;
    h.setTitle(script.title);
    if (screen) { screenView(body, my, script); return; }
    document.body.classList.add('reading');
    Reader.open(body, script, { onClose: leave, navigate: h.navigate, room: { code: snap.code, attach: (api) => roomBar(api, script) } });
  }

  /** Leaving lands where the person came from (W36): a class's teacher on the class page, anyone else a step back, a cold link on Record. */
  function leave() {
    const s = session.state().snap;
    const cls = s && s.kind === 'class' && s.class_id && s.you && s.you.owner ? s.class_id : null;
    session.leave();
    Reader.close();
    if (cls) h.navigate(`?class=${encodeURIComponent(cls)}`, true);
    else if (h.inApp && h.inApp()) history.back();
    else h.navigate('?view=record', true);
  }

  /** The room bar (§4.17 items 3-6): one fact, presence, and for the leader Back, Next and the Reading disclosure. */
  function roomBar(api, script) {
    const cast = castOf(script);
    const starts = sceneStarts(script);
    const el = api.el;
    const fact = el('p', { class: 'caption rr-fact', role: 'status', 'aria-live': 'polite' });
    const people = el('button', { type: 'button', class: 'btn btn-way tabular rr-here', 'aria-haspopup': 'dialog', onclick: () => peopleSheet(api).showModal() });
    const warn = el('p', { class: 'caption rr-warn', role: 'alert' });
    // Not in the live region: it changes every second.
    const took = el('span', { class: 'caption tabular rr-took', hidden: true });
    let tookClock = null;
    const paintTook = () => {
      const st = session.state();
      const s = st.snap;
      const line = !st.ended && s && s.mode === 'read' ? R.tableTime(s.read_at, Date.now() + (st.offset || 0), C.minutesOf(script)) : null;
      took.hidden = !line;
      took.textContent = line || '';
      if (line && !tookClock) tookClock = setInterval(() => { if (bar.isConnected) paintTook(); else clearInterval(tookClock); }, 1000);
      if (!line && tookClock) { clearInterval(tookClock); tookClock = null; }
    };
    const back = el('button', { type: 'button', class: 'btn rr-back' }, 'Back');
    const next = el('button', { type: 'button', class: 'btn btn-primary rr-next' }, 'Next');
    const again = el('button', { type: 'button', class: 'btn btn-way rr-again', hidden: true }, 'Again');
    const skip = el('button', { type: 'button', class: 'btn btn-way', hidden: true }, 'Skip');
    const parts = el('button', { type: 'button', class: 'btn btn-way rr-parts', hidden: true }, 'Parts');
    const lead = el('div', { class: 'rr-lead', hidden: true }, back, again, next);
    const modeBox = el('div', { class: 'rr-mode', hidden: true });
    const menu = el('details', { class: 'rr-menu', hidden: true });
    const recRow = el('div', { class: 'rr-row rr-rec', hidden: true });
    let roomStore = null;
    const sound = ReadSound.holder({ el, script, session, store: () => roomStore, root: api.root, send: (m) => send(m) });
    const bar = el('div', { class: 'rr-bar', role: 'region', 'aria-label': 'Reading together' },
      el('div', { class: 'rr-row' }, fact, took, skip, sound.take, parts, people), sound.node, recRow, warn, modeBox, el('div', { class: 'rr-row rr-row-lead' }, lead, menu));
    api.footer.before(bar);
    let lastCursor = null;
    let lastMine = null;
    let lastMode = null;
    // Record in the room (PLAYS-DESIGN §12.10): the take machinery on this device, made once the store is open.
    let rr = null;
    let litRec = null;
    // The take being recorded here: its engine (the level, the overrun), its start, its meter, the page guard (§4.7).
    let eng = null;
    let recAt = { line: null, t0: 0 };
    let recClock = null;
    let guard = null;
    const recMeter = el('div', { class: 'pl-meter st-meter rr-meter', 'aria-hidden': 'true' }, Array.from({ length: 24 }, () => el('i')));
    const drawLevel = (levels) => {
      const bars = recMeter.children;
      const shown = levels.slice(-bars.length);
      for (let i = 0; i < bars.length; i++) { const v = shown[i - (bars.length - shown.length)]; bars[i].style.height = `${Math.max(3, Math.round(22 * (v || 0)))}px`; }
    };
    const recTime = () => { const sec = Math.floor((Date.now() - recAt.t0) / 1000); return `Recording ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
    PlaysUI.openStore().then((store) => {
      if (!bar.isConnected) return;
      roomStore = store;
      rr = ReadRecord.make({
        api: API, store, session, script, cast,
        engine: (o) => {
          eng = RecordingSession.create({ ...o, audio: LiveAudio.create({ muted: muted() }), voice: StandInVoice.create({ muted: true }),
            announce: async (text = 'Your line') => { LiveAudio.announce(text); }, onChange: () => paint('rec') });
          eng.onLevel = drawLevel;
          return eng;
        },
        onChange: () => paint('rec'),
        diag: (line) => { if (params().get('readdiag') === '1') console.log('[readdiag]', 'rec', line, 'at', Date.now(), 'offset', session.state().offset); },
        trace: (...words) => { if (params().get('readdiag') === '1') console.log('[readdiag]', ...words); },
      });
      guard = LiveAudio.guard({ active: () => rr.state().armed, open: () => !!rr.state().recording, leave: () => rr.pause('hidden') });
      rr.resume();
      const door = roomDoor();
      if (door.part) send({ type: 'claim', part: door.part.startsWith('role:') ? door.part : `role:${door.part}` });
      if (door.record) setTimeout(() => rr.arm(), door.part ? 1000 : 0);
      // One microphone is the default for an under-13 class (§12.10 item 6): no child's voice leaves a device.
      const s0 = session.state().snap;
      if (s0 && s0.kind === 'class' && s0.class_id && s0.you && s0.you.receives) {
        API.plays.klass(s0.class_id).then((c) => { if (c && c.under13 && rr) rr.setOneMic(true); }).catch(() => {});
      }
      paint('snapshot');
    }).catch((e) => console.error('room store', e));

    const send = (msg) => session.send(msg).catch((err) => { if (codeOf(err) !== 'stale') warn.textContent = R.refusal(codeOf(err)); });
    const move = (delta) => {
      const s = session.state().snap;
      if (!s || !s.you || !s.you.leads) return;
      const line = R.step(cast, s.cursor, delta);
      if (line) send({ type: 'cursor', line, base: s.cursor_gen });
    };
    back.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    skip.addEventListener('click', () => move(1));
    again.addEventListener('click', () => {
      const s = session.state().snap;
      const line = R.sceneStart(cast, s.cursor, starts);
      if (line && line !== s.cursor) send({ type: 'cursor', line, base: s.cursor_gen });
    });
    parts.addEventListener('click', () => partsSheet(api, script, cast).showModal());

    function paintMenu(s) {
      const radio = (value, label) => el('label', { class: 'check' },
        el('input', { type: 'radio', name: 'rr-mode', value, checked: s.mode === value, onchange: () => send({ type: 'mode', mode: value }) }),
        el('span', { class: 'body' }, label));
      const lock = el('input', { type: 'checkbox', checked: !!s.locked, onchange: (e) => send({ type: 'lock', locked: e.currentTarget.checked }) });
      const openParts = el('input', { type: 'checkbox', checked: !!s.read_open, onchange: (e) => send({ type: 'read-open', open: e.currentTarget.checked }) });
      // The leader's mode is on the bar itself (December 2026 audit W25), not inside the Reading disclosure.
      modeBox.replaceChildren(el('fieldset', { class: 'rd-choice rr-modes' }, el('legend', { class: 'caption' }, 'Mode'), radio('read', 'Table read'), radio('rehearse', 'Rehearse'), radio('record', 'Record')));
      menu.replaceChildren(el('summary', { class: 'btn btn-ghost' }, 'Reading'),
        el('div', { class: 'rr-menu-body' },
          goToLine(el, script, send),
          s.mode === 'record' && rr ? el('label', { class: 'check' },
            el('input', { type: 'checkbox', checked: rr.state().oneMic, onchange: (e) => rr.setOneMic(e.currentTarget.checked) }),
            el('span', { class: 'body' }, 'Record every line here')) : null,
          el('label', { class: 'check' }, lock, el('span', { class: 'body' }, 'Lock joining')),
          el('label', { class: 'check' }, openParts, el('span', { class: 'body' }, 'Read open parts')),
          el('a', { class: 'btn btn-ghost', href: `?read-room=${s.code}&screen=1`, target: '_blank', rel: 'noopener' }, 'Open the screen'),
          addScreen(el, s),
          el('button', { type: 'button', class: 'btn btn-ghost rr-end', onclick: () => { if (confirm('End the reading for everyone?')) send({ type: 'end' }); } }, 'End the reading')));
    }

    /** The leader's Go to line (§2.7 rule 11a): the number on the page moves the room there. */
    function goToLine(el, script, send) {
      const lines = (script.whole || script).lines;
      const n = el('input', { type: 'number', class: 'field-input rr-goline', min: '1', max: String(lines.length), inputmode: 'numeric', 'aria-label': 'Line number' });
      return el('form', { class: 'rr-go', onsubmit: (e) => {
        e.preventDefault();
        const line = lines[Number(n.value) - 1];
        const snap = session.state().snap;
        if (line && snap) { send({ type: 'cursor', line: line.id, base: snap.cursor_gen }); e.currentTarget.closest('details').open = false; }
      } }, el('label', { class: 'caption' }, 'Go to line'), n, el('button', { type: 'submit', class: 'btn' }, 'Go'));
    }

    /** The Record row (§12.10 items 1-4): Start recording, Recording with Stop, who is reading, waiting takes, Takes. */
    function paintRec(s) {
      const on = s.mode === 'record' && !!rr && !!s.you && s.you.role === 'reader';
      recRow.hidden = !on;
      const r = rr ? rr.state() : null;
      const node = r && r.recording ? api.line(r.recording) : null;
      if (litRec && litRec !== node) litRec.classList.remove('rd-rec');
      if (node) node.classList.add('rd-rec');
      litRec = node;
      if (guard) guard.sync();
      if (!r || !r.recording) { clearInterval(recClock); recClock = null; }
      if (!on) return;
      const room = R.roomOf(s);
      const receives = !!s.you.receives;
      const mine = R.mineIndexes(room, cast, s.you);
      const records = (mine.length > 0 && !receives) || (receives && (r.oneMic || mine.some((i) => R.isEveryone(room, cast[i][1]))));
      const kids = [];
      const said = r.failed ? C.micRefusal(r.failed, 'Allow the microphone for this site.') : C.micRefusal(r.notice);
      if (r.recording) {
        if (recAt.line !== r.recording) recAt = { line: r.recording, t0: Date.now() };
        const time = el('p', { class: 'body-strong rr-rec-time tabular', role: 'status' }, recTime());
        if (!recClock) recClock = setInterval(() => { const t = recRow.querySelector('.rr-rec-time'); if (t) t.textContent = recTime(); }, 500);
        kids.push(el('span', { class: 'rr-rec-dot', 'aria-hidden': 'true' }), time, recMeter,
          el('button', { type: 'button', class: `btn rr-stop${eng && eng.overrun ? ' st-nudge' : ''}`, onclick: () => rr.stop() }, 'Stop'));
      } else if (records && !r.armed) {
        recAt = { line: null, t0: 0 };
        if (eng && eng.phase.kind === 'check') kids.push(MicCheck.view());
        else kids.push(el('button', { type: 'button', class: 'btn btn-record', onclick: () => { if (typeof Player !== 'undefined' && Player.pause) Player.pause(); rr.arm(); } }, r.failed ? 'Try again' : 'Start recording'));
        if (said) kids.push(el('p', { class: 'caption refusal', role: 'alert' }, said));
      } else {
        recAt = { line: null, t0: 0 };
        if (said) {
          kids.push(!r.failed && C.isTakeFault(r.notice) ? el('p', { class: 'caption st-fault', role: 'status' }, said)
            : el('p', { class: 'caption refusal', role: 'alert' }, said));
        }
        const reads = s.reads_now;
        const held = reads && (reads.everyone || (s.kind === 'class' ? !!reads.seat : !!reads.holder));
        const mineNow = s.next_mine && s.next_mine.in === 0;
        if (held && !mineNow && !(s.done || []).includes(s.cursor)) kids.push(el('p', { class: 'caption rr-quiet' }, 'Quiet while others record'));
      }
      if (r.outbox.length) kids.push(el('span', { class: 'caption tabular' }, r.outbox.length === 1 ? '1 take on this device' : `${num.format(r.outbox.length)} takes on this device`));
      if (receives) kids.push(el('button', { type: 'button', class: 'btn btn-way rr-takes', onclick: () => takesSheet(api, script, cast, rr).showModal() }, 'Takes'));
      recRow.replaceChildren(...kids);
    }

    function paint(kind) {
      const st = session.state();
      const s = st.snap;
      paintTook();
      if (st.ended) {
        bar.replaceChildren(el('div', { class: 'rr-row' }, el('p', { class: 'body rr-fact', role: 'alert' }, R.refusal(st.ended === 'room_ended' ? 'room_ended' : st.ended)),
          el('button', { type: 'button', class: 'btn', onclick: leave }, 'Close')));
        return;
      }
      if (!s) return;
      const room = R.roomOf(s);
      const mine = R.mineIndexes(room, cast, s.you);
      const key = mine.join(',');
      if (key !== lastMine || s.mode !== lastMode) {
        if (key !== lastMine) api.setMine(mine);
        api.hideAllowed(s.mode === 'rehearse');
        lastMine = key; lastMode = s.mode;
      }
      if (s.cursor !== lastCursor) { api.follow(s.cursor); lastCursor = s.cursor; }
      const leads = !!(s.you && s.you.leads);
      const reads = s.reads_now;
      const away = leads && reads && reads.seat && !reads.members.length && (!s.you || s.you.seat !== reads.seat);
      if (s.waiting_for_leader && !leads) {
        const who = s.kind === 'class' ? R.waitingFor(s) : null;
        fact.textContent = who ? `Waiting for ${who}` : s.kind === 'class' ? 'Waiting for the teacher' : 'Waiting for the leader';
      } else if (away) {
        fact.textContent = `${seatLabel(s, reads.seat) || 'A reader'}’s device is away`;
      } else {
        const n = R.nextLine(s.next_mine);
        const who = reads && (s.kind === 'class' ? (reads.seat ? seatLabel(s, reads.seat) : null) : null);
        const open = reads && !reads.everyone && (s.kind === 'class' ? !reads.seat : !reads.holder);
        const mineNow = s.next_mine && s.next_mine.in === 0;
        const named = s.mode === 'record' && !mineNow ? R.readerName(s, reads) : null;
        fact.textContent = named ? [`${named} is reading`, n].filter(Boolean).join(' · ')
          : n || (reads ? [C.partTitle(reads.part), who, open ? 'Open' : null].filter(Boolean).join(' · ') : '');
      }
      paintRec(s);
      sound.paint(s);
      skip.hidden = !away;
      people.textContent = `${num.format(s.present)} here`;
      // A class's casting is the teacher's; its leader has the sheet for Everyone alone (§12.3 mode 0).
      parts.hidden = !s.you || s.you.role !== 'reader' || (s.kind !== 'adult' && !(leads && groupParts(script).length));
      lead.hidden = !leads;
      menu.hidden = !leads;
      modeBox.hidden = !leads;
      again.hidden = !leads || s.mode !== 'rehearse';
      back.disabled = !R.step(cast, s.cursor, -1);
      next.disabled = !R.step(cast, s.cursor, 1);
      if (leads && (kind === 'snapshot' || !menu.firstChild) && !menu.open) paintMenu(s);
      const w = st.slow ? 'Slow connection' : st.error === 'offline' ? R.refusal('offline') : '';
      if (kind !== 'refused') warn.textContent = w;
    }

    const off = session.onChange((kind, detail) => {
      if (kind === 'refused') { if (detail.code !== 'stale') warn.textContent = R.refusal(detail.code); return; }
      paint(kind);
    });
    paint('snapshot');
    // Whoever opens a room alone is shown how the others get in, once (W02).
    const s1 = session.state().snap;
    const door0 = roomDoor();
    if (s1 && s1.you && s1.you.leads && s1.present <= 1 && !door0.part && !door0.record && firstSight(s1.code)) {
      requestAnimationFrame(() => { if (bar.isConnected && !document.querySelector('dialog[open]')) peopleSheet(api).showModal(); });
    }

    return {
      /** The leader's keys and a pedal: forward and back, never while typing or on a focused button. */
      key(e) {
        const s = session.state().snap;
        if (sound.key(e)) return true;
        if (!s || !s.you || !s.you.leads || session.state().ended) return false;
        const t = e.target;
        if (t && t.closest && t.closest('button, a, summary, details[open]') && (e.key === ' ' || e.key === 'Enter')) return false;
        if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { move(1); return true; }
        if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { move(-1); return true; }
        return false;
      },
      detach() { off(); clearInterval(recClock); if (rr) rr.detach(); if (guard) guard.release(); if (litRec) litRec.classList.remove('rd-rec'); bar.remove(); },
    };
  }

  /** The leader's Add a screen (§12.10 item 9): the code a TV shows, typed here. */
  function addScreen(el, s) {
    const input = el('input', { class: 'field-input rr-pair-input', type: 'text', maxlength: '9', autocomplete: 'off', autocapitalize: 'characters',
      spellcheck: 'false', placeholder: 'Code on the TV', 'aria-label': 'Code on the TV' });
    const line = el('p', { class: 'caption refusal', role: 'alert' });
    const add = el('button', { type: 'submit', class: 'btn' }, 'Add a screen');
    return el('form', { class: 'rr-pair', onsubmit: async (e) => {
      e.preventDefault(); add.disabled = true; line.textContent = '';
      try {
        await API.read.attachScreen(s.code, session.state().key, input.value);
        input.value = '';
        line.className = 'caption'; line.textContent = 'Screen added.';
      } catch (err) { line.className = 'caption refusal'; line.textContent = R.refusal(codeOf(err)); }
      add.disabled = false;
    } }, input, add, line);
  }

  /**
   * The receiver's Takes (§12.10 items 4-5): counts per reader, each speaking line's state with Play
   * and Again (and Approve / Again, with an optional note, in a class production), then Listen through, Export,
   * and, in a class of 13 and over, Publish under my name. Counts, never a ranking.
   */
  function takesSheet(api, script, cast, rr) {
    const el = api.el;
    const lines = el('ol', { class: 'rr-take-list' });
    const counts = el('p', { class: 'caption tabular rr-counts' });
    const foot = el('div', { class: 'rr-take-foot' });
    const line = el('p', { class: 'caption refusal', role: 'alert' });
    let player = null;
    let listen = null;
    let klass = null;
    let drawn = null;
    const dlg = el('dialog', { class: 'rd-sheet rr-takes-sheet', 'aria-label': 'Takes' },
      el('div', { class: 'rd-sheet-head' }, el('h2', { class: 'section-header' }, 'Takes'),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => dlg.close() }, 'Done')), counts, lines, foot, line);
    const byId = new Map(script.lines.map((l) => [l.id, l]));
    const label = (snap, c) => (c.seat ? seatLabel(snap, c.seat) : ((snap.members || []).find((m) => m.id === c.holder) || {}).name) || null;
    const send = (msg) => session.send(msg).catch((e) => { line.textContent = R.refusal(codeOf(e)); });
    const STATE = { recorded: 'Recorded', waiting: 'Waiting', open: 'Open' };
    async function hear(t) {
      if (player) { player.pause(); player = null; }
      const bytes = await rr.ensureProduction().then((p) => PlaysUI.openStore().then((store) => store.readTake(p.id, t.file)));
      player = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })));
      player.muted = muted();
      player.play().catch(() => {});
    }
    function paint() {
      const s = session.state().snap;
      if (!s) return;
      const p = rr.production();
      const arrived = rr.arrivedLines();
      const { rows, counts: per } = R.takeRows(s, cast, arrived, C.isSpeaking);
      // A row being typed in or held open is never rebuilt, and an unchanged list is not redrawn (W40).
      const sig = JSON.stringify([per, rows.map((r) => [r.line, r.state, p && p.chosen[r.line]]), !!klass, p ? p.takes.length : -1]);
      const held = lines.contains(document.activeElement) || !!lines.querySelector('details[open]');
      if (sig === drawn || held) return;
      drawn = sig;
      counts.textContent = per.map((c) => `${label(s, c) || 'A reader'} ${num.format(c.recorded)} of ${num.format(c.lines)}`).join(' · ');
      lines.replaceChildren(...rows.map((r) => {
        const l = byId.get(r.line);
        const words = (C.spokenText(l) || '').replaceAll('_', '');
        const who = r.seat ? seatLabel(s, r.seat) : ((s.members || []).find((m) => m.id === r.holder) || {}).name;
        const state = r.state === 'away' ? `On ${who || 'a reader'}’s device` : STATE[r.state];
        const take = p && p.chosen[r.line] ? p.takes.find((t) => t.id === p.chosen[r.line]) : null;
        const acts = [];
        if (take) acts.push(el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => hear(take) }, 'Play'));
        const again = () => send({ type: 'again', line: r.line, base: session.state().snap.cursor_gen });
        const reviewable = take && s.production_id && s.kind === 'class';
        if (reviewable) {
          const note = el('input', { class: 'field-input', type: 'text', maxlength: '500', placeholder: 'Note (optional)', 'aria-label': 'Note to the reader' });
          const fail = (er) => { line.textContent = R.refusal(codeOf(er)); };
          const words = el('div', { class: 'note-chips', role: 'group', 'aria-label': 'Notes' }, R.NOTE_WORDS.map((w) =>
            el('button', { type: 'button', class: 'os-chip os-plain', onclick: () => { note.value = R.addNote(note.value, w); } }, w)));
          acts.push(el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => API.plays.review(s.production_id, take.id, 'approved').then(() => { line.textContent = ''; }).catch(fail) }, 'Approve'),
            el('details', { class: 'rr-again-note' }, el('summary', { class: 'btn btn-ghost' }, 'Again'),
              el('form', { onsubmit: (e) => {
                e.preventDefault();
                const said = note.value.trim();
                (said ? API.plays.review(s.production_id, take.id, 'again', said) : Promise.resolve()).then(again).catch(fail);
              } }, words, note, el('button', { type: 'submit', class: 'btn' }, 'Send'))));
        } else if (r.state === 'recorded' || r.state === 'away') {
          acts.push(el('button', { type: 'button', class: 'btn btn-ghost', onclick: again }, 'Again'));
        }
        return el('li', { class: 'rr-take-row', dataset: { state: r.state, line: r.line } },
          el('div', { class: 'cast-main' }, el('span', { class: 'body-strong' }, C.partTitle(r.part)), el('span', { class: 'caption rr-take-words' }, words)),
          el('span', { class: 'caption rr-take-state' }, state), el('div', { class: 'rr-take-acts' }, ...acts));
      }));
      paintFoot(s, p);
    }
    function paintFoot(s, p) {
      const kids = [];
      if (p) {
        const lis = el('button', { type: 'button', class: 'btn btn-primary', onclick: () => {
          if (listen && listen.playing) { listen.stop(); return; }
          PlaysUI.openStore().then((store) => {
            listen = ListenThrough.create({ production: store.production(p.id), script, store, audio: LiveAudio.create({ muted: muted() }),
              voice: StandInVoice.create({ muted: muted() }), onChange: () => { lis.textContent = listen.playing ? 'Stop' : 'Listen through'; } });
            listen.play();
          });
        } }, listen && listen.playing ? 'Stop' : 'Listen through');
        kids.push(lis);
        if (C.isComplete(p, script)) {
          kids.push(el('button', { type: 'button', class: 'btn', onclick: () => PlaysUI.openStore().then((store) => store.exportMix(p.id, LiveAudio.offlineContext)).catch(() => { line.textContent = 'The mix did not save.'; }) }, 'Save a copy'));
        }
      }
      if (s.kind === 'class' && s.production_id) {
        if (klass && klass.under13) kids.push(el('p', { class: 'caption refusal' }, 'An under-13 class never publishes.'));
        else if (PlaysShare.isOwnId(s.script_id)) kids.push(el('p', { class: 'caption' }, 'This script can’t be published.'));
        else if (klass && p && C.isComplete(p, script)) kids.push(publishForm(el, s, line));
      }
      foot.replaceChildren(...kids);
    }
    if (session.state().snap.kind === 'class' && session.state().snap.class_id) {
      API.plays.klass(session.state().snap.class_id).then((c) => { klass = c; paint(); }).catch(() => {});
    }
    const off = session.onChange(paint);
    const offRec = setInterval(paint, 2000);
    // Open at the line the room is on, so the leader starts where the reading is.
    requestAnimationFrame(() => { const at = lines.querySelector(`[data-line="${CSS.escape(session.state().snap.cursor)}"]`); if (at) at.scrollIntoView({ block: 'center' }); });
    dlg.addEventListener('close', () => { off(); clearInterval(offRec); if (player) player.pause(); if (listen) listen.stop(); dlg.remove(); });
    api.root.append(dlg);
    paint();
    return dlg;
  }

  /** Publish under my name (§12.10 item 5): the credit name, the CC0 consent, then each line's file from this device. */
  function publishForm(el, s, line) {
    const credit = el('input', { class: 'field-input', type: 'text', maxlength: '40', value: chosenName(), placeholder: 'Credit name', 'aria-label': 'Credit name' });
    const agree = el('input', { type: 'checkbox' });
    // Decision 084 (owner 2026-11-21): both confirmations, then the teacher's own CC0 consent.
    const performers = el('input', { type: 'checkbox' });
    const release = el('input', { type: 'checkbox' });
    const terms = el('p', { class: 'caption' });
    const go = el('button', { type: 'submit', class: 'btn btn-primary', disabled: true }, 'Publish under my name');
    let consent = null;
    API.plays.consent().then((c) => { consent = c; terms.textContent = c.publishes === true ? c.text : 'Publishing opens when the Ear Drama archive account is connected.'; go.disabled = c.publishes !== true; }).catch(() => {});
    return el('form', { class: 'rr-publish', onsubmit: async (e) => {
      e.preventDefault();
      if (!performers.checked || !release.checked) { line.className = 'caption refusal'; line.textContent = R.refusal('confirmations_required'); return; }
      if (!agree.checked || !consent) return;
      go.disabled = true; line.textContent = '';
      try {
        await API.plays.agree(s.production_id, consent.version);
        await API.plays.publish(s.production_id, { credit_name: credit.value.trim(), performers_agreed: true, media_release: true });
        keepName(credit.value.trim());
        line.className = 'caption'; line.textContent = 'Queued for archive.org';
        sendFiles(s.production_id, line);
      } catch (err) { line.className = 'caption refusal'; line.textContent = R.refusal(codeOf(err)); go.disabled = false; }
    } }, credit,
      el('label', { class: 'check' }, performers, el('span', { class: 'body' }, 'Every performer agreed to publish.')),
      el('label', { class: 'check' }, release, el('span', { class: 'body' }, 'The school has a media release for each performer under 18.')),
      terms, el('label', { class: 'check' }, agree, el('span', { class: 'body' }, 'I agree')), go);
  }

  /** The director's device sends each line's chosen take to archive.org, one at a time; not laid out yet waits for the cron. */
  async function sendFiles(pid, line) {
    const store = await PlaysUI.openStore();
    const p = store.productions.find((x) => x.roomPid === pid);
    if (!p) return;
    for (const l of (await store.script(p)).lines) {
      const t = p.chosen[l.id] && p.takes.find((x) => x.id === p.chosen[l.id]);
      if (!t) continue;
      for (let tries = 0; tries < 30; tries++) {
        try { await API.plays.sendFile(pid, l.id, await store.readTake(p.id, t.file)); break; } catch (err) {
          if (codeOf(err) === 'already_sent') break;
          if (codeOf(err) === 'not_ready' || err.status === 503) { await new Promise((r) => setTimeout(r, 60000)); continue; }
          line.className = 'caption refusal'; line.textContent = R.refusal(codeOf(err)); return;
        }
      }
    }
    line.className = 'caption'; line.textContent = 'On archive.org';
  }

  const SHOWN_KEY = 'ed.readShown';
  /** True the first time this tab sees this room, so its share card opens itself once and never again on a reload. */
  function firstSight(code) {
    try { if (storage.getItem(SHOWN_KEY) === code) return false; storage.setItem(SHOWN_KEY, code); } catch { /* shown once a page */ }
    return true;
  }

  /** Here, for everyone: the room's share card (§12.1 rule 2a), then who is here for whoever may remove a member (§12.13). */
  function peopleSheet(api) {
    const el = api.el;
    const list = el('ul', { class: 'cast-list' });
    const line = el('p', { class: 'caption refusal', role: 'alert' });
    const dlg = el('dialog', { class: 'rd-sheet rr-people', 'aria-label': 'Here' },
      el('div', { class: 'rd-sheet-head' }, el('h2', { class: 'section-header' }, 'Here'),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => dlg.close() }, 'Done')),
      roomCard(el, session.state().snap), list, line);
    const paint = () => {
      const rows = R.removable(session.state().snap);
      if (session.state().ended) { dlg.close(); return; }
      const key = JSON.stringify(rows);
      if (key === list.dataset.key) return;
      list.dataset.key = key;
      list.hidden = !rows.length;
      list.replaceChildren(...rows.map((m) => el('li', { class: 'cast-row' },
        el('div', { class: 'cast-main' }, el('span', { class: 'body-strong' }, m.label), m.live ? null : el('span', { class: 'caption' }, 'Away')),
        el('button', { type: 'button', class: 'btn btn-way', 'aria-label': `Remove ${m.label}`, onclick: () => {
          if (!confirm(`Remove ${m.label} and lock joining?`)) return;
          line.textContent = '';
          session.send({ type: 'remove', member: m.id }).catch((e) => { line.textContent = R.refusal(codeOf(e)); });
        } }, 'Remove'))));
    };
    const off = session.onChange((kind, detail) => { if (kind === 'refused') line.textContent = R.refusal(detail.code); else paint(); });
    dlg.addEventListener('close', () => { off(); dlg.remove(); });
    api.root.append(dlg);
    paint();
    return dlg;
  }

  const groupParts = (script) => C.castParts(script).filter((p) => C.isGroupPart(p.id));

  /**
   * A room's parts: in an adult room Take (first claim wins) or Release, and a taken part says so. A group part
   * carries the leader's Everyone switch (§12.3 mode 0); a class room's sheet lists those alone.
   */
  function partsSheet(api, script, cast) {
    const el = api.el;
    const list = el('ul', { class: 'cast-list' });
    const line = el('p', { class: 'caption refusal', role: 'alert' });
    const dlg = el('dialog', { class: 'rd-sheet', 'aria-label': 'Parts' },
      el('div', { class: 'rd-sheet-head' }, el('h2', { class: 'section-header' }, 'Parts'),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => dlg.close() }, 'Done')), list, line);
    const paint = () => {
      const s = session.state().snap;
      if (!s) return;
      const held = !!document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.everyone : null;
      list.replaceChildren(...(s.kind === 'class' ? groupParts(script) : C.castParts(script)).map((p) => {
        const holder = s.claims[p.id];
        const mine = holder && s.you && holder === s.you.id;
        const everyone = R.isEveryone(R.roomOf(s), p.id);
        const toggle = s.you && s.you.leads && s.mode !== 'record' && C.isGroupPart(p.id)
          ? el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: everyone, dataset: { everyone: p.id },
              onchange: (e) => session.send({ type: 'everyone', part: p.id, on: e.currentTarget.checked }).catch((err) => { line.textContent = R.refusal(codeOf(err)); }) }),
              el('span', { class: 'body' }, 'Everyone'))
          : null;
        const act = everyone ? (toggle ? null : el('span', { class: 'caption' }, 'Everyone'))
          : s.kind === 'class' ? null
          : mine
          ? el('button', { type: 'button', class: 'btn btn-way', onclick: () => session.send({ type: 'release', part: p.id }).catch((e) => { line.textContent = R.refusal(codeOf(e)); }) }, 'Release')
          : holder ? el('span', { class: 'caption' }, 'Taken')
            : el('button', { type: 'button', class: 'btn', onclick: () => session.send({ type: 'claim', part: p.id }).catch((e) => { line.textContent = R.refusal(codeOf(e)); }) }, 'Take');
        return el('li', { class: 'cast-row' }, el('div', { class: 'cast-main' }, el('span', { class: 'body-strong' }, p.title),
          el('span', { class: 'caption tabular' }, p.lineCount === 1 ? '1 line' : `${num.format(p.lineCount)} lines`)), el('div', { class: 'rr-part-acts' }, toggle, act));
      }));
      if (held) { const box = list.querySelector(`[data-everyone="${CSS.escape(held)}"]`); if (box) box.focus(); }
    };
    const off = session.onChange(paint);
    dlg.addEventListener('close', () => { off(); dlg.remove(); });
    api.root.append(dlg);
    paint();
    void cast;
    return dlg;
  }

  /* ---- The shared screen (§4.18) ---- */

  function screenView(body, my, script) {
    const lines = script.lines;
    const cast = castOf(script);
    const voice = StandInVoice.create({ muted: muted() });
    if (screenSound) screenSound.stop();
    const sound = screenSound = ReadSound.screen({ el: h.el, muted: muted() });
    let spokenAt = null;
    const before = h.el('div', { class: 'rs-before' });
    const now = h.el('div', { class: 'rs-now' });
    const after = h.el('div', { class: 'rs-after' });
    const status = h.el('p', { class: 'caption rs-status', role: 'status' });
    const here = h.el('span', { class: 'caption tabular' });
    const full = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}) }, 'Full screen');
    const root = h.el('div', { class: 'rs' },
      h.el('div', { class: 'rs-page' }, before, now, after),
      h.el('div', { class: 'rs-foot' }, status,
        sound.turnOn, full,
        h.el('span', { class: 'rs-corner' }, roomCard(h.el, session.state().snap, { row: true }), here)));
    const speech = (line, cls) => {
      if (!line) return h.el('p', { class: cls });
      const part = C.linePart(line);
      const hue = C.partHue(script, part) || 'none';
      return h.el('div', { class: `rs-line ${cls}` },
        line.kind === 'speech' ? h.el('p', { class: 'rs-who', dataset: { hue } }, C.partTitle(part)) : null,
        h.el('p', { class: 'rs-words' }, ReaderCore.drawnRuns(line, !!C.spokenText(line)).map((r) => (r.italic ? h.el('em', null, r.text) : r.text))));
    };
    function paint() {
      if (my !== token) return;
      const st = session.state();
      if (st.ended) { sound.stop(); status.textContent = R.refusal('room_ended'); return; }
      const s = st.snap;
      if (!s) return;
      sound.paint(s);
      const i = Math.max(0, lines.findIndex((l) => l.id === s.cursor));
      before.replaceChildren(speech(lines[i - 1], 'rs-near'));
      now.replaceChildren(speech(lines[i], 'rs-current'));
      after.replaceChildren(speech(lines[i + 1], 'rs-near'), speech(lines[i + 2], 'rs-near'));
      here.textContent = `${num.format(s.present)} here`;
      status.textContent = s.waiting_for_leader ? (R.waitingFor(s) ? `Waiting for ${R.waitingFor(s)}` : s.kind === 'class' ? 'Waiting for the teacher' : 'Waiting for the leader')
        : st.slow ? 'Slow connection' : '';
      // Read open parts: only a line nobody holds, only on the screen, only live (PLAYS-DESIGN §5).
      const reads = s.reads_now;
      const open = reads && !reads.everyone && (s.kind === 'class' ? !reads.seat : !reads.holder);
      // The voice stops the moment the cursor moves, so it never sounds during a take (§12.10 item 10).
      if (spokenAt && spokenAt !== s.cursor) { voice.cancel(); if (!open || !s.read_open) spokenAt = null; }
      if (s.read_open && voice.available() && open && spokenAt !== s.cursor && lines[i] && lines[i].kind === 'speech') {
        spokenAt = s.cursor;
        voice.speak(C.spokenText(lines[i]), C.linePart(lines[i]));
      }
      void cast;
    }
    const off = session.onChange(paint);
    body.replaceChildren(root);
    paint();
    const stop = () => { off(); sound.stop(); };
    window.addEventListener('popstate', stop, { once: true });
  }

  /**
   * A TV or projector with no code yet (`?read-room=pair&screen=1`, `/read/pair?screen`; §12.10 item 9):
   * it shows a pairing code and waits; the leader types it under Reading, Add a screen. A code lasts
   * 10 minutes and is replaced without a word.
   */
  function pairScreen(body, my) {
    document.body.classList.add('read-screen');
    h.setTitle('Show a reading');
    const codeEl = h.el('p', { class: 'rs-pair-code tabular' });
    const status = h.el('p', { class: 'caption rs-status', role: 'status' });
    body.replaceChildren(h.el('div', { class: 'rs rs-pair' }, h.el('div', { class: 'rs-page' },
      h.el('h1', { class: 'section-header' }, 'Show a reading'), codeEl,
      h.el('p', { class: 'body' }, 'On the leader’s device, choose Add a screen.'), status)));
    let pair = null;
    const fresh = async () => {
      try {
        pair = await API.read.pair();
        codeEl.textContent = split(pair.pair_code);
        codeEl.setAttribute('aria-label', spoken(pair.pair_code));
        status.textContent = '';
      } catch (err) { status.textContent = R.refusal(codeOf(err)); pair = null; }
    };
    const wait = async () => {
      if (my !== token) return;
      if (!pair) await fresh();
      else {
        try {
          const r = await API.read.pairWait(pair.pair_code, pair.pair_key);
          if (my !== token) return;
          if (r && r.type === 'snapshot') { session.adopt(r, 'screen'); follow(body, my, true); return; }
        } catch (err) {
          if (['pair_expired', 'no_such_pair'].includes(codeOf(err))) pair = null;
          else status.textContent = R.refusal(codeOf(err));
        }
      }
      setTimeout(wait, 2000);
    };
    wait();
  }

  /** Leaving the page pauses the room on this device; its key stays for coming back. */
  function pause() { token += 1; if (screenSound) screenSound.stop(); session.pause(); document.body.classList.remove('read-screen'); }

  return { render, start, startButton, session, pause, keepSeat, dropSeat, seats, joinForm, takeClassLink, heldClass, holdClass, classWay, pinStep };
})();
