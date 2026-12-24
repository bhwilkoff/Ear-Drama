/**
 * Sync between this browser's Store and the Worker (LOOP-PLAN M5, Decision 063,
 * docs/WORKER.md). Only for someone signed in; nothing here runs otherwise.
 *
 * One run: the first after sign-in sends everything this device kept signed out
 * to /v1/sync/merge, once; every later run PUTs only the rows the Worker does
 * not have. Then it reads GET /v1/sync?since=<the last answer's server_time>
 * and applies the rows last-write-wins (Store.applyRemote). One run at a time.
 *
 * When: on load, when the page becomes visible or hidden, back online, Sync
 * now, and 10 s after the listening changes (at most 2 min while it keeps
 * changing, as it does every 5 s during play). Refreshing the token is the API
 * client's job, before each call.
 */
const Sync = (() => {
  'use strict';

  const QUIET_MS = 10 * 1000;
  const MAX_WAIT_MS = 2 * 60 * 1000;
  const acct = API.account;
  const listeners = new Set();
  let running = null;
  let quiet = null;
  let firstDirty = 0;
  let applying = false;
  let toCard = null;

  const { LAST_KEY, OUT_KEY } = acct;
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const keep = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* a blocked store: everything merges once */ } };

  function emit(kind) { listeners.forEach(fn => { try { fn(kind); } catch (e) { console.error(e); } }); }

  function quietly(fn) {
    applying = true;
    try { return fn(); } finally { applying = false; }
  }

  async function doRun() {
    try {
      if (acct.state().merge_pending) {
        // The account this device last held gets everything; any other gets only what was played after that sign-out (Decision 099).
        const last = read(LAST_KEY);
        const since = last && last !== acct.state().user_id ? Number(read(OUT_KEY)) || 0 : 0;
        const up = Store.syncUpload({ all: true, device: acct.device, since });
        await acct.syncMerge(up);
        // Only now: a merge that failed is retried with the same cut-off.
        keep(LAST_KEY, null); keep(OUT_KEY, null);
        Store.markSynced(up);
        Store.yieldQueue(up);
        acct.update({ merge_pending: false, since: 0 });
      }
      for (let i = 0; i < 4 && Store.hasPending(); i++) {
        const up = Store.syncUpload({ device: acct.device });
        if (!up.history && !up.follows && !up.queue) break;
        await acct.syncPut(up);
        Store.markSynced(up);
      }
      const remote = await acct.syncRead(acct.state().since || 0);
      const changed = quietly(() => Store.applyRemote(remote));
      acct.update({ since: remote.server_time, last_sync_at: Date.now(), last_error: null });
      emit(changed ? 'changed' : 'synced');
      if (changed) hydrate().catch(e => console.error('sync cards', e));
      return true;
    } catch (e) {
      console.error('sync', e);
      if (acct.signedIn()) acct.update({ last_error: { kind: (e && e.kind) || 'error', at: Date.now() } });
      emit('error');
      return false;
    }
  }

  /** One run at a time; a call during a run gets that run. */
  function run() {
    if (!acct.signedIn()) return Promise.resolve(false);
    clearTimeout(quiet); quiet = null; firstDirty = 0;
    if (!running) running = doRun().finally(() => { running = null; });
    return running;
  }

  function soon() {
    if (!acct.signedIn() || applying) return;
    const now = Date.now();
    if (!firstDirty) firstDirty = now;
    clearTimeout(quiet);
    quiet = setTimeout(run, Math.max(0, Math.min(QUIET_MS, firstDirty + MAX_WAIT_MS - now)));
  }

  /**
   * Rows that came from the Worker, or ids forwarding moved, arrive as ids; the catalog fills in
   * what the lists draw. Every stub, in batches of HYDRATE_BATCH, each batch drawn as it lands.
   */
  const HYDRATE_BATCH = 60;
  async function hydrate() {
    const { episodes, series } = Store.stubs();
    if (!episodes.length && !series.length) return;
    const idx = await API.seriesIndex().catch(() => null);
    const seriesCards = {};
    if (idx) series.forEach(k => { const s = idx.byKey.get(k); if (s) seriesCards[k] = s; });
    for (let i = 0; i === 0 || i < episodes.length; i += HYDRATE_BATCH) {
      const cards = { episodes: {}, series: i === 0 ? seriesCards : {} };
      for (const id of episodes.slice(i, i + HYDRATE_BATCH)) {
        let d;
        try { d = await API.episodeDetail(id); } catch { continue; }
        if (!d || !d.recordings || !d.recordings.length) { Store.markGone([id]); continue; }
        const s = idx && idx.byKey.get(d.series);
        cards.episodes[id] = toCard ? toCard(d, s ? s.name : d.series) : { id };
      }
      quietly(() => Store.fillCards(cards));
      emit('changed');
    }
  }

  function start({ card } = {}) {
    toCard = card || null;
    Store.onChange((key) => { if (key !== 'ed.rate') soon(); });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => { if (acct.signedIn()) run(); });
    }
    if (typeof window !== 'undefined') window.addEventListener('online', () => { if (acct.signedIn()) run(); });
    if (acct.signedIn()) {
      run();
      if (Store.stubs().episodes.length || Store.stubs().series.length) hydrate().catch(() => {});
    }
  }

  /** Signed out here: the listening stays, and every row counts as unsent for the next account. */
  async function signOut(keepListening = true) {
    const id = acct.state() && acct.state().user_id;
    await acct.signOut();
    if (typeof AgeGate !== 'undefined') AgeGate.forget(id);
    if (keepListening) {
      Store.forgetSync();
      if (id) acct.leftBy(id);
    } else {
      Store.clearListening();
      keep(LAST_KEY, null); keep(OUT_KEY, null);
    }
    emit('signed-out');
  }
  async function deleteAccount(opts) {
    const id = acct.state() && acct.state().user_id;
    const r = await acct.deleteAccount(opts);
    if (typeof AgeGate !== 'undefined') AgeGate.forget(id);
    keep(LAST_KEY, null); keep(OUT_KEY, null);
    Store.forgetSync();
    emit('signed-out');
    return r;
  }

  return { run, start, signOut, deleteAccount, hydrate, onChange(fn) { listeners.add(fn); },
           get running() { return !!running; } };
})();
