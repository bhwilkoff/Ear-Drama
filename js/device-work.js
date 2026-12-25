/**
 * My work on this device (H7, PLAYS-DESIGN §12.12): every ear drama, reading, script and sound kept in
 * this browser, who made it and how much room it takes, deleted one at a time or all at once. Plain
 * functions over the stores the page already opened, so js/device-work.test.js runs this file as shipped.
 * Words are the other platforms': "On this device", "Delete", "Clear this device".
 */
const DeviceWork = (() => {
  'use strict';

  const KINDS = { drama: 'ear drama', reading: 'reading', script: 'script', sound: 'sound' };
  const LOCAL_KEYS = ['ed.cast', 'ed.seats', 'ed.readName'];

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function sizeText(bytes) {
    if (bytes < 1000) return `${bytes} B`;
    if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB`;
    return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
  }

  async function bytesUnder(backend, prefix) {
    let total = 0;
    for (const k of await backend.keys(prefix)) {
      const v = await backend.get(k);
      total += v === null || v === undefined ? 0 : (v.byteLength !== undefined ? v.byteLength : String(v).length);
    }
    return total;
  }

  /** Who made a production: the performers its parts name, else the person at this device. */
  function makers(p, fallback) {
    const names = [...new Set(Object.values(p.parts || {}).map(s => s && s.performer).filter(Boolean))];
    return names.length ? names.join(', ') : fallback;
  }

  /**
   * `{ items, counts }`. `plays` is an open PlayStore, `own` OwnScripts' store, `sounds` a SoundStore,
   * `name` the person's own reading name, `sizes` false to skip reading every file for its size. Each item: `{ kind, id, title, maker, takes, bytes }`.
   */
  async function inventory({ plays, own = null, sounds = null, name = '', sizes = true }) {
    const mine = name || 'You';
    await plays.load();
    const items = [];
    for (const p of plays.productions) {
      items.push({ kind: p.room ? 'reading' : 'drama', id: p.id, title: p.title || 'Untitled', maker: makers(p, mine),
        takes: (p.takes || []).length, bytes: sizes ? await bytesUnder(plays.backend, `${p.id}/`) : 0 });
    }
    if (own) {
      for (const r of await own.list()) {
        items.push({ kind: 'script', id: r.id, title: r.title || 'Untitled', maker: mine, takes: 0,
          bytes: sizes ? await bytesUnder(own.backend, `scripts/${r.id}/`) : 0 });
      }
    }
    if (sounds) {
      for (const r of await sounds.mine()) {
        items.push({ kind: 'sound', id: r.id, title: r.name || 'Sound', maker: mine, takes: 0, bytes: r.bytes || 0 });
      }
    }
    const counts = { drama: 0, reading: 0, take: 0, script: 0, sound: 0 };
    for (const i of items) { counts[i.kind] += 1; counts.take += i.takes; }
    return { items, counts };
  }

  /** The confirmation's counts, each named; nothing named when it is zero. */
  function countsLine(c) {
    return [
      c.history ? `${plural(c.history, 'episode', 'episodes')} of history` : null,
      c.queued ? `${plural(c.queued, 'episode', 'episodes')} in Up next` : null,
      c.followed ? plural(c.followed, 'followed show', 'followed shows') : null,
      c.drama ? plural(c.drama, 'ear drama', 'ear dramas') : null,
      c.reading ? plural(c.reading, 'reading', 'readings') : null,
      c.take ? plural(c.take, 'take', 'takes') : null,
      c.script ? plural(c.script, 'script', 'scripts') : null,
      c.sound ? plural(c.sound, 'sound', 'sounds') : null,
    ].filter(Boolean).join(', ');
  }

  async function eraseOne({ plays, own = null, sounds = null }, item) {
    if (item.kind === 'drama' || item.kind === 'reading') await plays.delete(item.id);
    else if (item.kind === 'script' && own) await own.remove(item.id);
    else if (item.kind === 'sound' && sounds) await sounds.removeOwn(item.id);
  }

  /** Everything this browser keeps of the making: the files, the scripts and their draft, the marks, the seats and the name. */
  async function eraseAll({ plays, own = null, storage = null, session = null, listening = null }) {
    // Clear this device takes what was heard too (history, places, Up next, follows), on this device only.
    if (listening) listening.eraseListening();
    for (const k of await plays.backend.keys()) await plays.backend.remove(k);
    if (own) {
      for (const r of await own.list()) await own.remove(r.id);
      await own.setDraft(null);
    }
    if (storage) {
      const gone = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && (k.startsWith('ed.marks.') || LOCAL_KEYS.includes(k))) gone.push(k);
      }
      gone.forEach(k => storage.removeItem(k));
    }
    if (session) { try { session.removeItem('ed.seats'); } catch { /* none */ } }
  }

  /** What `listening` (the Store) holds, as the confirmation counts it. */
  const heard = (listening) => ({ history: listening.history().length, queued: listening.queue().length, followed: listening.follows().length });

  return { KINDS, sizeText, inventory, heard, countsLine, eraseOne, eraseAll };
})();
if (typeof module !== 'undefined') module.exports = DeviceWork;
