/**
 * Your parts (PLAYS-DESIGN §12.11, WEB-DESIGN §4.20): a class seat at home. The seat's parts from
 * its class, each line with its take's state on this device ("On this device · sends when Ms.
 * Ortiz is in Ear Drama", "Sending", "Sent") and the teacher's review. Every word is a label, a
 * fact, a warning or a refusal (AGENTS.md "Only essential words on screen"). The takes are the
 * studio's own, recorded in a production on this device; the sender is RelayWatch.
 * Reached at `?read-room=parts`.
 */
const PartsUI = (() => {
  'use strict';
  const C = PlaysCore;
  const R = RelayCore;
  let h = null;
  let token = 0;
  let offs = [];
  const codeOf = (err) => (err && (err.code || err.kind)) || 'error';
  const plural = (n, one, many) => (n === 1 ? one : many);

  /** A line's first words, for a row (a label from the script's own data). */
  function excerpt(line) {
    const words = (line.parts || []).filter((p) => C.pieceKind(p) === 'say').map((p) => C.pieceText(p)).join(' ').split(/\s+/).filter(Boolean);
    return words.length > 7 ? `${words.slice(0, 7).join(' ')}…` : words.join(' ');
  }

  async function ensureLocal(store, script, prod, seat) {
    let local = store.findShared(prod.id);
    if (!local) {
      local = await store.create(script);
      await store.setShare(local.id, { pid: prod.id, seat: { key: seat.seat_key, class_id: seat.class_id, label: seat.label }, assignments: prod.assignments || [] });
    } else {
      const link = store.share(local.id) || {};
      await store.setShare(local.id, { ...link, pid: prod.id, seat: { key: seat.seat_key, class_id: seat.class_id, label: seat.label }, assignments: prod.assignments || [] });
    }
    RelayWatch.flag();
    return local;
  }

  function render(body, helpers) {
    h = helpers;
    const my = ++token;
    offs.forEach((f) => f());
    offs = [];
    h.setTitle('Your parts');
    body.replaceChildren(h.stateBox('loading'));
    (async () => {
      const store = await PlaysUI.openStore();
      if (my !== token) return;
      const relay = RelayWatch.shared({ api: API, store, me: () => null });
      // The seats this tab holds are shown; one only stored on the device asks who is here first (the shared-cart rule, W20).
      const { keys, asked } = seatsHere(seatKeys(store), ReadUI.seats());
      // A class code from a link or the Join field goes to that class's names, unless this device already holds a seat in it.
      let held = ReadUI.heldClass();
      // A card class's code names no class, so a seat this tab took with that code is known by the code it was taken with.
      if (held && keys.some((k) => k.code && k.code === JoinCore.clean(held))) { ReadUI.holdClass(null); held = null; }
      if (held || (!keys.length && !asked.length)) { classStep(body, my, held, keys); return; }
      if (!keys.length) { whoStep(body, my, store, asked); return; }
      const out = [h.el('h1', { class: 'view-heading', tabindex: '-1' }, 'Your parts')];
      for (const k of keys) out.push(await seatBlock(store, relay, k, my));
      if (my === token) body.replaceChildren(h.el('div', { class: 'rr-page' }, ...out));
    })().catch((err) => {
      if (my !== token) return;
      console.error(err);
      body.replaceChildren(h.stateBox(h.problem(err), { retry: () => render(body, helpers) }));
    });
  }

  /**
   * `stored` are the device's seats, `tab` the ones picked in this tab. A seat of this tab is shown; a
   * stored seat in a class this tab holds no seat of is `asked`: the name is picked again before its
   * parts are shown, so the next person at a shared device never opens the last one's.
   */
  function seatsHere(stored, tab) {
    const mine = new Set(tab.map((t) => t.class_id));
    return { keys: tab.slice(), asked: stored.filter((k) => !mine.has(k.class_id)) };
  }

  /** True while a seat's production holds a chosen take that has not passed through. */
  function waits(p, link) {
    const sent = new Set(link.sent || []);
    return Object.values((p && p.chosen) || {}).some((id) => !sent.has(id) && !(link.refused || {})[id]);
  }

  /**
   * Not you: this device forgets the seat. Its production goes when every take in it was sent; one
   * with a take still waiting stays, put down, so the take still reaches the teacher.
   */
  async function forget(store, seat) {
    ReadUI.dropSeat(seat.class_id);
    for (const p of store.productions.slice()) {
      const l = store.share(p.id);
      if (!l || !l.seat || l.seat.put || !(l.seat.key === seat.seat_key || (l.seat.class_id === seat.class_id && l.seat.label === seat.label))) continue;
      if (waits(p, l)) await store.setShare(p.id, { ...l, seat: { ...l.seat, put: true } });
      else { await store.unshare(p.id); await store.delete(p.id); }
    }
  }

  /** Who is here: the names this device holds, each a button, and Not you. */
  function whoStep(body, my, store, asked) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const again = () => render(document.getElementById('readroom-body') || body, h);
    const ul = h.el('ul', { class: 'rr-name-list', 'aria-label': 'Names' }, asked.map((k) => {
      const b = h.el('button', { type: 'button', class: 'btn rr-name' }, k.label);
      b.addEventListener('click', async () => {
        b.disabled = true; line.textContent = '';
        try {
          const home = await API.plays.seatHome(k.seat_key);
          if (my !== token) return;
          ReadUI.keepSeat({ class_id: k.class_id, seat: home.seat.id, seat_key: k.seat_key, label: home.seat.label || k.label });
          again();
        } catch (err) {
          if (my !== token) return;
          console.error(err);
          b.disabled = false;
          line.textContent = ReadCore.refusal(codeOf(err));
        }
      });
      return h.el('li', {}, b);
    }));
    const not = h.el('button', { type: 'button', class: 'btn btn-way parts-not', onclick: async () => {
      not.disabled = true;
      for (const k of asked) await forget(store, k);
      if (my === token) again();
    } }, 'Not you');
    body.replaceChildren(h.el('div', { class: 'rr-page' }, h.el('h1', { class: 'view-heading', tabindex: '-1' }, 'Your parts'), ul,
      h.el('div', { class: 'actions' }, not), line));
  }

  /** Every seat this device holds: the ones a studio production was linked to, and the ones just claimed in this tab. */
  function seatKeys(store) {
    const seen = new Map();
    for (const p of store.productions) {
      const l = store.share(p.id);
      if (l && l.seat && !l.seat.put) seen.set(l.seat.key, { seat_key: l.seat.key, class_id: l.seat.class_id, label: l.seat.label });
    }
    for (const s of ReadUI.seats()) if (!seen.has(s.seat_key)) seen.set(s.seat_key, s);
    return [...seen.values()];
  }

  /** No seat yet: the class code, then the PIN on a seat card or the names (no account, no typing a name). */
  function classStep(body, my, held = null, keys = []) {
    const line = h.el('p', { class: 'caption refusal', role: 'alert' });
    const input = h.el('input', { class: 'field-input class-code-input', type: 'text', maxlength: '12', autocomplete: 'off',
      autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Class code', placeholder: 'Class code', required: true });
    const next = h.el('button', { type: 'submit', class: 'btn btn-primary' }, 'Next');
    const names = h.el('div', { class: 'rr-names' });
    const form = h.el('form', { class: 'take-form', onsubmit: async (e) => {
      e.preventDefault(); next.disabled = true; line.textContent = '';
      try {
        if ((await ReadUI.classWay(input.value)) === 'card') {
          if (my !== token) return;
          form.hidden = true;
          const typed = JoinCore.clean(input.value);
          ReadUI.pinStep(names, input.value, { line, alive: () => my === token, onSeat: (got) => {
            ReadUI.keepSeat({ class_id: got.class.id, seat: got.seat.id, seat_key: got.seat_key, label: got.seat.label, code: typed });
            render(document.getElementById('readroom-body') || body, h);
          } });
          return;
        }
        const list = await API.plays.seatList(input.value);
        if (my !== token) return;
        if (held && list.class && keys.some((k) => k.class_id === list.class.id)) { ReadUI.holdClass(null); render(body, h); return; }
        form.hidden = true;
        const ul = h.el('ul', { class: 'rr-name-list', 'aria-label': 'Names' });
        for (const s of list.seats || []) {
          const said = h.el('p', { class: 'caption refusal rr-name-said', role: 'alert', hidden: true });
          const b = h.el('button', { type: 'button', class: 'btn rr-name' }, s.label, s.taken ? h.el('span', { class: 'caption rr-name-taken' }, 'In use') : null);
          const refuse = (code) => {
            said.textContent = code === 'seat_in_use' ? `${ReadCore.refusal('seat_in_use')} Your teacher can free it.` : ReadCore.refusal(code);
            said.hidden = false;
          };
          if (s.taken) b.setAttribute('aria-disabled', 'true');
          b.addEventListener('click', async () => {
            said.hidden = true; said.textContent = '';
            if (s.taken) { refuse('seat_in_use'); return; }
            b.disabled = true; line.textContent = '';
            try {
              const got = await API.plays.seatClaim(input.value, s.id, false);
              ReadUI.keepSeat({ class_id: got.class.id, seat: got.seat.id || s.id, seat_key: got.seat_key, label: s.label });
              render(document.getElementById('readroom-body'), h);
            } catch (err) {
              if (my !== token) return;
              console.error(err);
              b.disabled = false;
              refuse(codeOf(err));
            }
          });
          ul.append(h.el('li', { class: 'rr-name-item' }, b, said));
        }
        const head = h.el('h2', { class: 'section-header', tabindex: '-1' }, list.class ? list.class.name : 'Names');
        names.replaceChildren(head, (list.seats || []).length ? ul : h.el('p', { class: 'caption' }, 'No names yet.'));
        head.focus();
      } catch (err) {
        console.error(err); line.textContent = ReadCore.refusal(err.status === 404 ? 'class_not_found' : codeOf(err)); next.disabled = false;
        if (held) ReadUI.holdClass(null);
      }
    } }, input, next);
    body.replaceChildren(h.el('div', { class: 'rr-page' }, h.el('h1', { class: 'view-heading', tabindex: '-1' }, 'Your parts'), form, names, line));
    input.focus();
    if (held) { input.value = held; form.requestSubmit(); }
  }

  async function seatBlock(store, relay, seat, my) {
    const box = h.el('section', { class: 'block', 'aria-label': seat.label });
    const not = h.el('button', { type: 'button', class: 'btn btn-way parts-not', onclick: async () => {
      not.disabled = true;
      await forget(store, seat);
      render(document.getElementById('readroom-body'), h);
    } }, 'Not you');
    const head = (text) => h.el('div', { class: 'block-head parts-head' }, h.el('h2', { class: 'section-header' }, text), not);
    let home;
    try { home = await API.plays.seatHome(seat.seat_key); } catch (err) {
      box.append(head(seat.label),
        h.el('p', { class: 'caption refusal', role: 'alert' }, codeOf(err) === 'seat_key_required' ? ReadCore.refusal('seat_key_required') : ReadCore.refusal(codeOf(err))));
      return box;
    }
    box.append(head(`${home.seat.label} · ${home.class.name}`));
    const mine = (home.productions || []).filter((p) => (p.assignments || []).length);
    if (!mine.length) { box.append(h.el('p', { class: 'caption' }, 'No parts yet.')); return box; }
    for (const prod of mine) {
      let script = null;
      try {
        script = await PlaysShare.scriptOf({ api: API, store, id: prod.scriptID, revision: prod.scriptRevision,
          who: { seat: seat.seat_key, pid: prod.id }, fit: PlaysShare.fits.seat(prod) });
      } catch (err) {
        if (my !== token) return box;
        console.error(err);
        const own = PlaysShare.isOwnId(prod.scriptID);
        const words = codeOf(err) === 'no_script' ? 'Your teacher has not sent this script yet.' : own ? PlaysShare.line(err) : ReadCore.refusal('revision_mismatch');
        box.append(h.el('div', { class: 'parts-prod' }, h.el('h3', { class: 'body-strong' }, prod.title), h.el('p', { class: 'caption refusal', role: 'alert' }, words),
          own && !['script_removed'].includes(codeOf(err)) ? h.el('div', { class: 'actions' }, h.el('button', { type: 'button', class: 'btn', onclick: () => render(document.getElementById('readroom-body'), h) }, 'Try again')) : null));
        continue;
      }
      if (my !== token) return box;
      box.append(await productionBlock(store, relay, seat, home, prod, script));
    }
    return box;
  }

  async function productionBlock(store, relay, seat, home, prod, script) {
    const cast = script.lines.map((l) => [l.id, C.linePart(l)]);
    const mineLines = new Set(R.assignedLines(cast, prod.assignments));
    const parts = [...new Set(prod.assignments.map((a) => a.part))];
    const remote = new Map((prod.takes || []).map((t) => [t.lineID, t]));
    let name = null;
    const sec = h.el('div', { class: 'parts-prod' }, h.el('h3', { class: 'body-strong' }, prod.title));
    const paint = () => {
      // Read each time: the first Record on a new device makes the local copy after this block was drawn (W39).
      const local = store.findShared(prod.id);
      const lists = parts.map((part) => {
        const lines = script.lines.filter((l) => mineLines.has(l.id) && C.linePart(l) === part);
        const rows = lines.map((l) => {
          const t = local ? C.chosenTake(store.production(local.id), l.id) : null;
          const r = remote.get(l.id);
          let state = null;
          let review = null;
          if (r && r.chosen) {
            state = R.wording('sent');
            if (r.review) review = r.review.state === 'approved' ? 'Approved' : `Again${r.review.note ? ` · ${r.review.note}` : ''}`;
          } else if (t && !t.bleed) {
            const st = local ? relay.takeState(local.id, t.id, [...remote.values()].map((x) => x.id)) : { state: 'waiting' };
            state = st.state === 'refused' ? PlaysShare.line({ code: st.code }) : R.wording(st.state, name || st.name, 'your teacher');
          } else if (t && t.bleed) {
            state = PlaysShare.line({ code: 'bleed_flagged' });
          }
          return h.el('li', { class: 'cast-row parts-line' },
            h.el('span', { class: 'body parts-text' }, C.spokenText(l)),
            state ? h.el('span', { class: 'caption', role: 'status' }, state) : null,
            review ? h.el('span', { class: review.startsWith('Again') ? 'caption refusal' : 'caption' }, review) : null);
        });
        const sent = lines.filter((l) => { const r = remote.get(l.id); return r && r.chosen; }).length;
        const left = sent < lines.length;
        const record = !left ? null : h.el('button', { type: 'button', class: 'btn parts-record', onclick: async (e) => {
          e.currentTarget.disabled = true;
          const lp = await ensureLocal(store, script, prod, seat);
          relay.kick(lp.id);
          // A seat holds its parts by the class's casting, never by a claim, so Record goes to the studio itself (§4.20 item 1).
          const p = store.production(lp.id);
          if (['open', 'silent'].includes(C.stateOf(p, part).status)) await store.save(C.take(p, script, part, seat.label));
          h.navigate(`?read=${encodeURIComponent(script.id)}&production=${encodeURIComponent(lp.id)}&part=${encodeURIComponent(part)}`);
        } }, 'Record');
        return h.el('div', { class: 'parts-part' },
          h.el('div', { class: 'cast-row' },
            h.el('span', { class: 'parts-part-head' }, h.el('span', { class: 'body-strong' }, `${C.partTitle(part)} · ${lines.length} ${plural(lines.length, 'line', 'lines')}`),
              h.el('span', { class: 'caption tabular parts-sent' }, `${sent} of ${lines.length} sent`)), record),
          h.el('ul', { class: 'cast-list', 'aria-label': `${C.partTitle(part)}: your takes` }, rows));
      });
      sec.replaceChildren(h.el('h3', { class: 'body-strong' }, prod.title), ...lists);
      oneLead();
    };
    paint();
    API.plays.seatReceiver(seat.seat_key, prod.id).then((r) => { if (r && r.name) { name = r.name; paint(); } }).catch(() => {});
    offs.push(relay.subscribe((id) => { const lc = store.findShared(prod.id); if (lc && id === lc.id && sec.isConnected) paint(); }));
    const first = store.findShared(prod.id);
    if (first) relay.kick(first.id);
    return sec;
  }

  /** One ink on the page (PLAYS-DESIGN §2.16 rule 1): the first part with a line not yet sent leads; the rest are outlined. */
  function oneLead() {
    const all = [...document.querySelectorAll('#readroom-body .parts-record')];
    all.forEach((b, i) => b.classList.toggle('btn-primary', i === 0));
  }

  return { render, excerpt, seatKeys, seatsHere, waits };
})();
