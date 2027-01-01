/**
 * The Sound seat in a read room (PLAYS-DESIGN §12.2, bible B22): the holder's pads on their own device, and the
 * shared screen playing what is pressed. The rules are ReadCore's (the protocol's port); the pack and its player are
 * SoundStore's. Nothing is recorded or stored: added pads live in this page's memory for the run.
 */
const ReadSound = (() => {
  'use strict';
  const R = ReadCore;
  const C = PlaysCore;
  const S = SoundCore;
  const FADE_MS = 500;
  const NO_STORE = () => SoundStore.create({ backend: PlayStore.memoryBackend() });

  /** The scene at the cursor, as line indexes `[from, to)`. */
  function sceneOf(script, cursor) {
    const starts = [0, ...C.sectionsOf(script).map((s) => s.index)];
    const at = Math.max(0, script.lines.findIndex((l) => l.id === cursor));
    const from = Math.max(...starts.filter((i) => i <= at));
    const later = starts.filter((i) => i > at);
    return { from, to: later.length ? Math.min(...later) : script.lines.length };
  }

  /** The pack cues the production places in a scene, in script order (own sounds and takes read as null). */
  function placedIn(script, production, scene) {
    if (!production) return [];
    const at = new Map(script.lines.map((l, i) => [l.id, i]));
    return S.slotsOf(script, production)
      .filter((s) => at.get(s.line) >= scene.from && at.get(s.line) < scene.to)
      .flatMap((s) => s.sounds.map((x) => (x.src && x.src.pack ? x.src.cue : null)));
  }

  /** The holder's side: a "Sound" button, and the pads while this device holds the seat. */
  function holder({ el, script, session, send, store, root }) {
    let sounds = null;
    let production = null;
    let asked = false;
    let sent = null;
    let pads = [];
    let drawn = '';
    const added = new Map();
    const take = el('button', { type: 'button', class: 'btn btn-way rr-sound-take', hidden: true, onclick: () => send({ type: 'sound', take: true }) }, 'Sound');
    const node = el('div', { class: 'rr-sound', hidden: true, role: 'group', 'aria-label': 'Sound' });
    const press = (cue) => send({ type: 'pad', cue });
    const usable = () => { const st = R.soundState(session.state().snap); return !!(st && st.mine && st.screen); };

    function load() {
      if (!sounds) sounds = store ? SoundStudio.soundsFor(store()) : NO_STORE();
      drawn = '';
      sounds.loadPack().then(() => paint(session.state().snap));
    }

    function addSheet(sceneFrom) {
      const list = el('ul', { class: 'cast-list' });
      const q = el('input', { type: 'search', class: 'field-input', 'aria-label': 'Search sounds', placeholder: 'Search sounds', enterkeyhint: 'search', autocomplete: 'off' });
      const draw = () => {
        const found = S.search(sounds.pack.manifest.cues, q.value).filter((c) => !pads.includes(c.id));
        list.replaceChildren(...found.map((c) => el('li', { class: 'cast-row' },
          el('div', { class: 'cast-main' }, el('span', { class: 'body-strong' }, c.title)),
          el('button', { type: 'button', class: 'btn', 'aria-label': `Add ${c.title}`, onclick: () => {
            added.set(sceneFrom, [...(added.get(sceneFrom) || []), c.id]);
            d.close();
            paint(session.state().snap);
          } }, 'Add'))));
        if (!found.length) list.replaceChildren(el('li', { class: 'caption' }, 'No sound by that name.'));
      };
      const d = el('dialog', { class: 'rd-sheet', 'aria-label': 'Add a sound' },
        el('div', { class: 'rd-sheet-head' }, el('h2', { class: 'section-header' }, 'Add a sound'),
          el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => d.close() }, 'Done')), q, list);
      q.addEventListener('input', draw);
      d.addEventListener('close', () => d.remove());
      draw();
      root.append(d);
      d.showModal();
    }

    function paint(snap) {
      const state = R.soundState(snap);
      take.hidden = !state || state.mine;
      node.hidden = !state || !state.mine;
      if (node.hidden) { drawn = ''; sent = null; return; }
      if (!sounds || sounds.pack.status === 'none') { if (!sounds) load(); }
      if (!asked && store && snap.production_id) {
        asked = true;
        production = store().findShared(snap.production_id);
      }
      const scene = sceneOf(script, snap.cursor);
      pads = R.scenePads(placedIn(script, production, scene), added.get(scene.from) || []);
      const want = JSON.stringify(pads);
      // The screen fetches the scene's pads from what the room holds.
      if (want !== JSON.stringify(snap.pads || []) && want !== sent) { sent = want; send({ type: 'pads', cues: pads }); }
      const status = sounds.pack.status;
      const given = snap.pads || [];
      const key = JSON.stringify([status, pads, given, state.screen, navigator.onLine]);
      if (key === drawn) return;
      drawn = key;
      const done = el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => send({ type: 'sound', take: false }) }, 'Done');
      if (status !== 'ready') {
        const failed = status !== 'loading';
        node.replaceChildren(el('p', { class: failed ? 'caption refusal' : 'caption', role: 'status' },
          !failed ? 'Loading sounds' : navigator.onLine === false ? R.refusal('offline') : 'Sounds are not available.'),
          el('div', { class: 'rr-row' }, failed ? el('button', { type: 'button', class: 'btn', onclick: load }, 'Try again') : null, done));
        return;
      }
      const titles = pads.map((id) => { const c = sounds.cue(id); return c ? c.title : S.nameFromId(id); });
      node.replaceChildren(
        ...(state.screen ? [] : [el('p', { class: 'caption', role: 'status' }, 'Add a screen to hear them.')]),
        el('div', { class: 'rr-pads' }, pads.map((id, i) => el('button', {
          type: 'button', class: 'btn rr-pad', disabled: !state.screen || !given.includes(id), dataset: { cue: id },
          'aria-keyshortcuts': i < 10 ? String((i + 1) % 10) : null, onclick: () => press(id),
        }, titles[i]))),
        el('div', { class: 'rr-row' },
          el('button', { type: 'button', class: 'btn rr-pad-stop', disabled: !state.screen, onclick: () => press(null) }, 'Stop'),
          el('button', { type: 'button', class: 'btn btn-way', disabled: pads.length >= R.MAX_PADS, onclick: () => addSheet(scene.from) }, 'Add a sound'),
          done));
    }

    return {
      take, node, paint,
      /** Keys 1 to 9 and 0 press the first ten pads. */
      key(e) {
        if (!/^[0-9]$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey || !usable()) return false;
        const id = pads[(Number(e.key) + 9) % 10];
        if (!id) return false;
        press(id);
        return true;
      },
    };
  }

  /** The shared screen: fetches the scene's pads as the room names them and plays each press once. */
  function screen({ el, muted }) {
    const sounds = NO_STORE();
    const player = SoundStore.player(muted);
    const fetched = new Map();
    let seen = null;
    let stops = 0;
    const turnOn = el('button', { type: 'button', class: 'btn btn-primary rs-sound', hidden: true, onclick: () => { player.warm(); turnOn.hidden = true; } }, 'Turn on sound');

    const fetchCue = (id) => {
      if (!fetched.has(id)) {
        fetched.set(id, sounds.loadPack().then(async () => {
          const cue = sounds.cue(id);
          if (!cue || !(await sounds.fetchCue(cue))) throw new Error(`no sound ${id}`);
          return { cue, data: await sounds.cueSamples(cue) };
        }).catch((e) => { console.error('pad', e); fetched.delete(id); return null; }));
      }
      return fetched.get(id);
    };
    const stopAll = (ms) => { stops += 1; player.stopAll(ms); };

    return {
      turnOn,
      paint(snap) {
        if (!snap) return;
        const top = (snap.heard || []).reduce((n, h) => Math.max(n, h.n), 0);
        // A screen that joins late plays nothing already pressed.
        if (seen === null) seen = top;
        (snap.pads || []).forEach(fetchCue);
        if (snap.pads && snap.pads.length && player.blocked()) turnOn.hidden = false;
        if (snap.mode === 'record' || snap.ended) { stopAll(0); seen = Math.max(seen, top); return; }
        for (const h of R.soundsAfter(snap.heard, seen)) {
          seen = h.n;
          if (h.cue === null) { stopAll(FADE_MS); continue; }
          const at = stops;
          fetchCue(h.cue).then(async (got) => {
            if (!got || at !== stops) return;
            const x = got.cue;
            const playing = await player.play(got.data, { loop: x.loop, loudness: x.lufs, peak: x.peak || 0, lane: x.kind === 'music' ? 'music' : 'effects' });
            if (at !== stops) playing.stop();
          });
        }
      },
      stop: () => stopAll(0),
    };
  }

  return { holder, screen, sceneOf, placedIn, FADE_MS };
})();
if (typeof module !== 'undefined') module.exports = ReadSound;
