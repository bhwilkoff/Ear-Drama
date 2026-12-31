/**
 * The Plays views (WEB-DESIGN §4.10; PLAYS-DESIGN §2, binding): the plays a
 * person can cast, a play's parts and rights, the cast sheet, and recording
 * one part line by line. app.js's router calls render() with its helpers and
 * leave() whenever it shows another view, which ends a recording session and
 * stops the microphone.
 *
 * Every word of a script is drawn as printed; nothing here writes a list or
 * a blurb (§8 rule 2). The device voice is always labeled where it plays.
 *
 * Phase 2 (PLAYS-DESIGN §11.7, WEB-DESIGN §4.10a): a shared production's
 * parts and chosen takes are the Worker's (js/plays-share.js); recording is
 * phase 1's, on this browser, then uploaded.
 */
const PlaysUI = (() => {
  'use strict';
  const C = PlaysCore;
  const muted = typeof location !== 'undefined' && new URLSearchParams(location.search).get('mute') === '1';

  let h = null;
  let store = null;
  let token = 0;
  /** The name typed on the cast sheet, kept for this visit. */
  /** The one name a person performs under: kept on this device (the reading's name), cleared with it (W33). */
  const NAME_KEY = 'ed.readName';
  let performerName = (() => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } })();
  const keepPerformer = (v) => { performerName = v; try { if (v.trim()) localStorage.setItem(NAME_KEY, v.trim()); } catch { /* a convenience only */ } };
  /** The listen-through's rendered mix, kept for this page only: { id, from, url }. */
  let mix = null;
  let mixed = null;
  /** The live listen-through on the production page, ended when the page changes. */
  let listen = null;
  /** The voice pickers' preview voice, and the cast sheet's voiceschanged unsubscribe (§2.8). */
  let preview = null;
  let voicesOff = null;
  /** The last page drawn, redrawn when someone signs in or out here. */
  let lastDraw = null;
  const S = PlaysShare;
  const REASONS = [['offensive', 'Offensive'], ['harassment', 'Harassment'], ['personal_information', 'Personal information'],
                   ['not_a_performance', 'Not a performance'], ['other', 'Other']];
  const SCRIPT_REASONS = [['copyright', 'Copyright'], ...REASONS];

  const $ = (id) => document.getElementById(id);
  const ICON = {
    headphones: 'M12 3a9 9 0 0 0-9 9v6a3 3 0 0 0 3 3h2v-8H5v-1a7 7 0 0 1 14 0v1h-3v8h2a3 3 0 0 0 3-3v-6a9 9 0 0 0-9-9z',
    mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11z',
    wave: 'M3 10h2v4H3zm4-3h2v10H7zm4-4h2v18h-2zm4 4h2v10h-2zm4 3h2v4h-2z',
    lines: 'M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z',
    record: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z',
    stop: 'M7 7h10v10H7z',
    play: 'M8 5v14l11-7z',
    prev: 'M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6z',
    next: 'M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z',
    check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    pause: 'M7 5h4v14H7zm6 0h4v14h-4z',
    down: 'M12 16l6-6-1.4-1.4-4.6 4.6-4.6-4.6L6 10z',
    warn: 'M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z',
  };
  function svg(name, cls) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', ICON[name]);
    s.append(p);
    return s;
  }

  const num = new Intl.NumberFormat('en-US');
  const dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const lines = (n) => (n === 1 ? '1 line' : `${num.format(n)} lines`);

  async function openStore() {
    if (!store) store = PlayStore.open();
    await store.load();
    return store;
  }

  /* ---- Shared pieces ---- */

  /** The record's own evidence, verbatim and linked, then the source (§2.1). */
  function rightsLine(script) {
    const p = h.el('p', { class: 'caption play-rights' });
    const items = [];
    for (const ev of (script.rights && script.rights.evidence) || []) {
      if (!ev.claim) continue;
      items.push(ev.src ? h.el('a', { href: ev.src, rel: 'noopener' }, ev.claim) : h.el('span', {}, ev.claim));
    }
    if (script.source && script.source.url) {
      items.push(h.el('a', { href: script.source.url, rel: 'noopener' }, script.source.name));
    }
    items.forEach((n, i) => { if (i) p.append(' · '); p.append(n); });
    return p;
  }

  /** A script line with its printed directions kept apart from the words said (§3); nothing rewritten. */
  function lineView(line, cls = '') {
    const box = h.el('div', { class: `script-line ${cls}`.trim() });
    if (line.role) box.append(h.el('p', { class: 'caption line-role' }, line.role));
    const text = h.el('p', { class: 'line-text' });
    if (line.kind === 'speech') {
      (line.parts || []).forEach((piece, i) => {
        if (i) text.append(' ');
        const words = C.pieceText(piece);
        text.append(C.pieceKind(piece) === 'say' ? words : h.el('span', { class: 'line-aside' }, `(${words})`));
      });
    } else {
      text.append(h.el('span', { class: 'line-aside' }, C.printed(line.source)));
    }
    box.append(text);
    return box;
  }

  /** The Sound part's length (B32 §3.1 item 1): its cue rows, or Add sounds when the script prints none. */
  const cues = (n) => (!n ? 'Add sounds' : n === 1 ? '1 cue' : `${num.format(n)} cues`);

  function progressLine(p, script) {
    if (!script) return '';
    if (C.isComplete(p, script)) return 'Recorded';
    const total = C.speechLineIDs(script).length;
    const voiced = total - C.missingSpeech(p, script).length;
    return `${num.format(voiced)} of ${lines(total)} recorded`;
  }

  /** A shared ear drama's Library row (PLAYS-DESIGN §2.16 rule 4): what is left of the parts this person holds,
      from the local mirror (the Worker's list carries no parts). */
  function sharedLine(p, script) {
    if (!p || !script) return 'Shared';
    const held = C.castParts(script).filter(part => C.isSpeaking(part.id) && C.stateOf(p, part.id).status === 'recording');
    if (!held.length) return 'Shared';
    const left = held.reduce((n, part) => n + C.missingLines(p, script, part.id).length, 0);
    if (left) return `Shared · ${left === 1 ? '1 line to go' : `${num.format(left)} lines to go`}`;
    return held.length === 1 ? `Shared · ${held[0].title} · recorded` : 'Shared';
  }

  function partStatus(p, script, part) {
    const st = C.stateOf(p, part.id);
    const name = st.performer ? ` · ${st.performer}` : '';
    const missing = C.missingLines(p, script, part.id).length;
    switch (st.status) {
      case 'recording': return `${num.format(part.lineCount - missing)} of ${lines(part.lineCount)} recorded${name}`;
      case 'done': return `Recorded${name}`;
      case 'silent': return 'Left silent';
      default: return lines(part.lineCount);
    }
  }

  function failBox(body, err, retry) {
    console.error(err);
    body.replaceChildren(h.stateBox(h.problem(err), { retry }));
  }

  /* ---- Library's Ear dramas (WEB-DESIGN §4.7; Decision 068): this browser's productions ---- */

  const canShare = () => API.plays.available() && API.account.signedIn();
  const TAKE_NEEDS_ACCOUNT = 'Taking a part needs an account.';
  const signIn = () => { if (typeof AccountUI !== 'undefined') AccountUI.openSheet(); };

  /** This person's productions on the Worker; an own share whose creation answer was lost is adopted first (§13 item 11a), and the list read again. */
  async function listed() {
    const read = async () => (await API.plays.list()).productions || [];
    let remote = await read();
    if (await S.reconcileOwed({ api: API.plays, store, remote, me: API.account.state().user_id }).catch((e) => { console.error(e); return false; })) remote = await read();
    return remote;
  }

  /** The productions list. Record passes `onEmpty` (the section goes, no sentence) and `parts` (a held seat's row leads). */
  async function renderMine(body, helpers, opts = {}) {
    h = helpers;
    lastDraw = () => renderMine(body, helpers, opts);
    const my = ++token;
    body.replaceChildren(h.stateBox('loading'));
    try {
      await openStore();
    } catch (err) {
      if (my === token) failBox(body, err, () => renderMine(body, helpers));
      return;
    }
    if (my !== token) return;
    const out = [];
    let remote = [];
    if (canShare()) {
      try { remote = await listed(); } catch (err) { console.error(err); }
      if (my !== token) return;
    }
    const rows = S.libraryRows(store, remote).filter(r => !opts.play || playKey(r) === opts.play);
    // A class seat this device holds leads the list, so its code is typed once. No name on it (W20).
    const seated = !!opts.parts && typeof PartsUI !== 'undefined' && PartsUI.seatKeys(store).length > 0;
    if (!rows.length && !seated && opts.onEmpty) { body.replaceChildren(); opts.onEmpty(); return; }
    if (!rows.length && !seated) out.push(h.stateBox('empty', { text: 'No ear dramas yet.' }));
    else {
      const ul = h.el('ul', { class: 'play-list' });
      if (seated) {
        ul.append(h.el('li', { class: 'play-row' }, h.el('a', { class: 'play-link record-seat', href: '?read-room=parts' },
          h.el('span', { class: 'body-strong' }, 'Your parts'), h.el('span', { class: 'caption' }, 'From your class'))));
      }
      // Productions of one play share a title, so each says when it was made (or last changed, for a shared one).
      const madeMs = (p) => (p.created + 978307200) * 1000;
      const when = (r) => ` · ${r.local ? S.madeLabel(madeMs(r.local), store.productions.filter(p => p.scriptID === r.local.scriptID).map(madeMs))
        : dayFmt.format(new Date(r.remote.updated_at || 0))}`;
      // Record shows two, then All N; the whole list is `?view=record&yours=all`.
      for (const r of opts.two ? C.yoursShown(rows) : rows) {
        if (r.local) {
          const script = await store.script(r.local);
          if (my !== token) return;
          ul.append(h.el('li', { class: 'play-row' },
            h.el('a', { class: 'play-link', href: `?production=${encodeURIComponent(r.local.id)}` },
              h.el('span', { class: 'body-strong' }, r.local.title),
              h.el('span', { class: 'caption' }, (r.pid ? sharedLine(r.local, script) : C.rowLine(r.local, script)) + when(r)))));
        } else {
          const status = h.el('span', { class: 'caption refusal', role: 'alert' });
          ul.append(h.el('li', { class: 'play-row' },
            h.el('button', { type: 'button', class: 'play-link play-remote', onclick: () => openRemote(r.remote, status) },
              h.el('span', { class: 'body-strong' }, r.remote.title),
              h.el('span', { class: 'caption' }, `Shared${when(r)}`)), status));
        }
      }
      const all = opts.two && C.allLabel(rows.length);
      if (all) ul.append(h.el('li', { class: 'play-row' }, h.el('a', { class: 'play-link yours-all', href: '?view=record&yours=all' }, h.el('span', { class: 'body' }, all))));
      out.push(ul);
    }
    body.replaceChildren(...out);
  }

  /** The play a production row belongs to: its script id (a production's title is its play's). */
  const playKey = (r) => (r.local ? r.local.scriptID : r.remote.script_id) || (r.local ? r.local.title : r.remote.title);

  /** Library's Making side (WEB-DESIGN §4.7, Decision 087): the productions grouped by play, newest play first,
      each { key, title, count, state, href | remote }; the classes when signed in (null otherwise or on a failed
      read); and the class seats this browser holds. Throws only when the play store will not open. */
  async function making(helpers) {
    h = h || helpers;
    await openStore();
    let remote = [];
    if (canShare()) {
      try { remote = await listed(); } catch (err) { console.error(err); }
    }
    const groups = new Map();
    for (const r of S.libraryRows(store, remote)) {
      const k = playKey(r);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    const plays = [];
    for (const [key, rs] of groups) {
      const top = rs[0];
      const sc = top.local ? await store.script(top.local).catch(() => null) : null;
      const own = top.local ? (top.pid ? sharedLine(top.local, sc) : progressLine(top.local, sc)) : 'Shared';
      plays.push({
        key, title: top.local ? top.local.title : top.remote.title, count: rs.length,
        state: rs.length > 1 ? `${num.format(rs.length)} productions · newest ${own.charAt(0).toLowerCase()}${own.slice(1)}` : own,
        href: rs.length > 1 ? `?view=library&side=make&productions=${encodeURIComponent(key)}`
          : top.local ? `?production=${encodeURIComponent(top.local.id)}` : null,
        remote: rs.length === 1 && !top.local ? top.remote : null,
      });
    }
    let classes = null;
    if (canShare()) {
      try { classes = await API.plays.classes(); } catch (err) { console.error(err); }
    }
    const seats = typeof PartsUI !== 'undefined' ? PartsUI.seatKeys(store) : [];
    return { plays, classes, seats };
  }

  /** Record's Classes (WEB-DESIGN §4.15 item 4): the classes this person teaches, absent when there are none. Make a class is in Record's head; a student joins by the class code at Join (a seat, no account). */
  async function classDoor(body, helpers) {
    h = h || helpers;
    if (!API.plays.available()) { body.replaceChildren(); return; }
    if (!API.account.signedIn()) {
      body.replaceChildren();
      const off = API.account.onChange(() => {
        if (!API.account.signedIn()) return;
        off();
        if (body.isConnected) classDoor(body, helpers).catch(e => console.error(e));
      });
      return;
    }
    const box = await classesBox();
    body.replaceChildren(...(box ? [box] : []));
  }

  /** Record's Make a class: the account first, with its reason; then the name and Under 13 in a dialog. */
  function makeClass(helpers, onMade) {
    h = h || helpers;
    if (!API.account.signedIn()) {
      if (typeof AccountUI !== 'undefined') AccountUI.openSheet({ reason: 'Classes need an account.' });
      return;
    }
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const cname = h.el('input', { class: 'field-input', type: 'text', id: 'class-name', maxlength: '40', required: true, autocomplete: 'off' });
    const under = h.el('input', { type: 'checkbox', id: 'class-under13' });
    const make = h.el('button', { type: 'submit', class: 'btn btn-primary' }, 'Make a class');
    const d = h.el('dialog', { class: 'account-sheet mk-class', 'aria-labelledby': 'mk-class-h' });
    const away = () => d.close();
    d.addEventListener('close', () => { window.removeEventListener('popstate', away); d.remove(); });
    window.addEventListener('popstate', away);
    d.append(
      h.el('h2', { class: 'section-header', id: 'mk-class-h' }, 'Make a class'),
      h.el('form', { class: 'class-form', onsubmit: async (e) => {
        e.preventDefault();
        make.disabled = true;
        line.textContent = '';
        try {
          const made = await API.plays.createClass(cname.value, under.checked);
          d.close();
          if (made && made.id) h.navigate(`?class=${encodeURIComponent(made.id)}`); else if (onMade) onMade();
        } catch (err) { console.error(err); line.textContent = S.line(err); make.disabled = false; }
      } },
        h.el('label', { class: 'body-strong', for: 'class-name' }, 'Class name'), cname,
        h.el('label', { class: 'check', for: 'class-under13' }, under, h.el('span', { class: 'body' }, 'Under 13')),
        line,
        h.el('div', { class: 'actions' }, make, h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => d.close() }, 'Cancel'))));
    document.body.append(d);
    d.showModal();
    cname.focus();
  }

  /** Home's Open parts (WEB-DESIGN §4.2 item 7, owner 2026-11-14): shared productions someone else directs
      that this signed-in person belongs to, each with a speaking part still open, newest first, at most five;
      null when there are none. A person's own productions are Record's Yours, never here. */
  async function openParts(helpers) {
    h = h || helpers;
    if (!canShare()) return null;
    const me = API.account.state().user_id;
    const listed = ((await API.plays.list()).productions || []).filter(r => r.director && r.director !== me)
      .sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0)).slice(0, 8);
    const rows = [];
    for (const r of listed) {
      if (rows.length >= 5) break;
      let rec = null;
      try { rec = await API.plays.get(r.id); } catch (err) { console.error(err); continue; }
      // The record's parts are the cast sheet's, so a script is read only for a catalog play's order; an own script's text is not fetched for a count.
      let script = null;
      try { script = S.isOwnId(rec.scriptID) ? null : await S.scriptOf({ api: API, id: rec.scriptID, revision: rec.scriptRevision }); } catch { script = null; }
      const state = S.ownState(rec);
      const open = state && state.state !== 'kept' ? [] : C.openSpeakingParts(rec, script);
      if (open.length) rows.push({ r, n: open.length });
    }
    if (!rows.length) return null;
    await openStore();
    const ul = helpers.el('ul', { class: 'play-list', 'aria-labelledby': 'open-parts-h' });
    for (const { r, n } of rows) {
      const status = helpers.el('span', { class: 'caption refusal', role: 'alert' });
      ul.append(helpers.el('li', { class: 'play-row' },
        helpers.el('button', { type: 'button', class: 'play-link play-remote', onclick: () => openRemote(r, status) },
          helpers.el('span', { class: 'body-strong' }, r.title),
          helpers.el('span', { class: 'caption' }, n === 1 ? '1 open part' : `${num.format(n)} open parts`)), status));
    }
    return helpers.el('section', { class: 'block home-open-parts' },
      helpers.el('h3', { class: 'section-header', id: 'open-parts-h' }, 'Open parts'), ul);
  }

  /** A shared production's script, for a member of it. */
  const memberScript = (rec) => S.scriptOf({ api: API, store, id: rec.scriptID, revision: rec.scriptRevision, who: { pid: rec.id }, fit: S.fits.record(rec) });

  /** A shared production this browser has not opened: made here from its script (§11.7 rule 11, §13 item 11). */
  async function openRemote(remote, status) {
    try {
      const rec = await API.plays.get(remote.id);
      const script = await memberScript(rec);
      const local = await S.localFor(store, rec.id, script, rec);
      h.navigate(`?production=${encodeURIComponent(local.id)}`);
    } catch (err) { console.error(err); status.textContent = S.line(err); }
  }
  /* ---- Direction D's making pieces (WEB-DESIGN §4.10b): the board, the fingerprint, faces ---- */

  /** Every castable script is a play: it stands on the drama board (its genre is never named). */
  const BOARD = 'drama';
  const speakingParts = (script) => C.castParts(script).filter(x => C.isSpeaking(x.id));
  const hueOf = (script, part) => C.partHue(script, part) || 'none';

  /** The cast fingerprint: each speaking part's share of the play's lines, largest first (a library row's `cast`, or the script's own). */
  function fingerprint(script, cls = '') {
    const parts = C.castOf(script).map((lineCount, i) => ({ lineCount, hue: C.PART_HUES[i] || 'none' }));
    const el = (tag, attrs, ...kids) => {
      const n = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      n.append(...kids);
      return n;
    };
    return el('span', { class: `pl-print ${cls}`.trim(), role: 'img', 'aria-label': parts.length === 1 ? '1 part' : `${num.format(parts.length)} parts, largest first` },
      ...parts.map(x => el('i', { 'data-hue': x.hue, style: `flex: ${x.lineCount} 1 0` })));
  }

  /** Where a part speaks: 24 bars across the script, each its share of the part's lines there. */
  const BINS = 24;
  function presence(script, part) {
    const counts = new Array(BINS).fill(0);
    const n = script.lines.length || 1;
    script.lines.forEach((l, i) => { if (C.linePart(l) === part) counts[Math.min(BINS - 1, Math.floor(i * BINS / n))] += 1; });
    const max = Math.max(1, ...counts);
    return h.el('span', { class: 'pl-presence', dataset: { hue: hueOf(script, part) }, 'aria-hidden': 'true' },
      counts.map(c => h.el('i', c ? { style: `height: ${Math.max(3, Math.round(18 * c / max))}px` } : { class: 'z' })));
  }

  /** Who a line or a part is heard as: its performer's name, "Recorded", or the device voice (§5 rule 3). */
  function heardAs(p, script, part, lineID = null) {
    const st = C.stateOf(p, part);
    const human = lineID ? !!C.usableTake(p, lineID) : C.linesFor(script, part).some(l => C.usableTake(p, l.id));
    if (!human) return C.isSpeaking(part) ? 'Device voice' : 'Open';
    return st.performer || 'Recorded';
  }

  /** The voice chip of a part no person holds; the picker's preview speaks through one muted-aware voice. */
  function voiceChip(script, cast, part, chips, onChange) {
    if (!preview) preview = StandInVoice.create({ muted });
    const c = CastUI.chip({ script, cast, voice: preview, part, onChange });
    chips.push(c);
    return c;
  }

  /** A part's face: a performer is a filled circle on the part's mark; the device voice a dashed ring. */
  function face(script, part, { who = null, voice = false, ok = false, size = '', live = false, now = false } = {}) {
    const f = h.el('span', { class: `pl-face${voice ? ' voice' : ''}${size ? ` ${size}` : ''}${live ? ' live' : ''}${now ? ' now' : ''}`,
                             dataset: { hue: hueOf(script, part) }, 'aria-hidden': 'true' });
    // Sound and the stage directions are not people: a mark, never an initial (both would be "S").
    if (voice || part === C.SOUND) f.append(svg('wave'));
    else if (part === C.DIRECTIONS && !who) f.append(svg('lines'));
    else f.append(((who || C.partTitle(part)).trim().charAt(0) || '?').toUpperCase());
    if (ok) f.append(h.el('span', { class: 'ok' }, svg('check')));
    return f;
  }

  /** The head board of a play or a production: the play's window (B31 §3.5: a picture of the play, else on its own
      page its title page or author's portrait, else its label) on the form's board, the fingerprint as its mark;
      a finished drama keeps its part-color disc. */
  function playBoard(script, name, kicker, facts, art = null, { hero = false, picture = null } = {}) {
    const genre = art && art.kind ? BOARD : script.hue || '';
    const series = art && art.kind ? { kind: 'play', name, genre, picture, ...art } : { ...h.playArt(script, hero), name, genre, picture };
    return h.headBoard({ series, kicker, name, facts,
                         mark: fingerprint(script, 'g-head-strip pl-print-head'), ...(hero ? { hero: true, picture } : {}) });
  }
  const kindOf = (script) => (script.kind === 'own' ? 'Your script' : script.kind === 'radio' ? 'Radio play' : 'Stage play');
  /** A play's kicker (B31 §3.5): its kind, then its form and One act, each only when the record says it. */
  const kickerOf = (script) => [kindOf(script), script.form && FindCore.FORM_LABEL[script.form], script.oneAct ? 'One act' : null].filter(Boolean).join(' · ');
  /** An own script or a production of one (PLAYS-DESIGN §13). */
  const isOwn = (script) => !!script && script.kind === 'own';

  /** The page's own heading gives way to the head board's. */
  function boardHeading(on) {
    const ph = $('plays-h');
    const had = document.activeElement === ph;
    ph.hidden = on;
    if (on && had) { const b = $('plays-body').querySelector('h1'); if (b) b.focus({ preventScroll: true }); }
  }

  /** A part card: face, name, length, where it speaks, then who holds it and its one action. */
  function partCard(script, part, { who = null, voice = false, ok = false, mine = false, status = null, fact = null, both = null, state = null, href = null, actions = null } = {}) {
    const name = h.el('span', { class: 'pl-part-name' }, part.title);
    return h.el('li', { class: `pl-part${mine ? ' mine' : ''}`, dataset: { ...(typeof status === 'string' ? { status } : {}), ...(state ? { state } : {}) } },
      h.el('span', { class: 'pl-part-head' }, face(script, part.id, { who, voice, ok, size: 'sm' }),
        href ? h.el('a', { class: 'pl-part-link', href }, name) : name),
      h.el('span', { class: 'caption tabular pl-part-len' }, part.id === C.SOUND ? cues(part.lineCount) : lines(part.lineCount)),
      presence(script, part.id),
      status || both ? h.el('span', { class: 'caption pl-part-who' }, status, fact ? h.el('span', { class: 'pl-part-fact' }, fact) : null,
        both ? h.el('span', { class: 'pl-part-fact' }, both) : null) : h.el('span', { class: 'pl-part-who' }),
      actions && actions.childNodes.length ? actions : h.el('span', { class: 'pl-part-hold' }));
  }

  /**
   * One part of a cast sheet, local or shared (WEB-DESIGN §4.10d item 1; PLAYS-DESIGN §2.13 rule 1). `x`:
   * `status`, `who`, `kept`; `mine` (this person holds it), `director` (may put down another's), `free` (may
   * take it); `lead` (this card's move is the screen's one ink, PLAYS-DESIGN §2.16 rule 2); `open` (what an untouched open part shows), `line` (the whole status line, when the
   * part counts something else), `fact`; `href` (its studio); `take`, `putDown`, `silent`: the moves, each
   * resolving true when it happened; `redraw`.
   */
  function sheetCard(script, part, x) {
    const acts = h.el('div', { class: 'pl-part-acts' });
    const press = (label, cls, move, then, aria = null) => {
      const b = h.el('button', { type: 'button', class: cls, ...(aria ? { 'aria-label': aria } : {}), onclick: async () => {
        b.disabled = true;
        if (await move()) then(); else b.disabled = false;
      } }, label);
      return b;
    };
    const st = x.status;
    const silent = () => (C.isSpeaking(part.id) || !x.silent ? [] : [press('Leave silent', 'btn btn-ghost', x.silent, x.redraw)]);
    if (st === 'recording' && x.mine) {
      acts.append(h.el('a', { class: x.lead ? 'btn btn-primary' : 'btn', href: x.href }, 'Record'), press('Put down', 'btn btn-ghost', x.putDown, x.redraw), ...silent());
    } else if (st === 'recording' && x.director) {
      acts.append(press('Put down', 'btn btn-ghost', x.putDown, x.redraw));
    } else if (st === 'done' && x.mine) {
      acts.append(h.el('a', { class: 'btn', href: x.href }, 'Record again'));
    } else if ((st === 'open' || st === 'silent') && x.free) {
      acts.append(press('Take part', x.lead ? 'btn btn-primary' : 'btn', x.take, () => h.navigate(x.href), `Take part: ${part.title}`),
        ...(st === 'open' ? silent() : []));
    }
    const count = `${num.format(x.kept)} of ${num.format(part.lineCount)}`;
    const status = x.line !== undefined && x.line !== null ? x.line
      : st === 'recording' ? (x.who ? `${x.who} · ${count}` : count)
        : st === 'done' ? (x.who ? `${x.who} · recorded` : 'Recorded')
          : st === 'silent' ? 'Left silent'
            : x.kept ? count : (x.open || null);
    const held = st === 'recording' || st === 'done';
    return partCard(script, part, { who: held ? x.who : null, voice: !held, ok: st === 'done', mine: held && !!x.mine, status, fact: x.fact || null, both: x.both || null,
                                    state: st, href: x.mine || !held ? x.href : null, actions: acts });
  }

  /**
   * A scene card's door (PLAYS-DESIGN §2.12): this scene's production, the newest one here of the same play and
   * range that is not shared, else a new one; then its cast sheet. Rejects with `account` set when making one would
   * be a signed-out person's second (Decision 079).
   */
  async function recordScene(row, scene) {
    await openStore();
    const range = { from: scene.line, to: scene.to };
    const have = store.productions.filter(p => p.scriptID === row.id && !store.share(p.id) && C.sameRange(p.range, range))
      .sort((a, b) => b.created - a.created)[0];
    if (have) return have.id;
    const whole = await API.playScript(row.id);
    if (!whole) throw new Error('script not found');
    if (C.secondNeedsAccount(store.productions, API.account.signedIn(), (id) => !!store.share(id))) {
      throw Object.assign(new Error('A second ear drama needs an account.'), { account: true, limit: limitOffer(store) });
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return (await store.create(whole, { range, heading: scene.heading })).id;
  }

  /** The refusal's second way on (Decision 099): when exactly one ear drama counts, Delete {title} frees the place. */
  function limitOffer(s) {
    const mine = C.limitHolders(s.productions, (id) => !!s.share(id));
    if (mine.length !== 1) return {};
    return { remove: { title: mine[0].title, run: () => s.delete(mine[0].id) } };
  }

  /* ---- Start an ear drama (§2.1): a play's page and Surprise both offer it ---- */

  function startButton(script, helpers, { primary = false } = {}) {
    h = h || helpers;
    const box = helpers.el('span', { class: 'start-drama' });
    const error = helpers.el('span', { class: 'caption refusal', role: 'alert' });
    const start = helpers.el('button', { type: 'button', class: primary ? 'btn btn-primary' : 'btn', onclick: async () => {
      start.disabled = true;
      try {
        await openStore();
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        // A library row (WEB-DESIGN §4.15) carries no lines: the whole script is fetched to cast it.
        const whole = Array.isArray(script.lines) ? script : await API.playScript(script.id);
        if (!whole) throw new Error('script not found');
        // Signed out, a second production asks for an account here, with the reason (Decision 079).
        if (C.secondNeedsAccount(store.productions, API.account.signedIn(), (id) => !!store.share(id))) {
          start.disabled = false;
          if (typeof AccountUI !== 'undefined') AccountUI.openSheet({ reason: 'A second ear drama needs an account.', then: () => start.click(), ...limitOffer(store) });
          return;
        }
        const p = await store.create(whole);
        helpers.navigate(`?production=${encodeURIComponent(p.id)}`, $('view-plays').hidden === false);
      } catch (err) {
        console.error(err);
        error.textContent = 'This browser could not save an ear drama.';
        start.disabled = false;
      }
    } }, 'Record this');
    box.append(start, error);
    return box;
  }

  /** Read (WEB-DESIGN §4.16, Decision 076): the reader, for anyone, no account. `icon` is the tile's corner button. */
  function readLink(id, { icon = false, line = null } = {}) {
    const a = document.createElement('a');
    a.href = `?read=${encodeURIComponent(id)}${line ? `&line=${encodeURIComponent(line)}` : ''}`;
    if (!icon) {
      a.className = 'btn btn-ghost ear-drama-only';
      a.textContent = 'Read';
      return a;
    }
    a.className = 'icon-btn g-tile-read ear-drama-only';
    a.setAttribute('aria-label', 'Read');
    a.title = 'Read';
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', BOOK);
    s.append(path);
    a.append(s);
    return a;
  }
  const BOOK = 'M21 5c-1.1-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z';

  /* ---- A play: its head board, its parts, its rights ---- */

  async function renderScript(body, my, id) {
    body.replaceChildren(h.stateBox('loading'));
    let script;
    let frozen = false;
    try {
      script = await API.playScript(id);
      frozen = !!script && isOwn(script) && await OwnScripts.shared().frozen(id);
    } catch (err) {
      if (my === token) failBox(body, err, () => renderScript(body, my, id));
      return;
    }
    if (my !== token) return;
    if (!script) {
      $('plays-h').textContent = 'Ear drama';
      if (/^own-/.test(id)) { OwnUI.notDone(body, h, id); return; }
      body.replaceChildren(h.stateBox('missing'));
      return;
    }
    h.setTitle(script.title);
    $('plays-h').textContent = script.title;
    const parts = speakingParts(script);
    const lead = API.playLead(script);
    const voices = C.voicesOf(script), minutes = C.minutesOf(script);
    const author = C.authorFacts(script) || C.authorLine(script);
    const board = playBoard(script, script.title, kickerOf(script),
      [author ? `${script.attributed ? 'Attributed to ' : ''}${author}` : null, script.year ? String(script.year) : null,
       `${num.format(voices)}\u00a0${voices === 1 ? 'voice' : 'voices'}`, `About\u00a0${num.format(minutes)}\u00a0min`],
      null, { hero: true, picture: lead });
    // Read together stands beside Record this in the same style as Read and Print.
    const together = typeof ReadUI !== 'undefined' ? ReadUI.startButton(script, h, isOwn(script) ? () => roomFor(script) : null) : null;
    together?.querySelector?.('button')?.classList.replace('btn-way', 'btn-ghost');
    body.replaceChildren(...[board, h.heroCredit ? h.heroCredit(board, lead) : null].filter(Boolean),
      h.el('div', { class: 'actions actions-one actions-start ear-drama-only' }, startButton(script, h, { primary: true }), readLink(script.id),
        h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => PrintUI.open(script) }, 'Print'),
        together),
      h.el('section', { class: 'block' },
        h.el('h2', { class: 'section-header', id: 'play-parts-h' }, 'Parts'),
        h.el('ul', { class: 'pl-grid', 'aria-labelledby': 'play-parts-h' },
          C.castParts(script).map(part => partCard(script, part)))),
      isOwn(script) ? OwnUI.foot(script, h, { frozen }) : rightsLine(script));
    boardHeading(true);
    if (!isOwn(script)) playNeighbors(body, my, script).catch((e) => console.error(e));
  }

  /** Under a library play's parts (B31 §3.5): its scenes for two voices, then Same voices and length (the rule as
      the heading: within one voice and 15 minutes), then More by the author. A section with nothing is absent. */
  async function playNeighbors(body, my, script) {
    const { rows, collections } = await h.loadFinder();
    if (my !== token) return;
    const row = rows.find(r => r.id === script.id) || script;
    const at = body.querySelector('.play-rights') || null;
    const put = (sec) => (at ? at.before(sec) : body.append(sec));
    const rail = (id, title, items, href = null, count = null) => h.el('section', { class: 'shelf', 'aria-labelledby': id },
      h.railHead(id, title, count, href), h.el('ul', { class: 'rail g-rail', 'aria-labelledby': id }, ...items));
    const scenes = (Array.isArray(row.scenes) ? row.scenes : []).filter(sc => sc.voices === 2 && sc.line);
    if (scenes.length) {
      put(h.el('section', { class: 'shelf', 'aria-labelledby': 'pp-scenes-h' }, h.railHead('pp-scenes-h', 'Scenes for two voices', null, null),
        h.el('ul', { class: 'rail pl-scard-rail', 'aria-labelledby': 'pp-scenes-h' }, ...scenes.map(scene => h.sceneTile({ row, scene }, { inPlay: true })))));
    }
    const same = FindCore.sameShape(rows, row);
    if (same.length) put(rail('pp-same-h', 'Same voices and length', same.map(h.playTile)));
    const by = FindCore.byAuthor(rows, collections, row);
    if (by.plays.length) {
      const surname = LabelCore.surnameOf(C.authorLine({ authors: (row.authors || []).slice(0, 1) }));
      const name = surname ? surname.charAt(0) + surname.slice(1).toLowerCase() : '';
      put(rail('pp-by-h', name ? `More by ${name}` : 'More by the author', by.plays.map(h.playTile),
        by.id && by.total > by.plays.length ? `?view=record&collection=${encodeURIComponent(by.id)}` : null));
    }
  }

  /* ---- The cast sheet (§2.2-2.5) ---- */

  /** Which one move leads a cast sheet (PLAYS-DESIGN §2.16 rule 2): Play once Recorded, else Record on a part I hold
      with a line left, else Take part on the suggested part, else Listen through. */
  function leadOf({ recorded = false, record = false, take = false } = {}) {
    return recorded ? 'play' : record ? 'record' : take ? 'take' : 'listen';
  }

  /** Rule 4 of PLAYS-DESIGN §2.12, said once on the cast sheet when a revision moved a scene's bound. */
  const RANGE_DROPPED = 'The scene\u2019s lines changed. This ear drama is the whole play now.';

  async function production(my, id) {
    await openStore();
    const p = store.production(id);
    const script = p && await store.script(p);
    return my === token ? { p, script } : null;
  }

  function notOnDevice(body) {
    $('plays-h').textContent = 'Ear drama';
    body.replaceChildren(h.stateBox('empty', { text: 'This ear drama is not in this browser.', action: { label: 'Record a play', href: '?view=record' } }));
  }

  async function renderProduction(body, my, id, given = null) {
    lastDraw = () => renderProduction(body, token, id);
    body.replaceChildren(h.stateBox('loading'));
    let got;
    try { got = await production(my, id); } catch (err) {
      if (my === token) failBox(body, err, () => renderProduction(body, my, id));
      return;
    }
    if (!got) return;
    const { p, script } = got;
    if (!p || !script) { notOnDevice(body); return; }
    h.setTitle(p.title);
    $('plays-h').textContent = p.title;
    const link = store.share(id);
    if (link) return renderShared(body, my, p, script, link, given);

    const refusal = h.el('p', { class: 'caption refusal', role: 'alert' });
    const apply = async (change) => {
      const latest = store.production(id);
      refusal.textContent = '';
      try {
        await store.update(change(latest));
        return true;
      } catch (err) {
        refusal.textContent = err instanceof C.Refusal ? C.refusalText(err) : String(err.message || err);
        return false;
      }
    };
    const rerender = () => renderProduction(body, token, id);
    const next = C.next(p, script);
    // Record opens at the part's first line without a take, so going on never records a kept line again (walk WT-04).
    const partHref = (part) => { const at = C.missingLines(p, script, part)[0]; return `?production=${encodeURIComponent(id)}&part=${encodeURIComponent(part)}${at ? `&line=${encodeURIComponent(at)}` : ''}`; };

    // One name for every Take part on the sheet (the prototype's "Recording as"), optional as before.
    const performer = h.el('input', { class: 'field-input', type: 'text', name: 'performer', autocomplete: 'name', id: 'pl-performer',
                                      placeholder: 'Your name', value: performerName });
    performer.addEventListener('input', () => { keepPerformer(performer.value); });
    const cast = CastUI.castFor({ script, production: p.id });
    const chips = [];
    if (voicesOff) voicesOff();
    voicesOff = StandInVoice.onVoices(() => chips.forEach(c => c.isConnected && c.paint()));
    const recordingPart = C.castParts(script).map(part => part.id).find(pid => C.stateOf(p, pid).status === 'recording') || null;
    const lead = leadOf({ recorded: C.isComplete(p, script), record: !!recordingPart, take: !!next });
    // Parts held on this device, one holder to a name typed at Take part (BIBLE C2).
    const doubled = C.doubledFacts(script, C.castParts(script).filter(part => ['recording', 'done'].includes(C.stateOf(p, part.id).status))
      .map(part => ({ part: part.id, holder: C.stateOf(p, part.id).performer || '' })));
    const cards = C.castParts(script).map(part => {
      const st = C.stateOf(p, part.id);
      const held = st.status === 'recording' || st.status === 'done';
      const who = st.performer || null;
      // A part no person holds shows the voice that reads it (PLAYS-DESIGN §2.8; WEB-DESIGN §4.10).
      const voiced = st.status === 'open' && ['Device voice', 'Open'].includes(heardAs(p, script, part.id));
      // Sound counts cues and beds; Stage directions count what is recorded, the rest silent (B32 §2, §3.1 item 1).
      const sound = part.id === C.SOUND && typeof SoundCore !== 'undefined';
      const dirs = part.id === C.DIRECTIONS && typeof SoundCore !== 'undefined';
      const soundLine = sound && !(st.status === 'open' && !SoundCore.summary(script, p).sounds) ? SoundCore.partLine(script, p, st.status !== 'open') : null;
      const line = sound && st.status !== 'silent' ? (soundLine ? (who && st.status !== 'open' ? `${who} · ` : '') + soundLine : null)
        : dirs && st.status === 'recording' ? (who ? `${who} · ` : '') + SoundCore.directionsLine(script, p) : null;
      return sheetCard(script, part, {
        status: st.status, who, kept: part.lineCount - C.missingLines(p, script, part.id).length,
        mine: held, free: true, lead: (lead === 'record' && part.id === recordingPart) || (lead === 'take' && part.id === next), href: partHref(part.id), line, redraw: rerender,
        both: (doubled.find(d => d.part === part.id) || {}).line,
        open: voiced ? voiceChip(script, cast, part.id, chips, () => {
          // A voice for directions or sound changes what the listen-through reads: plan it again.
          if (!C.isSpeaking(part.id) && !(listen && listen.playing)) rerender();
        }) : heardAs(p, script, part.id),
        take: () => apply(cur => C.take(cur, script, part.id, performer.value)),
        putDown: () => apply(cur => C.putDown(cur, script, part.id)),
        silent: () => apply(cur => C.leaveSilent(cur, script, part.id)),
      });
    });

    const manage = h.el('div', { class: 'actions' });
    if (chips.length) {
      manage.append(h.el('button', { type: 'button', class: 'btn', onclick: () => {
        cast.recast();
        h.announce('Recast');
        if (listen && listen.playing) chips.forEach(c => c.paint());
        else rerender();
      } }, 'Recast all'));
      const better = CastUI.offer();
      if (better) manage.append(better);
    }
    if (C.unusedTakes(p).length) {
      manage.append(h.el('button', { type: 'button', class: 'btn', onclick: async () => {
        const n = C.unusedTakes(store.production(id)).length;
        // eslint-disable-next-line no-alert
        if (!confirm(`Delete ${n === 1 ? '1 unused take' : `${num.format(n)} unused takes`}?`)) return;
        await store.discardUnusedTakes(id);
        h.announce('Unused takes deleted');
        rerender();
      } }, 'Delete unused takes'));
    }
    manage.append(deleteButton(p));

    body.replaceChildren(...[
      playBoard(script, p.title, 'Ear drama', [progressLine(p, script)]),
      store.takeDropped(id) ? h.el('p', { class: 'caption refusal', role: 'status' }, RANGE_DROPPED) : null,
      listenThrough(p, script, rerender, { lead: lead === 'listen' || lead === 'play' }),
      cards.some(c => ['open', 'silent'].includes(c.dataset.state)) ? h.el('label', { class: 'pl-as', for: 'pl-performer' }, h.el('span', { class: 'body' }, 'Recording as'), performer) : null,
      h.el('ul', { class: 'pl-grid', 'aria-label': 'Parts' }, cards),
      refusal,
      shareBox(p, script, rerender),
      manage].filter(Boolean));
    boardHeading(true);
  }

  function deleteButton(p) {
    return h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: async () => {
      if (!confirm(`Delete ${p.title}? Every take is removed from this browser.`)) return;
      if (mix && mix.id === p.id) { URL.revokeObjectURL(mix.url); mix = null; }
      await store.delete(p.id);
      VoiceCast.forget(VoiceCast.productionKey(p.id));
      h.navigate('?view=library&side=make', true);
    } }, 'Delete ear drama');
  }

  /* ---- Phase 2: a production shared through the Worker (PLAYS-DESIGN §11.7) ---- */

  /** Who can read a shared own script, in the one line that says so (§13 item 11). */
  const READERS = 'Only people you invite can read this script.';
  const CLASS_READERS = 'Only this class can read this script.';

  /**
   * The production a reading of an own script carries (§13 item 13): the one this person already shared, or one
   * shared now, once they say so. null when they did not; a refusal is thrown.
   */
  async function roomFor(script) {
    if (!API.account.signedIn()) { signIn(); throw { code: 'needs_account' }; }
    if (!(await AgeGate.ask(h))) return null;
    await openStore();
    const me = API.account.state().user_id;
    for (const p of store.productions) {
      const link = store.share(p.id);
      if (p.scriptID !== script.id || !link || !link.pid || link.seat) continue;
      const rec = await API.plays.get(link.pid).catch((e) => { if (e.status === 404) return null; throw e; });
      const own = rec && rec.director === me && rec.scriptRevision === script.revision ? S.ownState(rec, me) : null;
      if (!own || own.state === 'removed' || rec.class_id) continue;
      if (own.state === 'owed') await S.sendScript({ api: API.plays, pid: link.pid, script: await store.script(p) });
      return { production_id: link.pid };
    }
    // eslint-disable-next-line no-alert
    if (!confirm(`Share ${script.title}? People who join the reading can read it.`)) return null;
    const local = await store.create(script);
    try {
      const rec = await S.share({ api: API.plays, store, local, script });
      if (rec.unsent) throw rec.unsent;
      return { production_id: rec.id };
    } catch (err) {
      await store.discardIfAbandoned(local.id).catch(() => {});
      throw err;
    }
  }

  /** An invite link made and not yet seen on the shared sheet: local production id to the Worker's answer. */
  const madeInvites = new Map();
  /** The link in its field with Share link, and how long it works. */
  function inviteLink(slot, made, title) {
    const url = S.inviteLink(made.token, location.origin);
    const field = h.el('input', { class: 'field-input', type: 'text', readonly: true, value: url, 'aria-label': 'Invite link' });
    const days = Math.max(1, Math.round((made.expires_at - Date.now()) / 86400000));
    const said = h.el('p', { class: 'caption invite-status', role: 'status' });
    slot.replaceChildren(h.el('div', { class: 'take-form' }, field,
      h.el('button', { type: 'button', class: 'btn', onclick: async () => {
        try { if ((await shareTarget({ title, text: title, url })) === 'copied') copied(slot); } catch { field.select(); }
      } }, 'Share link')),
      h.el('p', { class: 'caption' }, days === 1 ? 'Works for 1 day.' : `Works for ${num.format(days)} days.`), said);
    return url;
  }
  /** "Link copied" in view beside the link, not only to a screen reader (PLAYS-DESIGN §2.16 rule 7). */
  function copied(slot) {
    const said = slot && slot.querySelector('.invite-status');
    if (said) said.textContent = 'Link copied';
    else h.announce('Link copied');
  }

  /** Invite (PLAYS-DESIGN §2.15): one button asks the name once, shares, makes the link and opens the share sheet. Signed in only. */
  function shareBox(p, script, rerender) {
    const box = h.el('div', { class: 'share-box' });
    if (!API.plays.available()) return box;
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const readers = isOwn(script) ? [h.el('p', { class: 'caption' }, READERS)] : [];
    if (!API.account.signedIn()) {
      box.append(h.el('div', { class: 'actions' }, h.el('button', { type: 'button', class: 'btn', onclick: signIn }, 'Invite')),
        h.el('p', { class: 'caption' }, 'Inviting needs an account.'), ...readers);
      return box;
    }
    if (notSent.has(p.id)) { line.textContent = S.line(notSent.get(p.id)); notSent.delete(p.id); }
    const name = h.el('input', { class: 'field-input', type: 'text', name: 'director', autocomplete: 'name', maxlength: '40',
                                 placeholder: 'Your name', 'aria-label': 'Your name, optional', value: performerName });
    const go = h.el('button', { type: 'submit', class: 'btn' }, 'Invite');
    box.append(h.el('form', { class: 'take-form', onsubmit: async (e) => {
      e.preventDefault();
      if (!(await AgeGate.ask(h))) return;
      go.disabled = true;
      line.textContent = '';
      try {
        // The name typed once under Recording as stands for the director too, unless one is typed here (WT-03).
        const rec = await S.share({ api: API.plays, store, local: store.production(p.id), script, displayName: name.value.trim() || performerName });
        if (rec.unsent) notSent.set(rec.id, rec.unsent);
        else {
          const made = await API.plays.invite(rec.id);
          madeInvites.set(p.id, made);
          // The link is drawn on the sheet first; the share sheet comes after, so a first Invite always shows it (WK-05).
          await rerender();
          const url = S.inviteLink(made.token, location.origin);
          try { if ((await shareTarget({ title: p.title, text: p.title, url })) === 'copied') copied(document.querySelector('.invite-slot')); } catch { /* the link stands on the sheet */ }
          return;
        }
        rerender();
      } catch (err) {
        console.error(err);
        line.textContent = S.line(err);
        go.disabled = false;
      }
    } }, name, go), ...readers, line);
    return box;
  }

  /** Why a script was not sent, for this visit: the Worker keeps only that it is owed. */
  const notSent = new Map();

  /**
   * What a shared own script's cast sheet adds after its Parts (§13 items 11, 12, 13, 15): who can read it or the
   * state's refusal, the reason it has no Publish, then Read together, Edit a copy, Report script.
   */
  function ownBox(rec, script, me, p, rerender) {
    const own = S.ownState(rec, me);
    if (!own) return null;
    const directs = rec.director === me;
    const err = h.el('p', { class: 'caption refusal', role: 'alert' });
    const acts = h.el('div', { class: 'actions' });
    const box = h.el('section', { class: 'own-share', 'aria-label': 'Script' });
    if (own.state === 'owed') {
      const why = notSent.get(rec.id);
      const again = directs ? h.el('button', { type: 'button', class: 'btn', onclick: async () => {
        again.disabled = true;
        err.textContent = '';
        const e = await S.sendOrUndo({ api: API.plays, pid: rec.id, script });
        if (!e) { notSent.delete(rec.id); h.announce('Shared'); rerender(); return; }
        console.error(e);
        if (S.passes(e)) { notSent.set(rec.id, e); err.textContent = S.line(e); again.disabled = false; return; }
        await store.unshare(p.id);
        notSent.set(p.id, e);
        rerender();
      } }, 'Try again') : null;
      box.append(h.el('p', { class: 'caption refusal', role: 'alert' }, directs ? 'The script was not sent.' : S.line({ code: 'no_script' })));
      if (again) acts.append(again);
      if (why && directs) err.textContent = S.line(why);
    } else if (own.state === 'removed') {
      box.append(h.el('p', { class: 'caption refusal' }, S.line({ code: 'script_removed' })));
    } else {
      box.append(h.el('p', { class: 'caption' }, rec.class_id ? CLASS_READERS : directs ? READERS : 'Only people invited can read this script.'));
    }
    box.append(err, h.el('p', { class: 'caption' }, 'This script can’t be published.'));
    if (own.state === 'kept' && directs && !rec.class_id && typeof ReadUI !== 'undefined') {
      const b = ReadUI.startButton(script, h, () => ({ production_id: rec.id }), err);
      if (b) acts.append(b);
    }
    if (own.mine) {
      const copy = h.el('button', { type: 'button', class: 'btn', onclick: () => OwnUI.editCopy(script, h, copy, err) }, 'Edit a copy');
      acts.append(copy);
    } else if (own.state === 'kept') {
      const rep = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => {
        acts.replaceWith(reportForm(rec.id, { script: true }, (done) => {
          if (!done) { rerender(); return; }
          sharedShown = null;
          $('plays-body').replaceChildren(h.el('p', { class: 'caption', role: 'status' }, 'Reported. This ear drama is hidden from you.'),
            h.el('div', { class: 'actions' }, deleteButton(p)));
        }, SCRIPT_REASONS));
      } }, 'Report script');
      acts.append(rep);
    }
    if (acts.childNodes.length) box.append(acts);
    return box;
  }

  /** Report a take, a member, or the production's own script (rule 8, §13 item 15, guideline 1.2): a reason and an optional note. */
  function reportForm(pid, target, onDone, reasons = REASONS) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const reason = h.el('select', { class: 'field-input', 'aria-label': 'Reason' },
      reasons.map(([v, label]) => h.el('option', { value: v }, label)));
    const note = h.el('input', { class: 'field-input', type: 'text', maxlength: '500', placeholder: 'Note', 'aria-label': 'Note, optional' });
    const send = h.el('button', { type: 'submit', class: 'btn' }, 'Report');
    const form = h.el('form', { class: 'report-form', onsubmit: async (e) => {
      e.preventDefault();
      send.disabled = true;
      try {
        const n = note.value.trim();
        await API.plays.report({ production_id: pid, ...target, reason: reason.value, ...(n ? { note: n } : {}) });
        h.announce('Reported');
        onDone(true);
      } catch (err) {
        console.error(err);
        line.textContent = S.line(err);
        send.disabled = false;
      }
    } }, reason, note, send, h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => onDone(false) }, 'Cancel'), line);
    setTimeout(() => reason.focus(), 0);
    return form;
  }

  /**
   * A shared sheet with no network (December 2026 audit W27): what this browser holds. The parts as
   * they were last seen, Record live on the ones this person holds, and Listen through; the sheet
   * is read again when the network returns.
   */
  function offlineSheet(body, my, p, script, rerender) {
    const first = C.castParts(script).find(part => C.stateOf(p, part.id).status === 'recording');
    const rows = C.castParts(script).filter(part => p.parts[part.id]).map(part => {
      const href = `?production=${encodeURIComponent(p.id)}&part=${encodeURIComponent(part.id)}`;
      return h.el('li', { class: 'cast-row', dataset: { status: C.stateOf(p, part.id).status } },
        h.el('a', { class: 'cast-main', href },
          h.el('span', { class: 'body-strong' }, part.title),
          h.el('span', { class: 'caption' }, partStatus(p, script, part))),
        C.stateOf(p, part.id).status === 'recording' ? h.el('div', { class: 'cast-actions' }, h.el('a', { class: first && first.id === part.id ? 'btn btn-primary' : 'btn', href }, 'Record')) : null);
    });
    body.replaceChildren(
      h.el('p', { class: 'caption refusal sheet-offline', role: 'status' }, 'You are offline.'),
      h.el('ul', { class: 'cast-list', 'aria-label': 'Cast' }, rows),
      listenThrough(p, script, rerender, { lead: !first }));
    window.addEventListener('online', () => { if (my === token) rerender(); }, { once: true });
  }

  async function renderShared(body, my, p, script, link, given = null) {
    const id = p.id;
    sharedShown = id;
    // A record just read (a take's arrival) is drawn as it is: one read a take, not two (walk WT-02, the per-person limit).
    const rerender = (rec) => renderProduction(body, token, id, rec && rec.id === link.pid && rec.chosen ? rec : null);
    if (!canShare()) {
      const can = API.plays.available();
      body.replaceChildren(h.el('p', { class: 'caption' }, can ? 'Sign in to see this ear drama.' : 'Not available yet.'),
        h.el('div', { class: 'actions' }, can ? h.el('button', { type: 'button', class: 'btn', onclick: signIn }, 'Sign in') : null,
          deleteButton(p)));
      return;
    }
    let rec;
    try { rec = given || await API.plays.get(link.pid); } catch (err) {
      if (my !== token) return;
      if (err.code === 'not_found') {
        body.replaceChildren(h.el('p', { class: 'caption refusal' }, S.line(err)), h.el('div', { class: 'actions' }, deleteButton(p)));
      } else if (h.problem(err) === 'offline') offlineSheet(body, my, p, script, rerender);
      else failBox(body, err, () => rerender());
      return;
    }
    if (my !== token) return;
    const me = API.account.state().user_id;
    const local = await S.follow(store, id, rec, me);
    if (my !== token) return;
    const pid = link.pid;
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const act = async (btn, fn) => {
      btn.disabled = true;
      line.textContent = '';
      try { await fn(); rerender(); } catch (err) { console.error(err); line.textContent = S.line(err); btn.disabled = false; }
    };
    const button = (label, fn, cls = 'btn') => {
      const b = h.el('button', { type: 'button', class: cls, onclick: () => act(b, fn) }, label);
      return b;
    };
    const own = S.ownState(rec, me);
    const held = !!own && own.held;
    // Record opens at the part's first line no one has a take for, here or on the Worker (walk WT-04: one who takes a
    // part over goes on from where it stands, not from its first line).
    const partHref = (part) => {
      const at = C.linesFor(script, part).find(l => !rec.chosen[l.id] && C.missingLines(local, script, part).includes(l.id));
      return `?production=${encodeURIComponent(id)}&part=${encodeURIComponent(part)}${at ? `&line=${encodeURIComponent(at.id)}` : ''}`;
    };
    const move = (fn) => async () => {
      line.textContent = '';
      try { await fn(); return true; } catch (err) { console.error(err); line.textContent = S.line(err); return false; }
    };
    const open = S.uploadsOpen(rec);
    const waiting = S.pending(local, script, rec, me).filter(t => !t.bleed).length;

    // The Worker's cast lists Sound only where the script prints a sound line; the board's Sound part stays local (B32).
    const shown = C.castParts(script).filter(part => part.id !== C.SOUND || rec.parts[C.SOUND]);
    const mineLeft = shown.find(part => S.isMine(rec, part.id, me) && part.lineCount - C.missingLines(local, script, part.id).length < part.lineCount) || null;
    const suggested = !held && rec.next && shown.some(part => part.id === rec.next && S.canClaim(rec, part.id)) && !S.ownParts(rec, me).length ? rec.next : null;
    const sharedLead = leadOf({ recorded: C.speechLineIDs(script).every(l => S.mergedChosen(local, script, rec, me)[l]), record: !!mineLeft, take: !!suggested });
    const doubled = C.doubledFacts(script, shown.filter(part => S.isMine(rec, part.id, me)).map(part => ({ part: part.id, holder: me })));
    const cards = shown.map(part => {
      const s = rec.parts[part.id] || { status: 'open' };
      const mine = S.isMine(rec, part.id, me);
      const sent = C.linesFor(script, part.id).filter(l => rec.chosen[l.id]).length;
      const here = part.lineCount - C.missingLines(local, script, part.id).length;
      // Until my last take arrives the Worker still says recording; my card reads from this device's takes (§2.13 rule 6).
      const whole = mine && here === part.lineCount;
      return sheetCard(script, part, {
        status: whole ? 'done' : s.status, who: s.status === 'open' ? null : s.performer || null, kept: mine ? Math.max(here, sent) : sent,
        mine, director: rec.director === me, free: !held && S.canClaim(rec, part.id), both: (doubled.find(d => d.part === part.id) || {}).line,
        lead: (sharedLead === 'record' && mineLeft && part.id === mineLeft.id) || (sharedLead === 'take' && part.id === suggested),
        href: partHref(part.id), redraw: rerender,
        fact: !mine ? null : !open ? S.line({ code: 'uploads_off' })
          : waiting ? (waiting === 1 ? '1 take on this device' : `${num.format(waiting)} takes on this device`) : null,
        take: move(() => API.plays.claim(pid, part.id)),
        putDown: move(() => API.plays.partAction(pid, part.id, 'release')),
        // The owner removed the script: no part is taken or left silent again (§13 item 11).
        silent: held ? null : move(() => API.plays.partAction(pid, part.id, 'silent')),
      });
    });
    const total = C.speechLineIDs(script).length;
    const voiced = C.speechLineIDs(script).filter(l => S.mergedChosen(local, script, rec, me)[l]).length;

    body.replaceChildren(...[
      playBoard(script, p.title, 'Ear drama', [`${num.format(voiced)} of ${lines(total)} recorded`]),
      h.el('ul', { class: 'pl-grid', 'aria-label': 'Parts' }, cards),
      line, held ? null : relayList(rec, local, script, id, me), ownBox(rec, script, me, p, rerender),
      sharedListen(rec, local, script, pid, me, rerender, sharedLead === 'listen' || sharedLead === 'play'),
      changeBox(rec, script, pid, me, id),
      peopleBox(rec, me, p, pid, rerender),
      h.el('div', { class: 'actions' }, deleteButton(p), rec.director === me && !rec.archive ? deleteForEveryone(rec, p) : null)].filter(Boolean));
    boardHeading(true);
  }

  /** The director deletes the production from the Worker (Decision 084); a submitted one stays, so it is not offered. */
  function deleteForEveryone(rec, p) {
    const btn = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: async () => {
      if (!confirm(`Delete ${rec.title} for everyone in it? Its takes leave the server.`)) return;
      btn.disabled = true;
      try {
        await API.plays.deleteProduction(rec.id);
        if (mix && mix.id === p.id) { URL.revokeObjectURL(mix.url); mix = null; }
        await store.delete(p.id);
        h.navigate('?view=library&side=make', true);
      } catch (err) { console.error(err); btn.disabled = false; h.announce(S.line(err)); }
    } }, 'Delete for everyone');
    return btn;
  }

  /**
   * Relay across time (PLAYS-DESIGN §12.11): each take of this person's parts with its state on this
   * device ("On this device · sends when Dee is in Ear Drama", "Sending", "Sent"), kept current while
   * the sender works. The sender (RelayWatch) passes the takes through whenever the director's app is open.
   */
  function relayList(rec, local, script, id, me) {
    const mine = S.ownParts(rec, me).filter((part) => C.isSpeaking(part));
    if (!mine.length) return null;
    RelayWatch.flag();
    const relay = RelayWatch.shared({ api: API, store, me: () => me });
    const director = (rec.members || []).find((m) => m.user_id === rec.director);
    const ul = h.el('ul', { class: 'cast-list parts-list', 'aria-label': 'Your takes' });
    const on = new Set(rec.takes.map((t) => t.id));
    const paint = () => {
      const cur = store.production(id);
      const rows = [];
      for (const part of mine) {
        for (const l of C.linesFor(script, part)) {
          const t = cur && C.chosenTake(cur, l.id);
          if (!t) continue;
          const st = t.bleed ? { state: 'refused', code: 'bleed_flagged' } : relay.takeState(id, t.id, [...on]);
          const words = st.state === 'refused' ? S.line({ code: st.code }) : RelayCore.wording(st.state, (director && director.display_name) || st.name, 'the director');
          rows.push(h.el('li', { class: 'cast-row parts-line' }, h.el('span', { class: 'body' }, PartsUI.excerpt(l)),
            h.el('span', { class: 'caption', role: 'status' }, words)));
        }
      }
      ul.replaceChildren(...rows);
    };
    paint();
    const off = relay.subscribe((lid) => { if (!ul.isConnected) { off(); return; } if (lid === id) paint(); });
    relay.kick(id);
    return ul;
  }

  /** Reads the published pack's row for a cue (its source and license go with it); throws when the pack cannot be reached. */
  function packCue() {
    const sounds = SoundStore.create({ backend: store.backend });
    return async (id) => {
      await sounds.loadPack();
      if (sounds.pack.status === 'error') throw Object.assign(new Error('sounds'), { code: 'sounds_unreachable' });
      return sounds.cue(id);
    };
  }

  const sending = new Set();
  /** One sender a production at a time; a refusal is said once by the job's own line on the next visit. */
  function sendArchive(local, script, pid) {
    if (sending.has(pid)) return;
    sending.add(pid);
    S.sendFiles({ api: API.plays, store, localId: local.id, script, pid })
      .then((code) => { if (code) h.announce(S.line({ code })); })
      .catch((err) => console.error(err))
      .finally(() => sending.delete(pid));
  }

  /** The archive.org job in essential words (rule 9): quiet while waiting, the item's link, or the Worker's reason with Publish again. */
  function archiveLine(arch, rec, me, pid, rerender) {
    if (arch.kind === 'published') {
      return h.el('p', { class: 'caption', role: 'status' },
        arch.url ? h.el('a', { href: arch.url, target: '_blank', rel: 'noopener' }, arch.text) : arch.text);
    }
    if (arch.kind === 'waiting') return h.el('p', { class: 'caption', role: 'status' }, arch.text);
    const box = h.el('div', { class: 'archive-failed' }, h.el('p', { class: 'caption refusal', role: 'alert' }, arch.text));
    if (S.canPublishAgain(rec, me)) {
      const again = h.el('button', { type: 'button', class: 'btn', onclick: async () => {
        again.disabled = true;
        try { await API.plays.publish(pid); rerender(); } catch (err) {
          console.error(err);
          box.append(h.el('p', { class: 'caption refusal', role: 'alert' }, S.line(err)));
          again.disabled = false;
        }
      } }, 'Publish again');
      box.append(h.el('div', { class: 'actions' }, again));
    }
    return box;
  }

  /** Removed in this visit; the record carries no per-line archive state. */
  const removedHere = new Set();
  /** Replace or remove a line on the archive.org item (P12, rule 13). */
  function changeBox(rec, script, pid, me, id) {
    const items = S.changeableLines(rec, script, me);
    if (!items.length) return null;
    const ul = h.el('ul', { class: 'cast-list change-list' });
    for (const it of items) {
      const key = `${pid} ${it.line.id}`;
      const row = h.el('li', { class: 'change-row' }, lineView(it.line));
      if (removedHere.has(key)) {
        row.append(h.el('p', { class: 'caption', role: 'status' }, 'Removed'));
        ul.append(row);
        continue;
      }
      const acts = h.el('div', { class: 'take-row' });
      const fail = h.el('p', { class: 'caption refusal', role: 'alert' });
      let reason = null;
      if (it.replace) {
        acts.append(h.el('a', { class: 'btn', href: `?production=${encodeURIComponent(id)}&part=${encodeURIComponent(C.linePart(it.line))}&line=${encodeURIComponent(it.line.id)}` }, 'Replace'));
      }
      if (it.reason) {
        reason = h.el('select', { class: 'field-input', 'aria-label': 'Reason for removing' },
          REASONS.map(([v, label]) => h.el('option', { value: v }, label)));
        acts.append(reason);
      }
      const rm = h.el('button', { type: 'button', class: 'btn btn-destructive', onclick: async () => {
        if (!confirm('Remove this line from archive.org?')) return;
        rm.disabled = true;
        fail.textContent = '';
        try {
          await API.plays.removeLine(pid, it.line.id, reason ? reason.value : 'withdrawn');
          removedHere.add(key);
          h.announce('Line removed');
          row.replaceChildren(lineView(it.line), h.el('p', { class: 'caption', role: 'status' }, 'Removed'));
        } catch (err) { console.error(err); fail.textContent = S.line(err); rm.disabled = false; }
      } }, 'Remove');
      acts.append(rm);
      row.append(acts, fail);
      ul.append(row);
    }
    return h.el('details', { class: 'block change-lines' }, h.el('summary', { class: 'section-header' }, rec.director === me ? 'Lines' : 'Your lines'), ul);
  }

  /**
   * Listen through any time (rule 7, C5): the other members' chosen takes come
   * into this browser first, then phase 1's listen-through plays the takes and
   * reads the open lines live. Publish asks the consent first (consentSheet).
   */
  const dismissedConsent = new Set();
  /**
   * The director's pickup (Decision 082): takes pass through to this device while the cast sheet is
   * open and shown, until 30 minutes pass with none; then Keep receiving takes (RelayCore.receive).
   */
  let pickupRun = 0;
  let pickupHeld = null;
  function holdPickup(rec, local, script, pid, me, rerender, box) {
    const mine = ++pickupRun;
    if (pickupHeld) pickupHeld.stop();
    const keep = h.el('button', { type: 'button', class: 'btn', hidden: true, onclick: () => { keep.remove(); holdPickup(rec, local, script, pid, me, rerender, box); } }, 'Keep receiving takes');
    box.append(keep);
    pickupHeld = RelayCore.receive({
      inbox: async () => {
        if (mine !== pickupRun || !sharedShown) throw { left: true };
        return API.plays.inbox(pid);
      },
      onTake: async (got) => {
        // A take a stopped pickup's poll was still carrying is kept too: every redraw starts a new pickup, and the sender
        // has marked the take Sent (walk WT-02; RelayCore.receive hands it over for exactly this).
        const fresh = await S.receivedTake({ store, localId: local.id, read: () => API.plays.get(pid), known: rec, take: got.take, bytes: got.bytes, script, me });
        if (mine === pickupRun || sharedShown === local.id) rerender(fresh);
        return true;
      },
      stopOn: (err) => !!(err && (err.left || err.status === 409 || err.status === 503 || err.status === 403 || err.kind === 'unauthorized')),
      onIdle: () => { if (mine === pickupRun) keep.hidden = false; },
    });
  }
  function sharedListen(rec, local, script, pid, me, rerender, lead = true) {
    const box = listenThrough(store.production(local.id), script, rerender, { lead, classOnly: !!rec.class_id });
    const own = S.ownState(rec, me);
    // Every line is taken but this device lacks some of the takes: the file is made where they are (Decision 100).
    if (rec.director !== me && C.speechLineIDs(script).every((l) => S.mergedChosen(store.production(local.id), script, rec, me)[l])
        && !C.isComplete(store.production(local.id), script)) {
      const d = (rec.members || []).find((m) => m.user_id === rec.director);
      box.append(h.el('p', { class: 'caption', role: 'status' }, `The recording is on ${(d && d.display_name) || 'the director'}\u2019s device.`));
    }
    if (rec.director === me && !(own && own.held)) holdPickup(rec, local, script, pid, me, rerender, box);
    if (rec.hidden_takes) {
      box.append(h.el('p', { class: 'caption' }, rec.hidden_takes === 1 ? '1 take is hidden from you.'
        : `${num.format(rec.hidden_takes)} takes are hidden from you.`));
    }
    const arch = S.archiveStatus(rec);
    // The director's device holds the takes: it sends the item's files while the job waits for them.
    if (arch && arch.kind === 'waiting' && rec.director === me && local) sendArchive(local, script, pid);
    // An own script's reason stands with its other facts (ownBox); any other that can't be published says so here.
    if (!arch && !own && S.neverPublishes(rec) && rec.director === me) box.append(h.el('p', { class: 'caption' }, S.neverPublishes(rec)));
    if (arch) {
      box.append(archiveLine(arch, rec, me, pid, rerender));
    } else if (S.canPublish(rec, script, me) || S.needsMyConsent(rec, script, me)) {
      const slot = h.el('div');
      box.append(slot);
      API.plays.consent().then((c) => {
        if (c.publishes !== true) {
          if (rec.director === me) slot.append(h.el('p', { class: 'caption', role: 'status' }, S.PUBLISH_WAITS));
          return;
        }
        const line = h.el('p', { class: 'caption refusal', role: 'alert' });
        if (rec.director !== me) {
          if (dismissedConsent.has(pid)) return;
          const agree = h.el('button', { type: 'button', class: 'btn btn-primary', onclick: async () => {
            if (!(await AgeGate.ask(h))) return;
            agree.disabled = true;
            line.textContent = '';
            try { await S.agreeToPublish({ api: API.plays, store, local, pid, consent: c }); rerender(); }
            catch (err) { console.error(err); line.textContent = S.line(err); agree.disabled = false; }
          } }, 'I agree to publish my recording under CC0.');
          const later = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { dismissedConsent.add(pid); slot.remove(); } }, 'Not now');
          slot.append(consentView(c.text), h.el('div', { class: 'actions' }, agree), h.el('div', { class: 'actions' }, later), line);
          return;
        }
        const waiting = S.waitingOn(rec);
        const pub = h.el('button', { type: 'button', class: 'btn', disabled: waiting.length > 0, onclick: async () => (await AgeGate.ask(h)) && consentSheet(c, async () => {
          pub.disabled = true;
          line.textContent = '';
          try { await S.publishPlay({ api: API.plays, store, local, pid, consent: c, script, rec, packCue: packCue() }); rerender(); }
          catch (err) { console.error(err); line.textContent = S.line(err); pub.disabled = false; }
        }, local) }, 'Publish');
        const agreed = h.el('ul', { class: 'cast-list agreed-list', 'aria-label': 'Agreed to publish' },
          S.performers(rec).map(m => h.el('li', { class: 'cast-row' },
            h.el('span', { class: 'body-strong' }, m.display_name || 'No name'),
            h.el('span', { class: m.consented ? 'take-chosen' : 'caption', role: 'img', 'aria-label': m.consented ? 'Agreed' : 'Not yet' },
              m.consented ? svg('check') : '\u25CB'))));
        slot.append(agreed, h.el('div', { class: 'actions' }, pub), line);
      }).catch((err) => console.error(err));
    }
    return box;
  }

  /** The served consent words as a lead and a list, none changed. */
  function consentView(text) {
    const wrap = h.el('div', { class: 'consent-text' });
    let ul = null;
    for (const b of S.consentBlocks(text)) {
      if (b.kind === 'item') {
        if (!ul) { ul = h.el('ul', { class: 'consent-list' }); wrap.append(ul); }
        ul.append(h.el('li', {}, b.text));
      } else {
        ul = null;
        wrap.append(h.el('p', { class: b.kind === 'lead' ? 'body-strong' : '' }, b.text));
      }
    }
    return wrap;
  }

  /** The CC0 consent (rule 6): the Worker's words exactly as served, then I agree or Not now. */
  function consentSheet(c, onAgree, local = null) {
    const d = h.el('dialog', { class: 'account-sheet consent-sheet', 'aria-labelledby': 'consent-h' });
    d.addEventListener('close', () => d.remove());
    // Own sounds never leave the device (B32 §3.4 item 3): said before the consent, as a warning.
    const own = local && typeof SoundCore !== 'undefined' && SoundCore.sources(local).own.length;
    d.append(
      h.el('h2', { id: 'consent-h', class: 'section-header' }, 'Publish'),
      ...(own ? [h.el('p', { class: 'pl-warn', role: 'note' }, svg('warn', 'i-inline'), 'Your own sounds stay on this device. The published play leaves them out.')] : []),
      consentView(c.text),
      h.el('div', { class: 'actions' },
        h.el('button', { type: 'button', class: 'btn btn-primary', onclick: () => { d.close(); onAgree(); } }, 'I agree to publish my recording under CC0.')),
      h.el('div', { class: 'actions' },
        h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => d.close() }, 'Not now')));
    document.body.append(d);
    d.showModal();
  }

  /** The people in a production, by display name only: Invite for the director; Report and Block for everyone else (rules 2, 8). */
  function peopleBox(rec, me, p, pid, rerender) {
    const ul = h.el('ul', { class: 'cast-list', 'aria-labelledby': 'people-h' });
    for (const m of rec.members) {
      const row = h.el('li', { class: 'cast-row' });
      const who = m.display_name || 'No name';
      const own = S.ownState(rec, me);
      const tag = [m.user_id === me ? 'You' : m.director ? 'Director' : '', own && own.by === m.user_id ? 'added this script' : ''].filter(Boolean).join(' · ')
        .replace(/^added/, 'Added');
      row.append(h.el('div', { class: 'cast-main' }, h.el('span', { class: 'body-strong' }, who),
        tag ? h.el('span', { class: 'caption' }, tag) : null));
      if (m.user_id !== me) {
        const acts = h.el('div', { class: 'cast-actions' });
        const report = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => {
          acts.replaceWith(reportForm(pid, { user_id: m.user_id }, () => rerender()));
        } }, 'Report');
        const block = h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: async () => {
          if (!confirm(`Block ${who}? You will no longer hear their takes.`)) return;
          block.disabled = true;
          try { await API.plays.block(m.user_id); h.announce(`${who} blocked`); rerender(); } catch (err) { console.error(err); block.disabled = false; }
        } }, 'Block');
        acts.append(report, block);
        row.append(acts);
      }
      ul.append(row);
    }
    const box = h.el('section', { class: 'block', 'aria-labelledby': 'people-h' },
      h.el('h2', { class: 'section-header', id: 'people-h' }, 'People'), ul);
    const script = S.ownState(rec, me);
    if (rec.director === me && (!script || script.state === 'kept')) {
      const slot = h.el('div', { class: 'invite-slot' });
      const line = h.el('p', { class: 'caption refusal', role: 'alert' });
      const inv = h.el('button', { type: 'button', class: 'btn', onclick: async () => {
        if (!(await AgeGate.ask(h))) return;
        inv.disabled = true;
        line.textContent = '';
        try {
          inviteLink(slot, await API.plays.invite(pid), p.title);
          inv.disabled = false;
        } catch (err) { console.error(err); line.textContent = S.line(err); inv.disabled = false; }
      } }, 'Invite');
      if (madeInvites.has(p.id)) { inviteLink(slot, madeInvites.get(p.id), p.title); madeInvites.delete(p.id); }
      box.append(h.el('div', { class: 'actions' }, inv), slot, line);
    }
    return box;
  }

  /* ---- Classes (rule 10, Decision 059): a teacher makes one and shares its code; a student joins with it at the Join field ---- */

  async function classesBox() {
    let list = { teaching: [] };
    let failed = null;
    try { list = await API.plays.classes(); } catch (err) { console.error(err); failed = S.line(err); }
    if (!list.teaching.length && !failed) return null;
    const rows = list.teaching.map(c => h.el('li', { class: 'cast-row' },
      h.el('div', { class: 'cast-main' }, h.el('a', { class: 'body-strong', href: `?class=${encodeURIComponent(c.id)}` }, c.name),
        c.under13 && !c.school_consent ? h.el('span', { class: 'caption' }, 'Waits for the school’s consent') : null,
        c.deletes_on ? h.el('span', { class: 'caption refusal' }, `Deleted ${ClassUI.dateText(c.deletes_on)} unless opened`) : null),
      h.el('span', { class: 'class-code tabular body-strong', 'aria-label': `Code ${c.code.split('').join(' ')}` },
        `${c.code.slice(0, 4)} ${c.code.slice(4)}`)));
    return h.el('section', { class: 'block', 'aria-labelledby': 'classes-h' },
      h.el('h2', { class: 'section-header', id: 'classes-h' }, 'Classes'),
      rows.length ? h.el('ul', { class: 'cast-list', 'aria-label': 'Classes' }, rows) : null,
      failed ? h.el('p', { class: 'caption refusal', role: 'alert' }, failed) : null);
  }

  /**
   * Listen through any time (C5, owner 2026-10-23). Until every speaking line is
   * human, the takes play and the open lines are read live by the device voice,
   * labeled (ListenThrough); then the rendered mix plays, hearing it to the end
   * without seeking ahead finishes the play, and Export is offered.
   */
  function listenThrough(p, script, rerender, { lead = true, classOnly = false } = {}) {
    const box = h.el('section', { class: 'block listen', 'aria-label': 'Listen through' });
    const along = h.el('a', { class: 'btn btn-ghost read-along', href: `?read=${encodeURIComponent(p.scriptID || script.id)}&production=${encodeURIComponent(p.id)}&along=1` }, 'Read along');
    if (!C.isComplete(p, script)) {
      liveListen(box, p, script, lead);
      box.append(along);
      return box;
    }
    box.classList.add('pl-recorded');
    box.setAttribute('aria-label', 'Recorded');
    // The names go into the file, so a changed one remakes it.
    const from = `${C.fingerprint(p)}|${C.creditsOf(p, script, { classOnly }).comment}`;
    const status = h.el('p', { class: 'caption', role: 'status' });
    const bar = h.el('progress', { class: 'pl-mixing', max: '1', value: '0', 'aria-label': 'Mixing', hidden: true });
    const slot = h.el('div', { class: 'listen-slot' });
    const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function'
      && (() => { try { return navigator.canShare({ files: [new File([''], 'a.wav', { type: 'audio/wav' })] }); } catch { return false; } })();
    const play = h.el('button', { type: 'button', class: lead ? 'btn btn-primary' : 'btn' }, svg('play', 'i-inline'), 'Play');
    const share = canShare ? h.el('button', { type: 'button', class: 'btn' }, 'Share') : null;
    const copy = h.el('button', { type: 'button', class: 'btn' }, 'Save a copy');
    const wavCopy = h.el('button', { type: 'button', class: 'btn btn-ghost pl-wav' }, 'WAV');
    PlaysEncode.rung().then((kind) => { if (kind === 'wav') wavCopy.remove(); }).catch(() => {});
    const buttons = [play, share, copy, wavCopy].filter(Boolean);
    const wait = (on, words) => {
      buttons.forEach((b) => { b.disabled = on; });
      bar.hidden = !on;
      if (on) bar.value = 0;
      status.textContent = on ? 'Mixing' : words || '';
    };

    /** The file, made once for these takes: Mixing with its bar, then the same file for Play, Share and Save a copy. */
    async function fileOf(without) {
      if (mixed && mixed.id === p.id && mixed.from === from && !without) return mixed.file;
      const opts = await soundOpts(without);
      const file = await store.mixFile(p.id, LiveAudio.offlineContext, { ...opts, classOnly, onProgress: (d, t) => { bar.value = d / t; } });
      if (!without) mixed = { id: p.id, from, file };
      return file;
    }
    function attach(file, autoplay) {
      if (mix) URL.revokeObjectURL(mix.url);
      mix = { id: p.id, from, url: URL.createObjectURL(file.blob) };
      const audio = h.el('audio', { class: 'mix-audio', controls: true, preload: 'auto', src: mix.url, 'aria-label': `${p.title}, the recording` });
      audio.muted = muted;
      audio.addEventListener('play', () => { if (typeof Player !== 'undefined') Player.pause(); });
      slot.replaceChildren(audio);
      if (autoplay) audio.play().catch(() => {});
    }

    /** A sound this device lacks refuses the mix, naming it, with Save without them (B32 §7). */
    function missingBox(err, retry) {
      status.replaceChildren(h.el('span', { class: 'pl-warn', role: 'alert' }, svg('warn', 'i-inline'), SoundStudio.missingLine(err.detail || [])),
        h.el('span', { class: 'actions' },
          h.el('button', { type: 'button', class: 'btn', onclick: () => { status.textContent = ''; retry(true); } }, 'Save without them'),
          h.el('button', { type: 'button', class: 'btn btn-way', onclick: () => { status.textContent = ''; } }, 'Cancel')));
    }
    const soundOpts = (without) => (typeof SoundStudio !== 'undefined' ? SoundStudio.mixOptions(store, store.production(p.id), { without }) : Promise.resolve({}));
    const isMissing = (err) => err instanceof C.MixFailure && err.kind === 'missingSounds';

    /** One press: mix (or take the mix made), then `then(file)`; a failure leaves every take as it was and offers Try again. */
    function act(then) {
      const go = async (without = false) => {
        wait(true);
        try {
          const file = await fileOf(without);
          wait(false);
          await then(file);
        } catch (err) {
          console.error(err);
          wait(false);
          if (err && err.name === 'AbortError') return;
          if (isMissing(err)) { missingBox(err, go); return; }
          status.replaceChildren('The mix did not render. ', h.el('button', { type: 'button', class: 'btn btn-way', onclick: () => go() }, 'Try again'));
        }
      };
      return () => go();
    }
    play.addEventListener('click', act((file) => attach(file, true)));
    if (share) {
      share.addEventListener('click', act(async (file) => {
        await navigator.share({ files: [new File([file.blob], file.name, { type: file.mime })], title: p.title });
      }));
    }
    copy.addEventListener('click', act((file) => {
      store.saveFile(file);
      status.textContent = 'Saved to your downloads.';
    }));
    wavCopy.addEventListener('click', act((file) => {
      store.saveFile(file.wav || file);
      status.textContent = 'Saved to your downloads.';
    }));

    box.append(h.el('div', { class: 'actions' }, ...buttons), bar, status, slot);
    if (mix && mix.id === p.id && mix.from === from && mixed && mixed.id === p.id && mixed.from === from) attach(mixed.file, false);
    box.append(along);
    return box;
  }

  /** The live listen-through of a play not yet fully voiced. Writes nothing (§5). */
  function liveListen(box, p, script, lead = true) {
    if (listen) listen.end();
    const slot = h.el('div', { class: 'listen-now', 'aria-live': 'polite' });
    const control = h.el('button', { type: 'button', class: lead ? 'btn btn-primary' : 'btn' });
    const l = ListenThrough.create({
      production: p, script, store,
      audio: LiveAudio.create({ muted }), voice: StandInVoice.create({ muted, cast: CastUI.castFor({ script, production: p.id }) }),
      cues: C.hasSound(p) && typeof SoundStudio !== 'undefined' ? SoundStudio.liveCues(store, p, script) : null,
      onChange: () => paint(),
    });
    listen = l;
    control.addEventListener('click', () => {
      if (l.playing) { l.stop(); return; }
      if (typeof Player !== 'undefined') Player.pause();
      l.play();
    });
    function paint() {
      if (listen !== l) return;
      control.replaceChildren(svg(l.playing ? 'stop' : 'play', 'i-inline'), l.playing ? 'Stop' : 'Listen through');
      const entry = l.playing ? l.current() : null;
      const line = entry && script.lines.find(x => x.id === entry.lineID);
      slot.replaceChildren();
      if (!line) return;
      if (entry.source === 'voice') slot.append(h.el('p', { class: 'caption device-voice' }, svg('wave', 'i-inline'), 'Device voice'));
      // On a TV the line heard comes with one before and one after, the speaker in the part's hue (PLAYS-DESIGN §2.11 rule 10).
      if (document.documentElement.classList.contains('tv')) {
        for (const x of ReaderCore.alongPanel(script, line.id)) {
          if (!x) continue;
          const v = lineView(x, x === line ? 'panel-now' : 'panel-near');
          v.dataset.hue = C.partHue(script, C.linePart(x)) || 'none';
          slot.append(v);
        }
        return;
      }
      slot.append(lineView(line));
    }
    // Every listen plays at the device's remembered speed (rule 7): a voice takes it from its next line.
    l.rate = ReaderCore.savedSpeed();
    paint();
    if (!l.plan.length) control.disabled = true;
    box.append(control, slot);
  }

  /* ---- A part: recording it, or reading along ---- */

  async function renderPart(body, my, id, part, lineId) {
    body.replaceChildren(h.stateBox('loading'));
    let got;
    try { got = await production(my, id); } catch (err) {
      if (my === token) failBox(body, err, () => renderPart(body, my, id, part));
      return;
    }
    if (!got) return;
    const { p, script } = got;
    if (!p || !script || !C.castParts(script).some(x => x.id === part)) { notOnDevice(body); return; }
    const title = C.partTitle(part);
    h.setTitle(title, p.title);
    $('plays-h').textContent = title;
    const back = h.el('a', { class: 'eyebrow-link section-header', href: `?production=${encodeURIComponent(id)}` }, p.title);
    const link = store.share(id);
    let replacing = false;
    let seen = !link;
    if (link && canShare()) {
      let remote = null;
      try { remote = await API.plays.get(link.pid); } catch (err) { console.error(err); }
      if (my !== token) return;
      if (remote) {
        const me = API.account.state().user_id;
        const local = await S.follow(store, id, remote, me);
        if (my !== token) return;
        replacing = !!lineId && S.ownParts(remote, me).includes(part) && S.published(remote)
          && C.linesFor(script, part).some(l => l.id === lineId);
        if (!S.isMine(remote, part, me) && !replacing) { sharedReadAlong(body, back, local, script, part, remote, link.pid, my); return; }
        seen = true;
      }
    }
    // A held part records, and a done one records again (§2.13); unseen, a shared record's done part may be another's.
    const status = C.stateOf(store.production(id), part).status;
    if (!replacing && !(status === 'recording' || (status === 'done' && seen))) {
      body.replaceChildren(back, h.el('ol', { class: 'read-along' },
        C.linesFor(script, part).map(l => h.el('li', {}, lineView(l)))));
      return;
    }
    // Recording happens in the reader's studio (PLAYS-DESIGN §2.9, WEB-DESIGN §4.16 item 14).
    const line = lineId && C.linesFor(script, part).some(l => l.id === lineId) ? `&line=${encodeURIComponent(lineId)}` : '';
    h.navigate(`?read=${encodeURIComponent(p.scriptID || script.id)}&production=${encodeURIComponent(id)}&part=${encodeURIComponent(part)}${line}`, true);
  }

  /** Another member's part: the lines with the takes the Worker shows this person, each playable and reportable (rule 8). */
  function sharedReadAlong(body, back, local, script, part, rec, pid, my) {
    const items = C.linesFor(script, part).map(l => {
      const li = h.el('li', {}, lineView(l));
      const takeId = rec.chosen[l.id];
      if (takeId) {
        const acts = h.el('div', { class: 'take-row' });
        acts.append(h.el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => {
          acts.replaceWith(reportForm(pid, { take_id: takeId }, () => renderPart(body, ++token, local.id, part)));
        } }, 'Report'));
        li.append(acts);
      }
      return li;
    });
    body.replaceChildren(back, h.el('ol', { class: 'read-along' }, items));
  }

  /* ---- The router's doors ---- */

  /* ---- Open reads (owner 2026-10-29): an invitation and the finished ear dramas, no account ---- */

  /** Plays chosen takes one after another; a take is fetched when its turn comes. */
  function takePlayer(fetchBytes, onChange) {
    let run = 0;
    let audio = null;
    let url = null;
    const clear = () => {
      if (audio) { audio.pause(); audio = null; }
      if (url) { URL.revokeObjectURL(url); url = null; }
    };
    const stop = () => { run += 1; clear(); onChange(null); };
    async function play(ids, label) {
      stop();
      const mine = run;
      if (typeof Player !== 'undefined') Player.pause();
      onChange(label);
      try {
        for (const id of ids) {
          const got = await fetchBytes(id);
          if (mine !== run) return;
          if (typeof got === 'string') audio = new Audio(got);
          else { url = URL.createObjectURL(new Blob([got], { type: 'audio/wav' })); audio = new Audio(url); }
          audio.muted = muted;
          audio.defaultPlaybackRate = ReaderCore.savedSpeed();
          audio.playbackRate = audio.defaultPlaybackRate;
          audio.preservesPitch = true;
          await new Promise((done) => { audio.onended = done; audio.onerror = done; audio.play().catch(done); });
          clear();
          if (mine !== run) return;
        }
      } catch (err) { console.error(err); }
      if (mine === run) onChange(null);
    }
    return { play, stop };
  }
  let openPlayer = null;
  function stopOpen() { if (openPlayer) openPlayer.stop(); openPlayer = null; }

  const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
  /** The Worker stores milliseconds; a seconds value is read as seconds. */
  const publishedOn = (t) => (t ? shortDate.format(new Date(t > 1e11 ? t : t * 1000)) : null);
  /** The names performers chose, once each, in credit order. A part with no name is no performer. */
  const creditNames = (d) => {
    const out = [];
    for (const c of d.credits || []) {
      const n = (c.name || '').trim();
      if (n && !out.includes(n)) out.push(n);
    }
    return out;
  };
  const namesLine = (names, max = 3) => (names.length > max
    ? `${names.slice(0, max).join(', ')} and ${names.length - max} more`
    : names.length === 2 ? names.join(' and ') : names.join(', '));

  /** An ear drama's label (WEB-DESIGN §6.4r): its cast's part hues around the rim, each sized by the part's lines, and the month it was published. */
  function dramaArt(d, script) {
    const parts = script ? C.castOf(script).map((lines, i) => ({ lines, hue: C.PART_HUES[i] || '' })) : [];
    const t = d && d.published_at;
    return { kind: 'drama', parts, finished: t ? new Date(t > 1e11 ? t : t * 1000).toISOString().slice(0, 10) : null };
  }

  /** A finished drama as a tile in the show tile's grammar: the title on the drama board, the voice strip as its mark. */
  function dramaTile(d, scripts) {
    const script = scripts.find(s => s.id === d.script_id);
    const names = creditNames(d);
    const mark = script ? fingerprint(script) : null;
    return h.showTile({ key: d.id, name: d.title, genre: BOARD, first: null, picture: null, ...dramaArt(d, script) },
      { href: `?drama=${encodeURIComponent(d.id)}`, mark, facts: [names.length ? namesLine(names) : null, publishedOn(d.published_at)] });
  }

  /** Finished ear dramas, newest first: `{ rows, next }`. A failed read of the plays leaves the tiles without their strip. */
  async function finishedPage(cursor) {
    const [got, scripts] = await Promise.all([API.plays.finished({ limit: 24, cursor }), API.playLibrary().catch(() => [])]);
    return { rows: got.productions || [], next: got.next_cursor || null, scripts };
  }

  /** Home's shelf: null when there is nothing to show (no empty shelf on Home). */
  async function newDramas(helpers) {
    h = helpers;
    if (!API.plays.available()) return null;
    let page;
    try { page = await finishedPage(); } catch (err) { console.error(err); return null; }
    if (!page.rows.length) return null;
    const ul = h.el('ul', { class: 'rail g-rail', 'aria-labelledby': 'dramas-h' });
    page.rows.slice(0, 12).forEach(d => ul.append(dramaTile(d, page.scripts)));
    // Fewer than six lead Home under the doors (WEB-DESIGN §4.2 item 7a, Decision 079).
    const lead = C.madeHereLeads(page.rows.length, !!page.next);
    return h.el('section', { class: 'shelf', dataset: lead ? { lead: '1' } : {} },
      h.el('div', { class: 'block-head' }, h.el('h2', { class: 'section-header', id: 'dramas-h' }, 'Made here'),
        h.el('a', { class: 'caption', href: '?view=search&scope=dramas' }, 'All')), ul);
  }

  /** Browse's third scope. */
  async function renderDramas(body, countLine, helpers, q = '') {
    h = helpers;
    const my = ++token;
    countLine.replaceChildren();
    const draw = async () => {
      body.replaceChildren(h.stateBox('loading'));
      if (!API.plays.available()) { body.replaceChildren(h.stateBox('empty', { text: 'Not available yet.' })); return; }
      let page;
      try { page = await finishedPage(); } catch (err) { if (my === token) failBox(body, err, draw); return; }
      if (my !== token) return;
      if (!page.rows.length) { body.replaceChildren(h.stateBox('empty', { text: 'No finished ear dramas yet.', action: { label: 'Record a play', href: '?view=record' } })); return; }
      // The field stays on this scope (§4.6): it narrows the loaded ear dramas by title and author.
      const words = q ? API.tokens(q) : [];
      const hit = (d, scripts) => {
        if (!words.length) return true;
        const have = API.tokens(`${d.title || ''} ${(scripts.find(s => s.id === d.script_id) || {}).author || ''}`);
        return words.every(w => have.some(t => t.startsWith(w)));
      };
      const ul = h.el('ul', { class: 'g-grid', 'aria-label': 'Newest first' });
      const add = (rows) => rows.filter(d => hit(d, page.scripts)).forEach(d => ul.append(dramaTile(d, page.scripts)));
      add(page.rows);
      const more = h.el('div', { class: 'actions' });
      let next = page.next;
      const moreSaid = h.el('p', { class: 'caption refusal', role: 'alert', hidden: true }, 'Could not load more.');
      const paintCount = (n) => countLine.replaceChildren(...[
        h.el('span', { class: 'g-count nw' }, next ? 'Newest first' : n === 1 ? '1 ear drama' : `${num.format(n)} ear dramas`),
        next ? null : h.el('span', { class: 'caption nw' }, 'Newest first')].filter(Boolean));
      const paint = (n) => {
        paintCount(words.length ? ul.children.length : n);
        none.hidden = !words.length || ul.children.length > 0;
        if (!none.hidden) countLine.replaceChildren();
      };
      const none = h.el('p', { class: 'state caption', hidden: true }, `No matches for \u201c${q.trim()}\u201d.`);
      let shown = page.rows.length;
      paint(shown);
      const button = h.el('button', { type: 'button', class: 'btn', onclick: async () => {
        button.disabled = true;
        moreSaid.hidden = true;
        try {
          const got = await finishedPage(next);
          if (my !== token) return;
          next = got.next;
          shown += got.rows.length;
          got.rows.filter(d => hit(d, got.scripts)).forEach(d => ul.append(dramaTile(d, got.scripts)));
          paint(shown);
          if (!next) more.replaceChildren(); else button.disabled = false;
        } catch (err) { console.error(err); button.disabled = false; moreSaid.hidden = false; }
      } }, 'Show more');
      if (next) more.append(button, moreSaid);
      body.replaceChildren(ul, none, more);
    };
    await draw();
  }

  /** The author's row, from the script's record. */
  function authorRow(script) {
    const { author, attributed } = C.authorCredit(script);
    if (!author) return null;
    return h.el('li', { class: 'cast-row' }, h.el('div', { class: 'cast-main' },
      h.el('span', { class: 'body-strong' }, attributed ? 'Attributed to' : 'Author'), h.el('span', { class: 'caption' }, author)));
  }

  /** The cast as a bill: each part, the name its performer chose, a play control for a part with takes. */
  function billRows(script, parts, play, head = null) {
    return h.el('ul', { class: 'cast-list', 'aria-label': 'Cast' }, head, parts.map(pt => {
      const who = pt.name || null;
      return h.el('li', { class: 'cast-row' },
        script ? face(script, pt.part, { who, size: 'sm' }) : null,
        h.el('div', { class: 'cast-main' }, h.el('span', { class: 'body-strong' }, C.partTitle(pt.part)),
          who ? h.el('span', { class: 'caption' }, who) : null),
        play ? play(pt) : null);
    }));
  }

  /** The playable copy of a finished drama's archive.org item, from its metadata (cached for the page's life).
      A published item holds one file per line (`0042-HAMLET.wav`) and each has derivatives, so a numbered file is
      never mistaken for the whole play: a whole-play MP3 wins (catalog order), else the numbered files in order
      (MP3, then FLAC, then WAV for each); null while nothing is playable yet. Never a private file or an old revision. */
  const audioFiles = new Map();
  async function archiveAudio(itemUrl) {
    const id = String(itemUrl || '').split('/').filter(Boolean).pop();
    if (!id) return null;
    if (audioFiles.has(id)) return audioFiles.get(id);
    const resp = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(20000) });
    if (!resp.ok) throw new Error(`metadata ${resp.status}`);
    const got = S.pickAudio((await resp.json()).files || [], id);
    audioFiles.set(id, got);
    return got;
  }

  /** A finished drama's read-along plan (PLAYS-DESIGN §2.11 rule 11) for `script`, or null when its audio has no
      line timeline: a whole recording, files still being made, or another revision of the script. */
  async function dramaAlong(d, script) {
    if (!script || d.script_id !== script.id) return null;
    return ReaderCore.dramaPlan(await archiveAudio(d.archive_url), script, d.script_revision);
  }
  async function dramaAlongFor(pid, script) { return dramaAlong(await API.plays.finishedOne(pid), script); }

  /**
   * Listen to a drama that keeps its sound (§11.5a): its line files and cues are mixed on this device as the
   * maker's was, then played. A cue that cannot be had is named in `notHeard` and the voices play on.
   */
  function soundListen(d, script, notHeard) {
    const button = h.el('button', { type: 'button', class: 'btn btn-primary' });
    let audio = null, url = null, run = 0;
    const paint = (on, words = null) => button.replaceChildren(svg(on ? 'stop' : 'play', 'i-inline'), words || (on ? 'Stop' : 'Play'));
    const stop = () => {
      run += 1;
      delete button.dataset.busy;
      if (audio) { audio.pause(); audio = null; }
      if (url) { URL.revokeObjectURL(url); url = null; }
      delete button.dataset.ready;
      paint(false);
    };
    paint(false);
    /** A browser may refuse sound once the mix has outlasted the press: the mix is kept and the next press plays it. */
    const start = async () => {
      try {
        paint(true);
        await audio.play();
        delete button.dataset.ready;
      } catch (err) {
        if (err.name !== 'NotAllowedError') throw err;
        button.dataset.ready = '1';
        paint(false);
      }
    };
    button.addEventListener('click', async () => {
      if (button.dataset.ready) {
        // `openPlayer` is still this one: anything else that played since would have stopped it.
        if (typeof Player !== 'undefined') Player.pause();
        await start();
        return;
      }
      if (audio || button.dataset.busy) { stop(); return; }
      stopOpen();
      openPlayer = { stop };
      if (typeof Player !== 'undefined') Player.pause();
      const mine = ++run;
      button.dataset.busy = '1';
      paint(true, 'Preparing');
      // Made inside the press, so the browser lets it sound once the mix is ready.
      const player = new Audio();
      player.muted = muted;
      try {
        const made = await dramaMix(d, script, (done, total) => { if (mine === run) paint(true, `Preparing ${Math.round((done / total) * 100)}%`); });
        if (mine !== run) return;
        notHeard.hidden = !made.missing.length;
        notHeard.textContent = `Not heard: ${made.missing.join(', ')}.`;
        url = URL.createObjectURL(made.blob);
        audio = player;
        audio.src = url;
        audio.defaultPlaybackRate = ReaderCore.savedSpeed();
        audio.preservesPitch = true;
        audio.onended = stop;
        await start();
      } catch (err) {
        console.error(err);
        if (mine === run) { stop(); notHeard.hidden = false; notHeard.textContent = navigator.onLine === false ? 'You are offline.' : 'This ear drama could not be played.'; }
      } finally {
        if (mine === run) delete button.dataset.busy;
      }
    });
    return button;
  }

  /** `{ blob, missing }`: the drama's mix, and the names of the sounds it lacks. */
  async function dramaMix(d, script, onProgress) {
    const item = String(d.archive_url).split('/').filter(Boolean).pop();
    const read = async (file) => {
      const resp = await fetch(`https://archive.org/download/${encodeURIComponent(item)}/${encodeURIComponent(file)}`, { signal: AbortSignal.timeout(60000) });
      if (!resp.ok) throw new Error(`take ${resp.status}`);
      return (await SoundStore.decodeFile(await resp.arrayBuffer())).samples;
    };
    const { script: cut, p } = C.dramaProduction(script, d);
    const sounds = SoundStore.create({ backend: PlayStore.memoryBackend() });
    const made = await sounds.prepare(p);
    const timeline = C.buildTimeline(cut, p, { resolveSound: made.resolveSound, withoutMissing: true });
    const blob = await C.renderMix(timeline, async (x) => {
      const take = x.takeID || (x.src && x.src.take);
      return take ? read(x.file) : made.loadSound(x);
    }, LiveAudio.offlineContext, { onProgress });
    const titles = new Map((d.cues || []).map((c) => [c.id, c.title]));
    const missing = [];
    for (const slot of p.sound.slots) {
      for (const x of slot.sounds) {
        if ((timeline.left || []).includes(x.id)) missing.push(x.src.cue ? titles.get(x.src.cue) || 'a sound' : 'a performed sound');
      }
    }
    return { blob, missing };
  }

  /** A finished ear drama's page: the board with its credits, Listen, and the bill. */
  async function renderDrama(body, helpers, pid) {
    h = helpers;
    watchAccount();
    lastDraw = null;
    stopOpen();
    const my = ++token;
    const heading = $('drama-h');
    heading.hidden = false;
    body.replaceChildren(h.stateBox('loading'));
    let d;
    let script = null;
    try {
      d = await API.plays.finishedOne(pid);
      script = await API.playScript(d.script_id).catch(() => null);
    } catch (err) {
      if (my !== token) return;
      if (err && err.status === 404) body.replaceChildren(h.stateBox('empty', { text: 'This ear drama is not listed.' }));
      else failBox(body, err, () => renderDrama(body, helpers, pid));
      return;
    }
    if (my !== token) return;
    h.setTitle(d.title);
    const names = creditNames(d);
    const facts = [publishedOn(d.published_at), names.length ? namesLine(names, 4) : null];
    const board = script ? playBoard(script, d.title, `Ear drama · ${kindOf(script)}`, facts, dramaArt(d, script), { hero: true })
      : h.headBoard({ series: { name: d.title, genre: BOARD, picture: null, ...dramaArt(d, script) }, kicker: 'Ear drama', name: d.title, facts, hero: true });
    const listen = h.el('span', { class: 'drama-listen' });
    const acts = h.el('div', { class: 'actions' }, listen,
      h.el('button', { type: 'button', class: 'btn btn-ghost', 'aria-label': `Share ${d.title}`,
                       onclick: () => h.share(d.title, `/drama/${encodeURIComponent(d.id)}`) }, h.icon('share'), 'Share'));
    const notHeard = h.el('p', { class: 'caption', role: 'status', hidden: true });
    const waiting = () => { if (my === token) listen.replaceChildren(h.el('span', { class: 'caption', dataset: { state: 'preparing' } }, 'The audio is still being prepared.')); };
    const withSound = !!(d.sound && script && d.script_revision === script.revision && (d.lines || []).length);
    if (withSound) listen.replaceChildren(soundListen(d, script, notHeard));
    archiveAudio(d.archive_url).then((file) => {
      if (my !== token) return;
      if (withSound) {
        dramaAlong(d, script).then((plan) => {
          if (!plan || my !== token) return;
          listen.append(h.el('a', { class: 'btn btn-ghost read-along', href: `?read=${encodeURIComponent(script.id)}&finished=${encodeURIComponent(d.id)}&along=1` }, 'Read along'));
        }).catch((err) => console.error(err));
        return;
      }
      if (!file) { waiting(); return; }
      const button = h.el('button', { type: 'button', class: 'btn btn-primary' });
      const paint = (on) => button.replaceChildren(svg(on ? 'stop' : 'play', 'i-inline'), on ? 'Stop' : 'Play');
      paint(false);
      if (file.whole) {
        button.addEventListener('click', () => {
          Player.load({ id: `drama|${d.id}`, title: d.title, series: 'ear-drama', seriesName: 'Ear drama', url: file.whole, length: null }, { arc: false });
        });
      } else {
        let player = null;
        button.addEventListener('click', () => {
          if (player) { player.stop(); player = null; paint(false); return; }
          player = takePlayer(async (u) => u, (label) => { if (!label && player) { player = null; } paint(!!label); });
          openPlayer = player;
          player.play(file.lines, 'drama');
        });
      }
      listen.replaceChildren(button);
      dramaAlong(d, script).then((plan) => {
        if (!plan || my !== token) return;
        listen.append(h.el('a', { class: 'btn btn-ghost read-along', href: `?read=${encodeURIComponent(script.id)}&finished=${encodeURIComponent(d.id)}&along=1` }, 'Read along'));
      }).catch((err) => console.error(err));
    }).catch((err) => { console.error(err); if (!withSound) waiting(); });
    body.replaceChildren(...[board, acts, notHeard,
      d.credits && d.credits.length ? h.el('section', { class: 'block', 'aria-labelledby': 'bill-h' },
        h.el('h2', { class: 'section-header', id: 'bill-h' }, 'Credits'), billRows(script, C.pageCredits(d.credits), null, script ? authorRow(script) : null)) : null,
      d.archive_url ? h.el('p', { class: 'caption' }, h.el('a', { href: d.archive_url, target: '_blank', rel: 'noopener' }, 'View on archive.org')) : null,
      script ? rightsLine(script) : null].filter(Boolean));
    heading.hidden = true;
    const hd = body.querySelector('h1');
    if (hd && document.activeElement === heading) hd.focus({ preventScroll: true });
  }

  /** An invitation: everything is shown signed out; only claiming a part asks for an account. */
  async function renderInvite(body, helpers, kept = {}) {
    h = helpers;
    watchAccount();
    sharedShown = null;
    lastDraw = () => renderInvite(body, helpers);
    stopOpen();
    const my = ++token;
    const heading = $('invite-h');
    heading.hidden = false;
    const say = (text) => body.replaceChildren(h.stateBox('empty', { text, action: { label: 'Enter a code', href: '?read-room=' } }));
    if (!API.plays.available()) { body.replaceChildren(h.stateBox('empty', { text: 'Not available yet.' })); return; }
    const tok = S.pendingInvite();
    if (!tok) { say('This invitation link is not complete.'); return; }
    body.replaceChildren(h.stateBox('loading'));
    let inv;
    let script = null;
    try {
      inv = await API.plays.openInvite(tok);
      await openStore().catch((e) => console.error(e));
      script = await S.scriptOf({ api: API, store, id: inv.scriptID, revision: inv.scriptRevision, who: { token: tok, pid: inv.id }, fit: S.fits.invite(inv) })
        .catch((e) => { if (S.isOwnId(inv.scriptID)) throw e; return null; });
    } catch (err) {
      if (my !== token) return;
      // What an own script's invitation is refused by is said; the sheet is never drawn over words that did not arrive.
      if (S.scriptLine(err)) body.replaceChildren(h.stateBox('error', { text: S.scriptLine(err), retry: err.code === 'script_removed' ? null : lastDraw }));
      else if (err && err.kind === 'gone') say('This invitation has ended.');
      else if (err && (err.status === 404 || err.kind === 'missing')) say('This invitation was not found.');
      else failBox(body, err, lastDraw);
      return;
    }
    if (my !== token) return;
    let member = false;
    if (API.account.signedIn()) {
      try { member = !!(await API.plays.viewInvite(tok)).member; } catch (err) { console.error(err); }
      if (my !== token) return;
    }
    h.setTitle(inv.title);
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const taken = inv.parts.filter(pt => pt.status !== 'open').length;
    const director = (inv.members || []).find(m => m.director);
    const facts = [director && director.name ? `Directed by ${director.name}` : null,
                   `${num.format(taken)} of ${num.format(inv.parts.length)} parts taken`];
    const board = script ? playBoard(script, inv.title, 'Ear drama · in progress', facts, dramaArt(inv, script))
      : h.headBoard({ series: { name: inv.title, genre: BOARD, picture: null, ...dramaArt(inv, script) }, kicker: 'Ear drama · in progress', name: inv.title, facts });

    // An invitation shows the play and who holds what; takes pass through to the director's device and are
    // never served to anyone else (Decision 082), so there is nothing here to listen to.

    const performer = h.el('input', { class: 'field-input', type: 'text', name: 'performer', autocomplete: 'name', maxlength: '40',
                                      id: 'pl-performer', placeholder: 'Your name' });
    const signedIn = API.account.signedIn();
    const cards = (script ? C.castParts(script).filter(part => part.id !== C.SOUND || inv.parts.some(x => x.id === C.SOUND))
      : inv.parts.map(pt => ({ id: pt.id, lineCount: pt.lineCount, title: C.partTitle(pt.id) })))
      .map(part => {
        const pt = inv.parts.find(x => x.id === part.id) || { id: part.id, status: 'open', lineCount: part.lineCount };
        const who = pt.performer || null;
        // A held part shows its holder and count; every open part offers Take part whatever else is held (§2.13 rule 6, W04).
        const kept = new Set((inv.takes || []).filter(t => t.part === part.id).map(t => t.lineID)).size;
        const count = `${num.format(kept)} of ${num.format(part.lineCount)}`;
        const status = pt.status === 'recording' ? (who ? `${who} · ${count}` : count)
          : pt.status === 'done' ? (who ? `${who} · recorded` : 'Recorded')
            : pt.status === 'silent' ? 'Left silent' : null;
        const acts = h.el('div', { class: 'pl-part-acts' });
        if (['open', 'silent'].includes(pt.status) && !member) {
          acts.append(h.el('button', { type: 'button', class: part.id === inv.next ? 'btn btn-primary' : 'btn',
            'aria-label': `Take part: ${part.title}`, onclick: async (e) => {
              line.textContent = '';
              if (!signedIn) { line.textContent = TAKE_NEEDS_ACCOUNT; if (typeof AccountUI !== 'undefined') AccountUI.openSheet({ reason: TAKE_NEEDS_ACCOUNT }); return; }
              if (!script) { line.textContent = S.line({ code: 'revision_mismatch' }); return; }
              const go = e.currentTarget;
              if (!(await AgeGate.ask(h))) return;
              go.disabled = true;
              try {
                await openStore();
                const { local } = await S.join({ api: API.plays, store, token: tok, part: part.id, displayName: performer.value, script });
                S.holdInvite(null);
                h.navigate(`?production=${encodeURIComponent(local.id)}`, true);
              } catch (err) {
                console.error(err);
                // Someone else took it first: the invitation is drawn again as it stands now, the sentence and the name kept.
                if (err && err.code === 'not_open' && my === token) { renderInvite(body, helpers, { said: S.line(err), name: performer.value }); return; }
                line.textContent = S.line(err); go.disabled = false;
              }
            } }, 'Take part'));
        }
        if (script) return partCard(script, part, { who, voice: !who, ok: pt.status === 'done', status, state: pt.status, actions: acts });
        return h.el('li', { class: 'pl-part', dataset: { status: status || lines(part.lineCount), state: pt.status } },
          h.el('span', { class: 'pl-part-name' }, part.title), h.el('span', { class: 'caption pl-part-who' }, status || lines(part.lineCount)), acts);
      });
    const acts = h.el('div', { class: 'actions' });
    if (member && script) {
      acts.append(h.el('button', { type: 'button', class: 'btn btn-way', onclick: async () => {
        try {
          await openStore();
          const local = await S.localFor(store, inv.id, script, inv);
          S.holdInvite(null);
          h.navigate(`?production=${encodeURIComponent(local.id)}`, true);
        } catch (err) { console.error(err); line.textContent = S.line(err); }
      } }, 'Open'));
    }
    body.replaceChildren(...[board, acts,
      signedIn && !member && inv.parts.some(pt => ['open', 'silent'].includes(pt.status))
        ? h.el('label', { class: 'pl-as', for: 'pl-performer' }, h.el('span', { class: 'body' }, 'Recording as'), performer) : null,
      !signedIn && !member && inv.parts.some(pt => ['open', 'silent'].includes(pt.status)) ? h.el('p', { class: 'caption' }, TAKE_NEEDS_ACCOUNT) : null,
      h.el('ul', { class: 'pl-grid', 'aria-label': 'Parts' }, cards), line,
      script ? rightsLine(script) : null].filter(Boolean));
    if (kept.said) line.textContent = kept.said;
    if (kept.name) performer.value = kept.name;
    heading.hidden = true;
    const hd = body.querySelector('h1');
    if (hd && document.activeElement === heading) hd.focus({ preventScroll: true });
  }

  function leave() {
    stopOpen();
    if (listen) listen.end();
    listen = null;
  }

  let watching = false;
  /** The shared production on screen, re-read when the tab is shown again (§11.7 rule 7). */
  let sharedShown = null;
  /** A sign-in or sign-out redraws a shared page, never a live recording. */
  function watchAccount() {
    if (watching || !API.account || !API.account.onChange) return;
    watching = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !sharedShown || !lastDraw) return;
      if (listen && listen.playing) return;
      const playing = document.querySelector('.mix-audio');
      if (playing && !playing.paused) return;
      lastDraw();
    });
    let was = API.account.signedIn();
    API.account.onChange(() => {
      const now = API.account.signedIn();
      if (now === was) return;
      was = now;
      if (lastDraw) lastDraw();
    });
  }

  function render(r, helpers) {
    h = helpers;
    watchAccount();
    lastDraw = null;
    sharedShown = null;
    const my = ++token;

    const body = $('plays-body');
    $('plays-h').hidden = false;
    const id = r.p.get('production');
    const part = r.p.get('part');
    leave();
    if (id && part) return renderPart(body, my, id, part, r.p.get('line'));
    if (id) return renderProduction(body, my, id);
    return renderScript(body, my, r.p.get('play'));
  }

  return { limitOffer, openStore, render, renderInvite, renderDrama, dramaAlongFor, renderDramas, newDramas, openParts, recordScene, makeClass, renderMine: (body, helpers, opts) => { watchAccount(); return renderMine(body, helpers, opts); }, making, classDoor, CLASS_READERS, openShared: openRemote,
    /** A production's Listen through box for another page (the class page's play card); one at a time, as here. */
    listenBox: (helpers, localId, script, rerender) => { h = h || helpers; return listenThrough(store.production(localId), script, rerender); }, startButton, readLink, leave, fingerprint, BOARD };
})();
