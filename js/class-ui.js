/**
 * The teacher's class page and casting board (WEB-DESIGN §4.19; PLAYS-DESIGN §12.4; R3c §4).
 * Ordered by the period (learner-experience-design §2-§3; December 2026 audit R5): the way in,
 * the reading, each play, the takes to review, the seats, the class. Counts and links, never a ranking;
 * the casting board shows facts and proposes nothing about who should read what.
 *
 * Every call is API.plays (bearer, the JWT refreshed first); takes pass through to this device
 * while the page is open (Decision 082, the pickup) and are kept in this browser's production of
 * that class play, as the cast sheet keeps them: no route serves a take a second time.
 */
const ClassUI = (() => {
  'use strict';
  const C = PlaysCore;
  const R = ReadCore;
  const num = new Intl.NumberFormat('en-US');
  let h = null;
  let token = 0;
  let pickups = [];
  let player = null;
  let store = null;
  /** The rooms this tab opened from the class page, production id to room code: Rejoin, while the tab holds the room's key. */
  const ROOMS_KEY = 'ed.classRooms';
  const rooms = () => { try { return JSON.parse(sessionStorage.getItem(ROOMS_KEY) || '{}') || {}; } catch { return {}; } };
  const keepRoom = (pid, code) => { try { sessionStorage.setItem(ROOMS_KEY, JSON.stringify({ ...rooms(), [pid]: code })); } catch { /* a convenience only */ } };
  /** The room this tab is still in, when the class page opened it for one of `productions`. */
  function roomHeld(productions) {
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(ReadSession.KEY) || 'null'); } catch { kept = null; }
    if (!kept || !kept.key || !kept.code) return null;
    const p = productions.find((x) => rooms()[x.id] === kept.code);
    return p ? { p, code: kept.code } : null;
  }

  /* ---- The network, read when it changes (W27): a write is disabled offline and live again when the network returns ---- */
  const watched = new Map();
  let onNet = null;
  const paintOne = (b) => { if (!b.dataset.busy) b.disabled = API.isOffline() || !!(watched.get(b) && watched.get(b)()); };
  /** `also()` true keeps the button disabled for its own reason. */
  function net(btn, also = null) { watched.set(btn, also); paintOne(btn); return btn; }
  const hold = (b) => { b.dataset.busy = '1'; b.disabled = true; };
  const free = (b) => { delete b.dataset.busy; paintOne(b); };
  function paintNet() {
    for (const b of [...watched.keys()]) { if (b.isConnected) paintOne(b); else watched.delete(b); }
    const line = document.getElementById('cl-offline');
    if (line) line.hidden = !API.isOffline();
  }
  function watchNet(online) {
    if (onNet) { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); }
    onNet = () => { paintNet(); if (!API.isOffline() && online) online(); };
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
  }
  function unwatchNet() {
    if (!onNet) return;
    window.removeEventListener('online', onNet);
    window.removeEventListener('offline', onNet);
    onNet = null;
    watched.clear();
  }
  const offlineLine = () => h.el('p', { class: 'caption refusal', id: 'cl-offline', role: 'status', hidden: !API.isOffline() }, WORDS.offline);

  const lines = (n) => (n === 1 ? '1 line' : `${num.format(n)} lines`);
  const words = (n) => (n === 1 ? '1 word' : `${num.format(n)} words`);
  const wordCount = (line) => (C.spokenText(line) || '').split(/\s+/).filter(Boolean).length;
  const castOf = (script) => script.lines.map((l) => [l.id, C.linePart(l)]);
  const starts = (script) => C.sectionsOf(script).map((s) => s.index);
  const codeOf = (err) => (err && (err.code || err.kind)) || 'error';
  const WORDS = {
    bad_assignments: 'Two seats hold one line.',
    too_many_seats: 'A class holds at most 64 names.',
    name_not_allowed: 'That name is not allowed.',
    offline: 'You are offline.',
    unauthorized: 'Classes need an account.',
    no_cards: 'Every seat is on a device.',
    new_code: 'Give the class a new code? The old code stops working.',
    not_castable: 'This play cannot be cast.',
    revision_mismatch: 'This play has changed since it was cast.',
  };
  const say = (err) => PlaysShare.scriptLine(err) || WORDS[codeOf(err)] || R.refusal(codeOf(err));
  /** A class production's script, for its teacher (PLAYS-DESIGN §13 item 11); a catalog play at the library's revision now, as ever. */
  const scriptFor = (rec) => PlaysShare.scriptOf({ api: API, id: rec.scriptID, revision: rec.scriptRevision, who: { pid: rec.id },
    fit: PlaysShare.fits.record(rec), anyRevision: true });
  /** A class's YYYY-MM-DD as the person's own date words; the date is a day, never shifted by a zone. */
  const dateText = (ymd) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
  };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const plusDays = (n) => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function stopPickups() { pickups.forEach((p) => p.stop()); pickups = []; if (player) { player.pause(); player = null; } }

  /**
   * The director's pickup for one production: takes pass through to this tab while the page is open
   * and shown, until 30 minutes pass with none (RelayCore.receive; WEB-DESIGN §4.19 item 7).
   */
  function pickup(pid, onTake, onIdle) {
    pickups.push(RelayCore.receive({
      inbox: () => API.plays.inbox(pid),
      onTake: async (got) => { await onTake(got); return false; },
      stopOn: (err) => ['unauthorized', 'not_configured'].includes(codeOf(err)) || err.status === 409 || err.status === 503 || err.status === 403,
      onIdle,
    }));
  }

  function render(r, helpers) {
    h = helpers;
    stopPickups();
    unwatchNet();
    const my = ++token;
    const body = document.getElementById('class-body');
    const id = r.p.get('class');
    const cast = r.p.get('cast');
    if (!API.account.signedIn()) {
      h.setTitle('Class');
      body.replaceChildren(h.el('h1', { class: 'view-heading', tabindex: '-1' }, 'Class'), h.el('div', { class: 'state' }, h.el('p', { class: 'caption' }, WORDS.unauthorized),
        h.el('button', { type: 'button', class: 'btn', onclick: () => typeof AccountUI !== 'undefined' && AccountUI.openSheet({ reason: WORDS.unauthorized }) }, 'Sign in')));
      return;
    }
    if (cast) return board(body, my, id, cast);
    return classPage(body, my, id);
  }

  /* ---- The class page ---- */

  /**
   * Ordered by the period (PLAYS-DESIGN §12.4; December 2026 audit R5): how the class gets in, the
   * reading, each play, the takes to review, the names, the class itself.
   */
  async function classPage(body, my, id) {
    stopPickups();
    body.replaceChildren(h.stateBox('loading'));
    let cls, prog;
    try {
      [cls, prog] = await Promise.all([API.plays.klass(id), API.plays.progress(id)]);
    } catch (err) {
      if (my !== token) return;
      console.error(err);
      body.replaceChildren(h.stateBox(h.problem(err), { retry: () => classPage(body, my, id) }));
      return;
    }
    if (my !== token) return;
    h.setTitle(cls.name);
    const recs = await Promise.all((prog.productions || []).map((p) => API.plays.get(p.id).catch(() => null)));
    if (my !== token) return;
    store = await PlaysUI.openStore().catch((err) => { console.error(err); return null; });
    if (my !== token) return;
    const me = API.account.state().user_id;
    const productions = (prog.productions || []).map((p, i) => ({ ...p, rec: recs[i], local: store && recs[i] ? store.findShared(p.id) : null, script: null }));
    const redraw = () => classPage(body, my, id);

    const showCode = codeSheet(cls);
    const head = h.el('header', { class: 'cl-head' },
      h.el('h1', { class: 'view-heading', tabindex: '-1' }, cls.name),
      ShareCard.make(h.el, { address: JoinCore.address(location.host, 'parts'), code: cls.code || '', url: JoinCore.partsLink(location.origin, cls.code || ''),
        title: cls.name, row: true }),
      h.el('button', { type: 'button', class: 'btn', onclick: () => showCode.showModal() }, 'Show code'),
      cls.under13 && !cls.school_consent ? h.el('p', { class: 'caption' }, 'Waits for the school’s consent') : null,
      showCode);

    const out = [head, offlineLine()];
    if (cls.under13 && !cls.school_consent) out.push(authorizationBox(cls, redraw));
    if (productions.length) out.push(startBox(cls, productions));
    const reviewBox = h.el('section', { class: 'block', id: 'cl-review', 'aria-labelledby': 'cl-review-h' });
    const waitingRow = h.el('p', { class: 'cl-waiting' });
    out.push(waitingRow);
    out.push(playsBox(cls, productions, redraw));
    out.push(reviewBox);
    out.push(seatsBox(cls, redraw));
    out.push(classBox(cls, redraw));
    body.replaceChildren(...out);
    const paintReview = () => reviewQueue(reviewBox, waitingRow, cls, productions);
    const paintPlays = () => { const old = body.querySelector('#cl-plays'); if (old) old.replaceWith(playsBox(cls, productions, redraw)); };
    paintReview();
    const keep = h.el('button', { type: 'button', class: 'btn', hidden: true, onclick: () => { keep.hidden = true; receiveAll(); } }, 'Keep receiving takes');
    reviewBox.before(keep);
    const idle = () => { if (my !== token) return; stopPickups(); keep.hidden = false; };
    const receiveAll = () => { for (const p of productions) if (p.local) receiveFor(p); };
    watchNet(() => { if (my === token && keep.hidden && pickups.every((x) => x.stopped())) { stopPickups(); receiveAll(); } });
    // A take is asked for only once this browser has the production that keeps it (W03): the script, then the production.
    await Promise.all(productions.map(async (p) => {
      if (!p.rec || !store) return;
      try {
        p.script = await scriptFor(p.rec);
        if (!p.local) p.local = await PlaysShare.localFor(store, p.id, p.script, p.rec);
      } catch (err) { console.error(err); }
    }));
    if (my !== token) return;
    paintPlays();
    paintReview();
    receiveAll();
    function receiveFor(p) {
      pickup(p.id, async (got) => {
        const before = p.rec;
        p.rec = await PlaysShare.receivedTake({ store, localId: p.local.id, read: () => API.plays.get(p.id).catch(() => before), take: got.take, bytes: got.bytes, script: p.script, me });
        if (my !== token) return;
        paintReview();
        try {
          const fresh = await API.plays.progress(id);
          if (my !== token) return;
          for (const q of productions) { const f = (fresh.productions || []).find((x) => x.id === q.id); if (f) q.seats = f.seats; }
        } catch { /* the next arrival or a reload shows the counts */ }
        if (my === token) paintPlays();
      }, idle);
    }
  }

  /** Show code (§12.4): the class's share card, set for a room to read: where to go, the code, a QR code of the link. */
  function codeSheet(cls) {
    const dlg = h.el('dialog', { class: 'rd-sheet cl-code-sheet', 'aria-label': 'Class code' },
      ShareCard.make(h.el, { address: JoinCore.address(location.host, 'parts'), code: cls.code || '', url: JoinCore.partsLink(location.origin, cls.code || ''),
        title: cls.name, announce: h.announce, big: true }),
      h.el('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Done'));
    return dlg;
  }

  /**
   * An under-13 class: the school or district decides (FTC COPPA FAQ N.3; Decision 084). The teacher
   * confirms it and names who approved; until then no student's voice leaves their device.
   */
  function authorizationBox(cls, redraw) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const ref = h.el('input', { class: 'field-input', type: 'text', maxlength: '120', id: 'cl-auth-ref', placeholder: 'School or district, and the approval',
      'aria-label': 'Approved by', required: true });
    const ok = h.el('input', { type: 'checkbox', id: 'cl-auth-ok' });
    const go = net(h.el('button', { type: 'submit', class: 'btn btn-primary' }, 'Confirm approval'));
    const form = h.el('form', { class: 'cl-auth', onsubmit: async (e) => {
      e.preventDefault();
      line.textContent = '';
      if (!ok.checked) { line.textContent = R.refusal('confirmations_required'); return; }
      if (!ref.value.trim()) { line.textContent = R.refusal('reference_required'); return; }
      hold(go);
      try { await API.plays.schoolConsent(cls.id, ref.value.trim()); redraw(); }
      catch (err) { console.error(err); line.textContent = say(err); free(go); }
    } },
    h.el('label', { class: 'check', for: 'cl-auth-ok' }, ok, h.el('span', { class: 'body' }, 'My school or district approved Ear Drama for this class.')),
    h.el('label', { class: 'field', for: 'cl-auth-ref' }, h.el('span', { class: 'caption' }, 'Approved by'), ref),
    h.el('div', { class: 'actions' }, go));
    return h.el('section', { class: 'block', 'aria-labelledby': 'cl-auth-h' },
      h.el('h2', { class: 'section-header', id: 'cl-auth-h' }, 'School approval'), form, line);
  }

  /** The class itself (Decision 084): when it ends, Change date, Export class, Delete class. */
  function classBox(cls, redraw) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const ends = h.el('p', { class: 'body cl-ends' }, cls.ends_on ? `Ends ${dateText(cls.ends_on)}` : '');
    const date = h.el('input', { class: 'field-input', type: 'date', id: 'cl-end', value: cls.ends_on || '', min: today(), max: plusDays(400), 'aria-label': 'End date' });
    const set = net(h.el('button', { type: 'submit', class: 'btn' }, 'Change date'));
    const dateForm = h.el('form', { class: 'take-form cl-end-form', onsubmit: async (e) => {
      e.preventDefault();
      if (!date.value || date.value === cls.ends_on) return;
      hold(set); line.textContent = '';
      try { await API.plays.setClassEnd(cls.id, date.value); h.announce(`Ends ${dateText(date.value)}`); redraw(); }
      catch (err) { console.error(err); line.textContent = say(err); free(set); }
    } }, date, set);
    const exp = net(h.el('button', { type: 'button', class: 'btn' }, 'Export class'));
    exp.addEventListener('click', async () => {
      hold(exp); line.textContent = '';
      try {
        if (!confirm('This file lists students. Keep it private.')) { free(exp); return; }
        const data = await API.plays.exportClass(cls.id);
        const without = await withLines(data);
        const name = `${(cls.name || 'Class').replace(/[\\/:*?"<>|]+/g, '').trim() || 'Class'} export.json`;
        DataExport.save(name, 'application/json', `${JSON.stringify(data, null, 2)}\n`);
        if (without.length) line.textContent = `The lines of ${without.join(', ')} did not load.`;
      } catch (err) { console.error(err); line.textContent = say(err); }
      free(exp);
    });
    const way = cls.under13 ? null : h.el('select', { class: 'field-input cl-way', id: 'cl-way', 'aria-label': 'Way in' },
      h.el('option', { value: 'card', selected: cls.access === 'card' }, 'Seat cards'),
      h.el('option', { value: 'name', selected: cls.access !== 'card' }, 'Code and name'));
    if (way) {
      net(way);
      way.addEventListener('change', async () => {
        hold(way); line.textContent = '';
        try { await API.plays.setClassAccess(cls.id, way.value); redraw(); }
        catch (err) { console.error(err); line.textContent = say(err); way.value = cls.access === 'card' ? 'card' : 'name'; free(way); }
      });
    }
    const rotate = net(h.el('button', { type: 'button', class: 'btn' }, 'New code'));
    rotate.addEventListener('click', async () => {
      if (!confirm(WORDS.new_code)) return;
      hold(rotate); line.textContent = '';
      try { await API.plays.rotateCode(cls.id); redraw(); }
      catch (err) { console.error(err); line.textContent = say(err); free(rotate); }
    });
    const del = net(h.el('button', { type: 'button', class: 'btn btn-ghost cl-remove' }, 'Delete class'));
    del.addEventListener('click', async () => {
      if (!confirm(`Delete ${cls.name}? Its names, casting and notes are deleted. Published plays stay.`)) return;
      hold(del); line.textContent = '';
      try { await API.plays.deleteClass(cls.id); h.navigate('?view=record', true); }
      catch (err) { console.error(err); line.textContent = say(err); free(del); }
    });
    return h.el('section', { class: 'block', id: 'cl-class', 'aria-labelledby': 'cl-class-h' },
      h.el('h2', { class: 'section-header', id: 'cl-class-h' }, 'Class'),
      ends, dateForm, way ? h.el('label', { class: 'field cl-way-field', for: 'cl-way' }, h.el('span', { class: 'caption' }, 'Way in'), way) : null,
      h.el('div', { class: 'actions' }, rotate, exp, del), line);
  }

  /** Each own script's lines, from this browser or the Worker (Decision 084's export, §13 item 14). Answers the titles that did not load. */
  async function withLines(data) {
    const without = [];
    for (const p of data.productions || []) {
      if (!p.script || p.script.state !== 'kept') continue;
      try {
        p.script.lines = (await PlaysShare.scriptOf({ api: API, id: p.script_id, revision: p.script_revision, who: { pid: p.id } })).lines;
      } catch (err) { console.error(err); without.push(p.title); }
    }
    return without;
  }

  /** Now: the reading. The room this tab is still in leads with Rejoin; else the play, the mode, Start a reading. */
  function startBox(cls, productions) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const sel = productions.length > 1 ? h.el('select', { class: 'field-input', 'aria-label': 'Play' },
      productions.map((p) => h.el('option', { value: p.id }, p.title))) : null;
    const radio = (value, label, on) => h.el('label', { class: 'check' },
      h.el('input', { type: 'radio', name: 'cl-mode', value, checked: on }), h.el('span', { class: 'body' }, label));
    const modes = h.el('fieldset', { class: 'rd-choice cl-modes' }, h.el('legend', { class: 'caption' }, 'Mode'),
      radio('read', 'Table read', true), radio('rehearse', 'Rehearse', false), radio('record', 'Record', false));
    const live = roomHeld(productions);
    const go = net(h.el('button', { type: 'button', class: live ? 'btn' : 'btn btn-primary' }, 'Start a reading'));
    go.addEventListener('click', async () => {
      hold(go); line.textContent = '';
      const p = sel ? productions.find((x) => x.id === sel.value) : productions[0];
      try {
        if (!p.rec) throw { code: 'not_castable' };
        const script = await scriptFor(p.rec);
        const mode = modes.querySelector('input:checked').value;
        const snap = await ReadUI.start(script, mode, { kind: 'class', class_id: cls.id, production_id: p.id }, h);
        if (snap && snap.code) keepRoom(p.id, snap.code);
      } catch (err) { console.error(err); line.textContent = say(err); free(go); }
    });
    return h.el('section', { class: 'block', id: 'cl-now', 'aria-labelledby': 'cl-now-h' },
      h.el('h2', { class: 'section-header', id: 'cl-now-h' }, 'Now'),
      live ? h.el('div', { class: 'cast-row cl-live' }, h.el('span', { class: 'body-strong cast-main' }, live.p.title),
        h.el('a', { class: 'btn btn-primary', href: `?read-room=${encodeURIComponent(live.code)}` }, 'Rejoin the reading')) : null,
      h.el('div', { class: 'take-form cl-start' }, sel, modes, go), line);
  }

  function seatsBox(cls, redraw) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const act = (btn, fn) => async () => {
      hold(btn); line.textContent = '';
      try { await fn(); redraw(); } catch (err) { console.error(err); line.textContent = say(err); free(btn); }
    };
    const cards = cls.access === 'card';
    let locked = null;
    if (cls.pin_locked) {
      const open = net(h.el('button', { type: 'button', class: 'btn btn-primary' }, 'Unlock'));
      open.addEventListener('click', act(open, () => API.plays.unlockCards(cls.id)));
      locked = h.el('div', { class: 'actions cl-locked' }, h.el('span', { class: 'body-strong', role: 'status' }, 'Card sign-in is locked.'), open);
    }
    const rows = (cls.seats || []).map((s) => {
      const tools = h.el('div', { class: 'cl-seat-tools' });
      if (cards) {
        const pin = net(h.el('button', { type: 'button', class: 'btn btn-ghost cl-new-pin' }, 'New PIN'));
        pin.addEventListener('click', async () => {
          hold(pin); line.textContent = '';
          try { const r = await API.plays.newPin(cls.id, s.id); free(pin); cardsPage(cls, [{ id: r.seat.id, label: r.seat.label, pin: r.pin }], redraw); }
          catch (err) { console.error(err); line.textContent = say(err); free(pin); }
        });
        tools.append(pin);
      }
      if (s.claimed) {
        const rel = net(h.el('button', { type: 'button', class: 'btn btn-ghost' }, 'Release'));
        rel.addEventListener('click', act(rel, () => API.plays.releaseSeat(cls.id, s.id)));
        tools.append(rel);
      }
      const rm = net(h.el('button', { type: 'button', class: 'btn btn-ghost cl-remove' }, 'Remove'));
      rm.addEventListener('click', () => { if (confirm(`Remove ${s.label}? Their casting goes; their takes stay.`)) act(rm, () => API.plays.removeSeat(cls.id, s.id))(); });
      tools.append(rm);
      return h.el('li', { class: 'cast-row' }, h.el('div', { class: 'cast-main' }, h.el('span', { class: 'body-strong' }, s.label),
        s.claimed ? h.el('span', { class: 'caption' }, 'On a device') : null), tools);
    });
    const area = h.el('textarea', { class: 'field-input cl-names', rows: '4', 'aria-label': 'Names, one a line', placeholder: 'Names, one a line' });
    const add = net(h.el('button', { type: 'submit', class: rows.length ? 'btn' : 'btn btn-primary' }, 'Add'));
    const refused = h.el('ul', { class: 'cl-refused' });
    const form = h.el('form', { class: 'cl-add', onsubmit: async (e) => {
      e.preventDefault();
      if (!area.value.trim()) return;
      hold(add); line.textContent = ''; refused.replaceChildren();
      try {
        const r = await API.plays.addSeats(cls.id, area.value);
        if ((r.refused || []).length) {
          refused.replaceChildren(...r.refused.map((x) => h.el('li', { class: 'caption refusal' }, `${x.label}: ${WORDS[x.error] || 'not added'}`)));
          free(add);
          area.value = r.refused.map((x) => x.label).join('\n');
          if (!(r.seats || []).length) return;
        }
        redraw();
      } catch (err) { console.error(err); line.textContent = say(err); free(add); }
    } }, area, h.el('div', { class: 'actions' }, add), refused);
    const print = cards && rows.length ? net(h.el('button', { type: 'button', class: 'btn cl-print-cards' }, 'Print seat cards')) : null;
    if (print) {
      print.addEventListener('click', async () => {
        hold(print); line.textContent = '';
        try { const r = await API.plays.seatCards(cls.id); free(print); cardsPage(cls, r.cards || [], redraw); }
        catch (err) { console.error(err); line.textContent = say(err); free(print); }
      });
    }
    return h.el('section', { class: 'block', id: 'cl-seats', 'aria-labelledby': 'cl-seats-h' },
      h.el('h2', { class: 'section-header', id: 'cl-seats-h' }, 'Seats'),
      locked,
      rows.length ? h.el('ul', { class: 'cast-list', 'aria-label': 'Seats' }, rows) : h.el('p', { class: 'caption' }, 'No names yet.'),
      print ? h.el('div', { class: 'actions' }, print) : null,
      form, line);
  }

  /**
   * Seat cards (PLAYS-DESIGN §12.4; WEB-DESIGN §4.19 item 9): one card a seat, 8 to a printed page, black on
   * white in both themes as it prints. The PINs were returned once and live only on this page: Done forgets them.
   */
  function cardsPage(cls, cards, redraw) {
    document.getElementById('seat-cards')?.remove();
    const address = JoinCore.address(location.host, 'parts');
    const url = JoinCore.partsLink(location.origin, cls.code || '');
    const done = () => { page.remove(); document.documentElement.classList.remove('cards-open'); redraw(); };
    const card = (c) => h.el('li', { class: 'seat-card' },
      h.el('p', { class: 'caption seat-card-class' }, cls.name),
      h.el('p', { class: 'body-strong seat-card-name' }, c.label),
      h.el('p', { class: 'seat-card-pin tabular', 'aria-label': `PIN ${c.pin.split('').join(' ')}` }, c.pin),
      ShareCard.qr(url, `QR code for ${address}`),
      h.el('p', { class: 'caption seat-card-where' }, address),
      h.el('p', { class: 'caption seat-card-code tabular', 'aria-label': JoinCore.spoken(cls.code || '') }, JoinCore.grouped(cls.code || '')));
    const page = h.el('section', { class: 'cards-page', id: 'seat-cards', 'aria-label': 'Seat cards', tabindex: '-1' },
      h.el('div', { class: 'cards-bar' },
        h.el('h1', { class: 'section-header' }, cls.name),
        h.el('div', { class: 'actions cards-acts' },
          cards.length ? h.el('button', { type: 'button', class: 'btn btn-primary', onclick: () => window.print() }, 'Print') : null,
          h.el('button', { type: 'button', class: 'btn', onclick: done }, 'Done'))),
      cards.length ? h.el('div', { class: 'cards-sheets' }, R.cardPages(cards).map((one) => h.el('ul', { class: 'cards-sheet' }, one.map(card))))
        : h.el('p', { class: 'caption' }, WORDS.no_cards));
    document.body.append(page);
    document.documentElement.classList.add('cards-open');
    page.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
    page.focus();
  }

  /** True once every speaking line of the play has a chosen take (the Worker's count; W21). */
  const whole = (p) => !!(p.rec && p.script) && PlaysShare.unvoiced(p.rec, p.script).length === 0 && C.speechLineIDs(p.script).length > 0;

  /**
   * Each play is a card: Cast, Open (its cast sheet, where it is recorded, heard and saved), the lines
   * recorded by seat, and Listen through leading once every line is in.
   */
  function playsBox(cls, productions, redraw) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const rows = productions.map((p) => {
      const per = (p.seats || []).map((s) => {
        const t = s.parts.reduce((a, x) => ({ lines: a.lines + x.lines, recorded: a.recorded + x.recorded, approved: a.approved + x.approved, again: a.again + x.again }),
          { lines: 0, recorded: 0, approved: 0, again: 0 });
        const facts = [`${num.format(t.recorded)} of ${lines(t.lines)} recorded`, t.approved ? `${num.format(t.approved)} approved` : null, t.again ? `${num.format(t.again)} again` : null].filter(Boolean);
        return h.el('li', { class: 'cl-prog-row' }, h.el('span', { class: 'body' }, s.label), h.el('span', { class: 'caption tabular' }, facts.join(' · ')));
      });
      const status = h.el('span', { class: 'caption refusal', role: 'alert' });
      const slot = h.el('div', { class: 'cl-listen' });
      const done = whole(p) && !!p.local;
      const listen = done ? h.el('button', { type: 'button', class: 'btn btn-primary cl-listen-btn', onclick: () => {
        // One listen-through at a time (PlaysUI holds one); the box's own button is pressed for the person, so one press plays.
        for (const b of document.querySelectorAll('.cl-listen-btn')) b.hidden = b === listen;
        for (const x of document.querySelectorAll('.cl-listen')) if (x !== slot) x.replaceChildren();
        const box = PlaysUI.listenBox(h, p.local.id, p.script, redraw);
        slot.replaceChildren(box);
        const play = box.querySelector('button.btn-primary');
        if (play) play.click();
      } }, h.icon('play'), 'Listen through') : null;
      const open = h.el('button', { type: 'button', class: 'btn', disabled: !p.rec, onclick: () => PlaysUI.openShared({ id: p.id }, status) }, 'Open');
      return h.el('li', { class: 'cl-play', dataset: { production: p.id, whole: done ? '1' : '0' } },
        h.el('h3', { class: 'body-strong cl-play-title' }, p.title),
        h.el('div', { class: 'actions cl-play-acts' }, listen,
          h.el('a', { class: 'btn', href: `?class=${encodeURIComponent(cls.id)}&cast=${encodeURIComponent(p.id)}` }, 'Cast'), open),
        status, slot,
        ownRow(p, redraw),
        per.length ? h.el('ul', { class: 'cl-prog', 'aria-label': `${p.title}: recorded by seat` }, per) : h.el('p', { class: 'caption' }, 'Nobody cast yet.'));
    });
    const sel = h.el('select', { class: 'field-input', 'aria-label': 'Pick a play' }, h.el('option', { value: '' }, 'Pick a play'));
    const make = net(h.el('button', { type: 'submit', class: productions.length ? 'btn' : 'btn btn-primary' }, 'Make'), () => !sel.value);
    API.playLibrary().then((rows) => {
      sel.append(...C.pickList(rows).map((x) => h.el('option', { value: x.id }, x.label)));
    }).catch((err) => { console.error(err); line.textContent = say(err); }).then(() => OwnScripts.shared().list()).then((rows) => {
      const mine = rows.filter((x) => x.done);
      if (mine.length) sel.append(h.el('optgroup', { label: 'Your scripts' }, mine.map((x) => h.el('option', { value: x.id }, x.title))));
    }).catch((err) => console.error(err));
    const readers = h.el('p', { class: 'caption', hidden: true }, PlaysUI.CLASS_READERS);
    sel.addEventListener('change', () => { paintOne(make); readers.hidden = !PlaysShare.isOwnId(sel.value); });
    const form = h.el('form', { class: 'take-form', onsubmit: async (e) => {
      e.preventDefault();
      if (!sel.value) return;
      hold(make); line.textContent = '';
      try {
        const script = await API.playScript(sel.value);
        if (!script) throw { code: 'not_castable' };
        const rec = await API.plays.classProduction(cls.id, PlaysShare.makeBody(script));
        if (PlaysShare.isOwnId(script.id)) {
          const unsent = await PlaysShare.sendOrUndo({ api: API.plays, pid: rec.id, script });
          if (unsent && !PlaysShare.passes(unsent)) throw unsent;
          if (unsent) notSent.set(rec.id, unsent);
        }
        // A new play lands on its casting (R5): the cast comes before the reading.
        h.navigate(`?class=${encodeURIComponent(cls.id)}&cast=${encodeURIComponent(rec.id)}`);
      } catch (err) { console.error(err); line.textContent = say(err); free(make); }
    } }, sel, make);
    return h.el('section', { class: 'block', id: 'cl-plays', 'aria-labelledby': 'cl-plays-h' },
      h.el('h2', { class: 'section-header', id: 'cl-plays-h' }, 'Plays'),
      rows.length ? h.el('ul', { class: 'cl-plays' }, rows) : h.el('p', { class: 'caption' }, 'No play yet.'), form, readers, line);
  }

  /** Why a class's script was not sent, for this visit. */
  const notSent = new Map();
  /** A class play's own script when it is not there: owed (Try again, from this browser's copy) or removed. */
  function ownRow(p, redraw) {
    const own = p.rec ? PlaysShare.ownState(p.rec, API.account.state().user_id) : null;
    if (!own || own.state === 'kept') return null;
    if (own.state === 'removed') return h.el('p', { class: 'caption refusal' }, PlaysShare.line({ code: 'script_removed' }));
    const err = h.el('p', { class: 'caption refusal', role: 'alert' }, notSent.has(p.id) ? say(notSent.get(p.id)) : '');
    const again = net(h.el('button', { type: 'button', class: 'btn', onclick: async () => {
      hold(again);
      err.textContent = '';
      const script = await OwnScripts.shared().script(p.rec.scriptID).catch(() => null);
      const e = script && script.revision === p.rec.scriptRevision ? await PlaysShare.sendOrUndo({ api: API.plays, pid: p.id, script }) : { code: 'not_on_device', status: 0 };
      if (!e) { notSent.delete(p.id); redraw(); return; }
      console.error(e);
      if (!PlaysShare.passes(e)) { redraw(); return; }
      err.textContent = say(e);
      free(again);
    } }, 'Try again'));
    return h.el('div', { class: 'cl-own' }, h.el('p', { class: 'caption refusal' }, 'The script was not sent.'), err, again);
  }

  /** The seats' chosen takes with no review yet, in script order (PLAYS-DESIGN §12.4 Review). */
  async function reviewQueue(box, waitingRow, cls, productions) {
    const label = (id) => { const s = (cls.seats || []).find((x) => x.id === id); return s ? s.label : 'A seat'; };
    const items = [];
    for (const p of productions) {
      const rec = p.rec;
      if (!rec) continue;
      const reviews = rec.reviews || {};
      for (const t of rec.takes || []) {
        if (!t.seat || (rec.chosen || {})[t.lineID] !== t.id || reviews[t.id]) continue;
        items.push({ p, t });
      }
    }
    waitingRow.replaceChildren(...(items.length ? [h.el('a', { class: 'body-strong', href: '#cl-review' }, items.length === 1 ? '1 take to review' : `${num.format(items.length)} takes to review`)] : []));
    if (!items.length) { box.replaceChildren(); box.hidden = true; return; }
    box.hidden = false;
    const scripts = new Map();
    for (const { p } of items) {
      if (!scripts.has(p.id)) scripts.set(p.id, p.script || await scriptFor(p.rec).catch((err) => { console.error(err); return null; }));
    }
    const order = (x) => { const s = scripts.get(x.p.id); return s ? s.lines.findIndex((l) => l.id === x.t.lineID) : 0; };
    items.sort((a, b) => (a.p.title < b.p.title ? -1 : a.p.title > b.p.title ? 1 : order(a) - order(b)));
    const ul = h.el('ul', { class: 'cl-review-list' });
    for (const { p, t } of items) {
      const script = scripts.get(p.id);
      const ln = script ? script.lines.find((l) => l.id === t.lineID) : null;
      const status = h.el('p', { class: 'caption refusal', role: 'alert' });
      const note = h.el('textarea', { class: 'field-input', rows: '2', maxlength: '500', 'aria-label': `Note to ${label(t.seat)}`, placeholder: `Note to ${label(t.seat)}` });
      const words = h.el('div', { class: 'note-chips', role: 'group', 'aria-label': 'Notes' }, R.NOTE_WORDS.map((w) =>
        h.el('button', { type: 'button', class: 'os-chip os-plain', onclick: () => { note.value = R.addNote(note.value, w); } }, w)));
      const decide = (state, btn) => async () => {
        hold(btn); status.textContent = '';
        try { await API.plays.review(p.id, t.id, state, note.value.trim()); li.remove(); } catch (err) { console.error(err); status.textContent = say(err); free(btn); }
      };
      // A take is reviewed only where it can be heard: the one this browser keeps (W03).
      const kept = p.local && store ? (store.production(p.local.id).takes || []).find((x) => x.id === t.id) : null;
      const play = kept
        ? h.el('button', { type: 'button', class: 'btn btn-ghost', dataset: { take: t.id }, onclick: async () => {
          status.textContent = '';
          try {
            const bytes = await store.readTake(p.local.id, kept.file);
            if (player) player.pause();
            player = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })));
            player.muted = new URLSearchParams(location.search).get('mute') === '1';
            play.dataset.played = '1';
            player.play().catch(() => {});
          } catch (err) { console.error(err); status.textContent = say(err); }
        } }, h.icon('play'), 'Play')
        : h.el('span', { class: 'caption' }, 'On another device');
      const ok = net(h.el('button', { type: 'button', class: 'btn' }, 'Approve'), () => !kept);
      const again = net(h.el('button', { type: 'button', class: 'btn btn-way' }, 'Again'), () => !kept);
      ok.addEventListener('click', decide('approved', ok));
      again.addEventListener('click', decide('again', again));
      const li = h.el('li', { class: 'cl-review-row' },
        h.el('p', { class: 'caption' }, `${label(t.seat)} · ${C.partTitle(t.part)} · ${p.title}`),
        h.el('p', { class: 'body cl-review-line' }, ln ? C.spokenText(ln) : ''),
        h.el('div', { class: 'actions cl-review-acts' }, play, ok, again), kept ? words : null, kept ? note : null, status);
      ul.append(li);
    }
    box.replaceChildren(h.el('h2', { class: 'section-header', id: 'cl-review-h' }, 'Review'), ul);
  }

  /* ---- The casting board (§4.19 item 6) ---- */

  async function board(body, my, id, pid) {
    body.replaceChildren(h.stateBox('loading'));
    let cls, rec, script;
    try {
      [cls, rec] = await Promise.all([API.plays.klass(id), API.plays.get(pid)]);
      script = await scriptFor(rec);
    } catch (err) {
      if (my !== token) return;
      console.error(err);
      body.replaceChildren(h.stateBox(codeOf(err) === 'revision_mismatch' ? 'missing' : h.problem(err), { text: PlaysShare.scriptLine(err) || null, retry: () => board(body, my, id, pid) }));
      return;
    }
    if (my !== token) return;
    h.setTitle(rec.title || script.title, cls.name);
    const cast = castOf(script);
    const w = script.lines.map(wordCount);
    const st = starts(script);
    const seats = (cls.seats || []).map((s) => ({ id: s.id, label: s.label }));
    const facts = R.partFacts(cast, w, st);
    // Only a part that holds lines is cast: Sound's cues sit inside other lines (B32), so it has no facts and no row here.
    const ordered = C.castParts(script).map((p) => ({ ...p, f: facts.find((x) => x.part === p.id) })).filter((p) => p.f);
    let assignments = (rec.assignments || []).map((a) => ({ part: a.part, seat: a.seat, from: a.from || null, to: a.to || null }));
    let dirty = false;
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const chips = h.el('ul', { class: 'cb-seats', 'aria-label': 'Seats' });
    const rows = h.el('ul', { class: 'cb-parts', 'aria-label': 'Parts' });
    const save = h.el('button', { type: 'button', class: 'btn btn-primary', disabled: true }, 'Save');
    watchNet(null);
    net(save, () => !dirty);
    const label = (sid) => { const s = seats.find((x) => x.id === sid); return s ? s.label : ''; };

    const set = (next) => { assignments = next; dirty = true; paint(); };
    const assignWhole = (part, seat) => set([...assignments.filter((a) => a.part !== part), ...(seat ? [{ part, seat, from: null, to: null }] : [])]);

    const speaking = () => ordered.map((p) => p.f).filter((f) => C.isSpeaking(f.part));
    const none = h.el('p', { class: 'caption cb-none', role: 'status', hidden: true });
    const shareBtn = h.el('button', { type: 'button', class: 'btn btn-ghost', hidden: true, onclick: () => set(R.shareLines(speaking(), seats, assignments, cast, w)) }, 'Share lines');

    function paint() {
      const totals = R.seatTotals(cast, w, assignments, seats);
      const empty = R.seatsWithoutLines(cast, w, assignments, seats).length;
      none.hidden = !empty;
      none.textContent = empty ? `${num.format(empty)} ${empty === 1 ? 'name has' : 'names have'} no lines.` : '';
      shareBtn.hidden = !empty || R.seatsWithoutLines(cast, w, R.shareLines(speaking(), seats, assignments, cast, w), seats).length >= empty;
      chips.replaceChildren(...seats.map((s) => {
        const t = totals.find((x) => x.seat === s.id);
        return h.el('li', { class: 'cb-chip', draggable: 'true', dataset: { seat: s.id },
          ondragstart: (e) => { e.dataTransfer.setData('text/plain', s.id); e.dataTransfer.effectAllowed = 'move'; } },
          h.el('span', { class: 'body-strong' }, s.label), h.el('span', { class: 'caption tabular' }, `${lines(t.lines)} · ${words(t.words)}`));
      }));
      // A seat holding two parts, by the lines each of its assignments covers (BIBLE C2).
      const holds = ordered.flatMap((p) => seats.map((s) => {
        const mineLines = assignments.filter((a) => a.part === p.id && a.seat === s.id).flatMap((a) => R.covered(cast, a));
        return mineLines.length ? { part: p.id, holder: s.id, lines: mineLines } : null;
      }).filter(Boolean));
      const doubled = C.doubledFacts(script, holds);
      rows.replaceChildren(...ordered.map((p) => {
        const both = (doubled.find((d) => d.part === p.id) || {}).line;
        const mine = assignments.filter((a) => a.part === p.id);
        const splitUp = mine.length > 1 || (mine.length === 1 && (mine[0].from || mine[0].to));
        const sel = h.el('select', { class: 'field-input cb-sel', 'aria-label': `Seat for ${p.title}` },
          h.el('option', { value: '' }, 'Open'),
          splitUp ? h.el('option', { value: '__split', selected: true, disabled: true }, `Split · ${mine.map((a) => label(a.seat)).join(', ')}`) : null,
          ...seats.map((s) => h.el('option', { value: s.id, selected: !splitUp && mine[0] && mine[0].seat === s.id }, s.label)));
        sel.addEventListener('change', () => assignWhole(p.id, sel.value));
        const f = p.f;
        const factLine = [lines(f.lines), words(f.words), st.length > 1 ? (f.scenes === 1 ? '1 scene' : `${num.format(f.scenes)} scenes`) : null, f.longest ? `longest ${words(f.longest)}` : null].filter(Boolean).join(' · ');
        const splitBtn = f.scenes > 1 ? h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => splitSheet(p) }, 'Split by scene') : null;
        return h.el('li', { class: 'cb-part', dataset: { part: p.id },
          ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add('cb-over'); },
          ondragleave: (e) => e.currentTarget.classList.remove('cb-over'),
          ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove('cb-over'); const sid = e.dataTransfer.getData('text/plain'); if (seats.some((s) => s.id === sid)) assignWhole(p.id, sid); } },
          h.el('div', { class: 'cb-part-main' },
            h.el('span', { class: 'body-strong cb-name', dataset: { hue: C.partHue(script, p.id) || 'none' } }, p.title),
            h.el('span', { class: 'caption tabular' }, factLine),
            both ? h.el('span', { class: 'caption cb-both' }, both) : null),
          h.el('div', { class: 'cb-part-acts' }, sel, splitBtn));
      }));
      paintOne(save);
    }

    function splitSheet(p) {
      const ranges = R.sceneRanges(cast, p.id, st);
      const places = new Map(C.sectionsOf(script).map((s) => [s.index, s.title]));
      const sels = ranges.map((rg) => {
        const cur = assignments.find((a) => a.part === p.id && ((a.from === rg.from && a.to === rg.to) || (!a.from && !a.to)));
        return h.el('select', { class: 'field-input', 'aria-label': `${places.get(rg.scene) || 'Start'}: seat` },
          h.el('option', { value: '' }, 'Open'), ...seats.map((s) => h.el('option', { value: s.id, selected: cur && cur.seat === s.id }, s.label)));
      });
      const dlg = h.el('dialog', { class: 'rd-sheet', 'aria-label': `Split ${p.title} by scene` },
        h.el('div', { class: 'rd-sheet-head' }, h.el('h2', { class: 'section-header' }, p.title)),
        h.el('ul', { class: 'cast-list' }, ranges.map((rg, i) => h.el('li', { class: 'cast-row' },
          h.el('div', { class: 'cast-main' }, h.el('span', { class: 'body' }, places.get(rg.scene) || 'Opening'), h.el('span', { class: 'caption tabular' }, lines(rg.lines))), sels[i]))),
        h.el('div', { class: 'actions' },
          h.el('button', { type: 'button', class: 'btn btn-primary', onclick: () => {
            const picked = ranges.map((rg, i) => ({ part: p.id, seat: sels[i].value, from: rg.from, to: rg.to })).filter((a) => a.seat);
            const allOne = picked.length === ranges.length && picked.every((a) => a.seat === picked[0].seat);
            set([...assignments.filter((a) => a.part !== p.id), ...(allOne ? [{ part: p.id, seat: picked[0].seat, from: null, to: null }] : picked)]);
            dlg.close();
          } }, 'Done'),
          h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => dlg.close() }, 'Cancel')));
      dlg.addEventListener('close', () => dlg.remove());
      body.append(dlg);
      dlg.showModal();
    }

    save.addEventListener('click', async () => {
      hold(save); line.textContent = '';
      try {
        const r = await API.plays.assign(pid, R.toWire(assignments)); assignments = (r.assignments || []).map((a) => ({ part: a.part, seat: a.seat, from: a.from || null, to: a.to || null })); dirty = false; delete save.dataset.busy; h.announce('Saved'); paint();
        // The cast is saved; what the class needs next is the way in (W22). Once a visit, and only when someone is cast.
        if (!shown && assignments.length) { shown = true; showCode.showModal(); }
      }
      catch (err) { console.error(err); line.textContent = say(err); free(save); }
    });
    const fill = h.el('button', { type: 'button', class: 'btn', disabled: !seats.length, onclick: () => set(R.fillEvenly(speaking(), seats, assignments, cast, w)) }, 'Fill evenly');
    const clear = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => set([]) }, 'Clear');
    const showCode = codeSheet(cls);
    let shown = false;
    const codeBtn = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => showCode.showModal() }, 'Show code');
    body.replaceChildren(
      h.el('header', { class: 'cl-head' },
        h.el('a', { class: 'caption', href: `?class=${encodeURIComponent(id)}` }, cls.name),
        h.el('h1', { class: 'view-heading', tabindex: '-1' }, rec.title || script.title)),
      seats.length ? chips : h.el('div', { class: 'state' }, h.el('p', { class: 'caption' }, 'No names yet.'),
        h.el('a', { class: 'btn', href: `?class=${encodeURIComponent(id)}` }, 'Add names')),
      offlineLine(),
      h.el('div', { class: 'actions cb-tools' }, fill, shareBtn, clear, save, codeBtn), none, line, rows, showCode);
    paint();
  }

  function leave() { stopPickups(); unwatchNet(); token += 1; }

  return { render, leave, dateText };
})();
