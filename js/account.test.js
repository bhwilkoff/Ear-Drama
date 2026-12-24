/**
 * Sign-in and sync on the web (M5, Decision 063), against a stubbed Worker.
 *
 *   node js/account.test.js
 *
 * Runs the SHIPPED js/api.js, js/store.js, and js/sync.js. The stub answers
 * like worker/src (docs/WORKER.md): sessions with expiries, refresh tokens
 * spent on use (a replay ends the sign-in), last-write-wins sync with
 * server_time, the merge, and deletion. Each guarantee was broken once by
 * hand to see its test fail (the commit that added this file says how).
 */
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');

const mem = new Map();
const shim = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};
Object.defineProperty(globalThis, 'localStorage', { value: shim, configurable: true, writable: true });
for (const f of ['api.js', 'store.js', 'sync.js']) vm.runInThisContext(fs.readFileSync(`${__dirname}/${f}`, 'utf-8'), { filename: f });

const HOUR = 3600 * 1000;
const MIN = 60 * 1000;
const BASE = 'https://worker.test';
const acct = API.account;

/* ---- A stub Worker ---- */
function stubWorker(clock) {
  const w = {
    calls: [], refreshTokens: new Map(), access: new Map(), rows: { history: new Map(), follows: new Map(), queue: null },
    serverTime: 1000, failSync401: 0, deleteFails: false, nextId: 1,
  };
  function session(user) {
    const n = w.nextId++;
    const at = `at-${n}`; const rt = `rt-${n}`;
    w.access.set(at, { user, exp: clock() + HOUR });
    w.refreshTokens.set(rt, { user, spent: false });
    return { access_token: at, access_expires_at: clock() + HOUR, refresh_token: rt,
             refresh_expires_at: clock() + 60 * 24 * HOUR, user_id: user, provider: 'google' };
  }
  const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  function bearer(init) {
    const h = (init.headers && init.headers.authorization) || '';
    const a = w.access.get(h.replace(/^Bearer /, ''));
    return a && a.exp > clock() ? a : null;
  }
  w.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const path = u.pathname;
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    w.calls.push({ method, path, search: u.search, body, auth: !!(init.headers && init.headers.authorization) });
    await new Promise(r => setTimeout(r, 1));
    if (path === '/v1/auth/google' || path === '/v1/auth/apple') {
      if (!body.nonce) return json(401, { error: 'invalid_token' });
      return json(200, { ...session(body.id_token === 'idB' ? 'u2' : 'u1'), created: true });
    }
    if (path === '/v1/auth/refresh') {
      const r = w.refreshTokens.get(body.refresh_token);
      if (!r) return json(401, { error: 'unauthorized' });
      if (r.spent) { for (const v of w.refreshTokens.values()) v.spent = true; return json(401, { error: 'unauthorized', detail: 'replayed' }); }
      r.spent = true;
      return json(200, session(r.user));
    }
    if (method === 'GET' && (path.startsWith('/v1/plays/open/') || path.startsWith('/v1/plays/finished'))) {
      const inv = init.headers && init.headers['x-invite'];
      w.calls[w.calls.length - 1].invite = inv;
      if (path.startsWith('/v1/plays/open/')) {
        if (inv === 'GONE') return json(410, { error: 'invite_gone' });
        if (inv === 'UNKNOWN') return json(404, { error: 'invite_not_found' });
        if (path.endsWith('/audio')) return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(4) };
        return json(200, { id: 'p1', title: 'T' });
      }
      return json(200, { productions: [], next_cursor: null });
    }
    const who = bearer(init);
    if (!who) return json(401, { error: 'unauthorized' });
    w.serverTime += 10;
    if (path === '/v1/sync' && method === 'GET') {
      if (w.failSync401 > 0) { w.failSync401--; return json(401, { error: 'unauthorized' }); }
      const since = Number(u.searchParams.get('since'));
      return json(200, {
        server_time: w.serverTime,
        history: [...w.rows.history.values()].filter(r => r.changed_at >= since),
        follows: [...w.rows.follows.values()].filter(r => r.changed_at >= since),
        queue: w.rows.queue && w.rows.queue.changed_at >= since ? w.rows.queue : null,
      });
    }
    if ((path === '/v1/sync' && method === 'PUT') || path === '/v1/sync/merge') {
      for (const h of body.history || []) {
        const old = w.rows.history.get(h.episode_id);
        if (!old || h.updated_at > old.updated_at) w.rows.history.set(h.episode_id, { ...h, changed_at: w.serverTime });
      }
      for (const f of body.follows || []) {
        const old = w.rows.follows.get(f.series_id);
        if (!old || f.updated_at > old.updated_at) w.rows.follows.set(f.series_id, { ...f, changed_at: w.serverTime });
      }
      if (body.queue) w.rows.queue = { ...body.queue, changed_at: w.serverTime };
      return json(200, { server_time: w.serverTime, applied: {} });
    }
    if (path === '/v1/account' && method === 'DELETE') {
      if (w.deleteFails) return json(500, { error: 'internal' });
      w.access.clear(); w.refreshTokens.clear();
      return json(200, { deleted: true, apple_token_revoked: null });
    }
    if (path === '/v1/auth/signout') return { ok: true, status: 204, json: async () => null };
    return json(404, { error: 'not_found' });
  };
  w.count = (path, method) => w.calls.filter(c => c.path === path && (!method || c.method === method)).length;
  return w;
}

function memVault() {
  let t = null;
  return { async get() { return t; }, async set(v) { t = v; }, async clear() { t = null; }, peek: () => t };
}

/** A fresh browser: empty storage, a stub Worker, a clock we move by hand. */
function fresh(config = { worker: BASE, apple: { servicesId: 'org.eardrama.web', redirectURI: 'https://eardrama.org/' },
                          google: { clientId: 'x.apps.googleusercontent.com' } }) {
  mem.clear();
  let t = 1_800_000_000_000;
  const clock = () => t;
  const w = stubWorker(clock);
  const vault = memVault();
  globalThis.fetch = w.fetch;
  acct._test.configure(config);
  acct._test.clock(clock);
  acct._test.vault(vault);
  acct._test.reset();
  return { w, vault, advance: (ms) => { t += ms; } };
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(`AssertionError: ${msg || 'assertion failed'}`); }
function eq(a, b, msg) { if (a !== b) throw new Error(`AssertionError: ${msg || ''}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }

/* ---- Tests ---- */

test('placeholders: sign-in is not available, and nothing is called', async () => {
  const { w } = fresh({ worker: 'REPLACE_WITH_WORKER_BASE_URL', apple: { servicesId: 'REPLACE_WITH_X', redirectURI: 'https://eardrama.org/' },
                        google: { clientId: 'REPLACE_WITH_Y' } });
  const a = acct.available();
  eq(a.apple, false, 'apple'); eq(a.google, false, 'google');
  eq(acct.signedIn(), false, 'signed out');
  eq(await Sync.run(), false, 'a run does nothing signed out');
  eq(w.calls.length, 0, 'no request reaches any Worker');
  fresh({ worker: BASE, apple: { servicesId: 'REPLACE_WITH_X', redirectURI: 'https://eardrama.org/' }, google: { clientId: 'real.id' } });
  eq(acct.available().google, true, 'control: a real Google id with a real Worker is available');
  eq(acct.available().apple, false, 'while Apple stays a placeholder');
});

test('sign-in sends the raw nonce and keeps the refresh token out of localStorage', async () => {
  const { w, vault } = fresh();
  const nonce = acct.newNonce();
  assert(/^[A-Za-z0-9_-]{43}$/.test(nonce), 'a 32-byte base64url nonce');
  await acct.signIn('google', 'id-token', nonce);
  const c = w.calls.find(x => x.path === '/v1/auth/google');
  eq(c.body.nonce, nonce, 'nonce sent raw');
  eq(c.body.device, 'web', 'device');
  eq(vault.peek(), 'rt-1', 'refresh token in the vault');
  assert(![...mem.values()].some(v => v.includes('rt-1') || v.includes('at-1')), 'no token in localStorage');
  eq(acct.state().merge_pending, true, 'the merge is owed');
});

test('refresh before a call when under 5 minutes remain, not before', async () => {
  const { w, advance } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  advance(HOUR - 30 * MIN);
  await acct.syncRead(0);
  eq(w.count('/v1/auth/refresh'), 0, 'control: 30 minutes left, no refresh');
  advance(26 * MIN);                       // 4 minutes left
  await acct.syncRead(0);
  eq(w.count('/v1/auth/refresh'), 1, 'one refresh');
  const i = w.calls.findIndex(x => x.path === '/v1/auth/refresh');
  eq(w.calls[i + 1].path, '/v1/sync', 'the refresh came before the call');
});

test('one refresh at a time: concurrent calls share it, and no refresh token is replayed', async () => {
  const { w, vault, advance } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  advance(HOUR + MIN);                    // expired
  await Promise.all([acct.syncRead(0), acct.syncRead(0), acct.info().catch(() => null), acct.syncRead(0)]);
  eq(w.count('/v1/auth/refresh'), 1, 'one refresh for four calls');
  eq(vault.peek(), 'rt-2', 'the rotated token is kept');
  eq(acct.signedIn(), true, 'still signed in (a replay would have ended it)');
});

test('a 401 refreshes once and retries; a second 401 is surfaced', async () => {
  const { w } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  w.failSync401 = 1;
  const r = await acct.syncRead(0);
  assert(r && r.server_time, 'retried after one refresh');
  eq(w.count('/v1/auth/refresh'), 1, 'one refresh');
  w.calls.length = 0;
  w.failSync401 = 5;
  let err = null;
  try { await acct.syncRead(0); } catch (e) { err = e; }
  assert(err, 'surfaced');
  eq(err.kind, 'unauthorized', 'kind');
  eq(w.count('/v1/sync'), 2, 'the call and one retry, no loop');
  eq(w.count('/v1/auth/refresh'), 1, 'one refresh');
});

test('a refused refresh ends the sign-in here', async () => {
  const { w, vault, advance } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  w.refreshTokens.clear();
  advance(HOUR);
  let err = null;
  try { await acct.syncRead(0); } catch (e) { err = e; }
  eq(err && err.kind, 'unauthorized', 'surfaced');
  eq(acct.signedIn(), false, 'signed out');
  eq(vault.peek(), null, 'no token kept');
  eq(acct.state().ended, 'session_ended', 'the row can say so');
});

test('the signed-out history is merged once, then only changes are sent', async () => {
  const { w } = fresh();
  Store.addHistory({ id: 'suspense|1948-03-11', title: 'The Visitor', series: 'suspense', url: 'https://a/x.mp3' });
  Store.savePosition('suspense|1948-03-11', 612, 1795);
  Store.toggleFollow({ key: 'suspense', name: 'Suspense' });
  Store.enqueue({ id: 'x-minus-one|1955-04-24', title: 'And the Moon Be Still as Bright', url: 'https://a/y.mp3' });
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  await Sync.run();
  eq(w.count('/v1/sync/merge'), 1, 'merge sent once');
  const m = w.calls.find(x => x.path === '/v1/sync/merge').body;
  eq(m.history.length, 1, 'history'); eq(m.history[0].position, 612, 'position');
  eq(m.follows[0].series_id, 'suspense', 'follows');
  eq(m.queue.items[0], 'x-minus-one|1955-04-24', 'queue');
  eq(w.count('/v1/sync', 'PUT'), 0, 'nothing changed since, nothing PUT');
  eq(acct.state().merge_pending, false, 'merge no longer owed');
  assert(acct.state().last_sync_at, 'last sync recorded');
  Store.savePosition('suspense|1948-03-11', 700, 1795);
  await Sync.run();
  const put = w.calls.filter(x => x.path === '/v1/sync' && x.method === 'PUT');
  eq(put.length, 1, 'one PUT after a change');
  eq(put[0].body.history.length, 1, 'only the changed row');
  eq(put[0].body.follows, undefined, 'no unchanged follows');
  const reads = w.calls.filter(x => x.path === '/v1/sync' && x.method === 'GET').map(x => x.search);
  eq(reads[0], '?since=0', 'first read since 0');
  assert(reads[reads.length - 1] !== '?since=0', 'later reads since the last server_time');
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
test('sign out with Keep: the same account merges everything, another account only what was played after (Decision 099)', async () => {
  for (const other of [false, true]) {
    mem.clear();
    const { w } = fresh();
    await acct.signIn('google', 'id', acct.newNonce());
    await Sync.run();
    Store.addHistory({ id: 'old|1948', title: 'Old', series: 'o', url: 'https://a/o.mp3' });
    await wait(5);
    await Sync.signOut(true);
    await wait(5);
    Store.addHistory({ id: 'new|1949', title: 'New', series: 'n', url: 'https://a/n.mp3' });
    await acct.signIn('google', other ? 'idB' : 'id', acct.newNonce());
    await Sync.run();
    const m = w.calls.filter(x => x.path === '/v1/sync/merge').pop().body;
    const ids = (m.history || []).map(r => r.episode_id).sort();
    eq(JSON.stringify(ids), JSON.stringify(other ? ['new|1949'] : ['new|1949', 'old|1948']), other ? 'another account receives only what was played after the sign-out' : 'the same account receives everything');
  }
});

test('sign out with Clear: history, queue and follows are empty and nothing is marked removed for the account', async () => {
  const { w } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  Store.addHistory({ id: 'a|1948', title: 'A', series: 'a', url: 'https://a/a.mp3' });
  Store.toggleFollow({ key: 'a', name: 'A' });
  Store.enqueue({ id: 'q|1950', title: 'Q', url: 'https://a/q.mp3' });
  await Sync.run();
  const before = w.calls.length;
  await Sync.signOut(false);
  eq(Store.history().length + Store.queue().length + Store.follows().length, 0, 'the device is empty');
  eq(Store.hasPending(), false, 'no removal marker is waiting');
  eq(w.calls.slice(before).filter(x => x.path.startsWith('/v1/sync')).length, 0, 'nothing was sent for the clearing');
});

// MEASURES (feature): the queue on the account is still there after signing in on a device with its own queue
// IF RED (3): stop the release; queued episodes are lost
// SEEN RED: js/sync.js: `Store.yieldQueue(up);` -> ``
test("after the merge the account's queue is taken, even when this device's stamp is the one the Worker kept", async () => {
  const { w } = fresh();
  const real = globalThis.fetch;
  // As the Worker merges (worker/src/sync.js): the account's items, then this device's, at the newer stamp.
  globalThis.fetch = async (u, i = {}) => {
    if (!String(u).includes('/merge')) return real(u, i);
    const r = await real(u, i);
    w.rows.queue = { items: ['a|1', 'b|1', 'c|1'], updated_at: JSON.parse(i.body).queue.updated_at, changed_at: w.serverTime };
    return r;
  };
  Store.enqueue({ id: 'c|1', title: 'C', url: 'https://a/c.mp3' });
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  eq(Store.queue().map(x => x.id).join(), 'a|1,b|1,c|1', 'the account queue survives a newer device queue');
});

// MEASURES (feature): on a shared device, the next person sees their own queue, and never saves over it with the last person's
// IF RED (3): stop the release; a queue is lost and another person's shown
// SEEN RED: js/store.js: `(up.queue ? s.q.at !== up.queue.updated_at : s.q.dirty)` -> `!up.queue || s.q.at !== up.queue.updated_at`
test("a queue another account left behind gives way to the queue of the account signing in", async () => {
  const { w } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  Store.enqueue({ id: 'a|1', title: 'A', url: 'https://a/a.mp3' });
  await Sync.run();
  await wait(5);
  await Sync.signOut(true);
  await wait(5);
  // The next person's own queue, last changed on another device before this one's.
  w.rows.queue = { items: ['b|1'], updated_at: Date.now() - 60000, changed_at: w.serverTime };
  await acct.signIn('google', 'idB', acct.newNonce());
  await Sync.run();
  eq(Store.queue().map(x => x.id).join(), 'b|1', "the account's own queue is shown");
  Store.enqueue({ id: 'c|1', title: 'C', url: 'https://a/c.mp3' });
  await Sync.run();
  eq(w.rows.queue.items.join(), 'b|1,c|1', "the account keeps its queue, without the last person's");
});

// MEASURES (feature): one person's listening never reaches the next account on a shared device
// IF RED (3): stop the release
// SEEN RED: js/sync.js: `await acct.syncMerge(up);` -> `keep(LAST_KEY, null); keep(OUT_KEY, null); await acct.syncMerge(up);`
test('a merge that fails keeps the cut-off, so the retry still sends another account nothing older (Decision 099)', async () => {
  const { w } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  Store.addHistory({ id: 'old|1948', title: 'Old', url: 'https://a/o.mp3' });
  await wait(5);
  await Sync.signOut(true);
  await wait(5);
  await acct.signIn('google', 'idB', acct.newNonce());
  const real = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).includes('/merge') ? Promise.reject(new TypeError('Failed to fetch')) : real(u, i));
  const quiet = console.error; console.error = () => {};
  try { eq(await Sync.run(), false, 'run failed'); } finally { console.error = quiet; }
  globalThis.fetch = real;
  eq(await Sync.run(), true, 'retry');
  const sent = w.calls.filter(x => x.path.startsWith('/v1/sync') && x.body).flatMap(x => x.body.history || []);
  eq(sent.length, 0, 'nothing from the first account reaches the second');
});

// MEASURES (feature): leaving before the first merge went through does not hand the last person's listening on
// IF RED (3): stop the release
// SEEN RED: js/api.js: `last && last !== userId ? '-' : userId` -> `userId`
test('signing out while the merge is still owed sends nothing of the account before, even on signing in again', async () => {
  const { w } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  Store.addHistory({ id: 'old|1948', title: 'Old', url: 'https://a/o.mp3' });
  await wait(5);
  await Sync.signOut(true);
  await wait(5);
  await acct.signIn('google', 'idB', acct.newNonce());
  const real = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).includes('/merge') ? Promise.reject(new TypeError('Failed to fetch')) : real(u, i));
  const quiet = console.error; console.error = () => {};
  try { eq(await Sync.run(), false, 'run failed'); } finally { console.error = quiet; }
  globalThis.fetch = real;
  await Sync.signOut(true);
  await wait(5);
  const before = w.calls.length;
  await acct.signIn('google', 'idB', acct.newNonce());
  await Sync.run();
  const sent = w.calls.slice(before).filter(x => x.path.startsWith('/v1/sync') && x.body).flatMap(x => x.body.history || []);
  eq(sent.length, 0, 'nothing from the first account reaches the second');
});

// MEASURES (feature): an expired sign-in does not hand its history to the next account
// IF RED (3): stop the release
// SEEN RED: js/api.js: `if (notice && signedIn()) leftBy(state().user_id);` -> ``
test('a session that ends by itself is remembered, so the next account gets no older rows', async () => {
  const { w, advance } = fresh();
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  Store.addHistory({ id: 'old|1948', title: 'Old', url: 'https://a/o.mp3' });
  await wait(5);
  for (const v of w.refreshTokens.values()) v.spent = true;
  advance(HOUR + MIN);
  const quiet = console.error; console.error = () => {};
  try { await Sync.run(); } finally { console.error = quiet; }
  eq(acct.signedIn(), false, 'control: the session ended');
  await wait(5);
  const before = w.calls.length;
  await acct.signIn('google', 'idB', acct.newNonce());
  await Sync.run();
  const sent = w.calls.slice(before).filter(x => x.path.startsWith('/v1/sync') && x.body).flatMap(x => x.body.history || []);
  eq(sent.length, 0, "the first account's listening stays behind");
});

// MEASURES (feature): an episode finished on a phone shows as played in the browser and stays played
// IF RED (2): fix before merging
// SEEN RED: js/store.js: `if (p && p.f) return 1;` -> ``
test('a finished flag from another device is shown and goes back unchanged', () => {
  fresh();
  const at = Date.now();
  Store.applyRemote({ history: [{ episode_id: 'e1', position: 0, duration: 1800, finished: true, deleted: false, updated_at: at }] });
  eq(Store.progress('e1'), 1, 'shown as played');
  eq(Store.resumeAt('e1'), 0, 'starts over');
  const row = Store.syncUpload({ all: true }).history.find(r => r.episode_id === 'e1');
  eq(row.finished, true, 'not un-finished for the other devices');
  Store.savePosition('e1', 30, 1800);
  eq(Store.progress('e1') < 1, true, 'control: playing it again is a new listen');
});

test('a failed merge stays owed, and the error is recorded', async () => {
  const { w } = fresh();
  Store.addHistory({ id: 'a|1950-01-01', url: 'u' });
  await acct.signIn('google', 'id', acct.newNonce());
  const real = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).includes('/merge') ? Promise.reject(new TypeError('Failed to fetch')) : real(u, i));
  const quiet = console.error; console.error = () => {};
  try { eq(await Sync.run(), false, 'run failed'); } finally { console.error = quiet; }
  eq(acct.state().merge_pending, true, 'still owed');
  eq(acct.state().last_error.kind, 'error', 'last error');
  globalThis.fetch = real;
  eq(await Sync.run(), true, 'next run');
  eq(acct.state().last_error, null, 'error cleared');
  eq(w.count('/v1/sync/merge'), 1, 'merged once it could');
});

test('last write wins per row, with removal markers', () => {
  fresh();
  Store.addHistory({ id: 'e1', title: 'One', url: 'u1' });
  Store.savePosition('e1', 100, 1000);
  Store.addHistory({ id: 'e2', title: 'Two', url: 'u2' });
  Store.savePosition('e2', 200, 1000);
  Store.addHistory({ id: 'e3', title: 'Three', url: 'u3' });
  Store.toggleFollow({ key: 's1', name: 'S1' });
  Store.toggleFollow({ key: 's2', name: 'S2' });
  Store.enqueue({ id: 'e1', title: 'One', url: 'u1' });
  const now = Date.now();
  const changed = Store.applyRemote({
    history: [
      { episode_id: 'e1', position: 500, duration: 1000, deleted: false, updated_at: now + 5000 },  // newer: wins
      { episode_id: 'e2', position: 900, duration: 1000, deleted: false, updated_at: now - 60000 }, // older: loses
      { episode_id: 'e3', position: 0, deleted: true, updated_at: now + 5000 },                     // marker: removes
      { episode_id: 'e9', position: 42, duration: 1800, deleted: false, updated_at: now + 5000 },   // new: a stub
    ],
    follows: [
      { series_id: 's1', following: false, updated_at: now + 5000 },   // marker: unfollows
      { series_id: 's2', following: false, updated_at: now - 60000 },  // older marker: ignored
      { series_id: 's3', following: true, updated_at: now + 5000 },
    ],
    queue: { items: ['e2'], updated_at: now - 60000 },                 // older queue: loses whole
  });
  eq(changed, 5, 'rows changed');
  eq(Store.position('e1').t, 500, 'newer remote position applied');
  eq(Store.position('e2').t, 200, 'older remote position ignored');
  eq(Store.position('e3'), null, 'removed position');
  assert(!Store.history().some(x => x.id === 'e3'), 'removed from history');
  eq(Store.history().find(x => x.id === 'e1').title, 'One', 'the card is kept');
  eq(Store.position('e9').t, 42, 'new row applied');
  eq(JSON.stringify(Store.stubs().episodes), '["e9"]', 'and waits for its card');
  eq(Store.isFollowing('s1'), false, 'unfollowed by marker');
  eq(Store.isFollowing('s2'), true, 'older marker ignored');
  eq(Store.isFollowing('s3'), true, 'followed');
  eq(Store.queue().map(x => x.id).join(), 'e1', 'older queue ignored');
  eq(Store.hasPending(), true, 'local rows still owed');
  const up = Store.syncUpload();
  assert(!up.history.some(r => r.episode_id === 'e1' || r.episode_id === 'e9'), 'applied rows are not sent back');
  Store.applyRemote({ queue: { items: ['e9', 'e1'], updated_at: Date.now() + 9000 } });
  eq(Store.queue().map(x => x.id).join(), 'e9,e1', 'a newer queue wins whole');
  eq(Store.queue()[1].url, 'u1', 'keeping the cards it knew');
  const tie = Store.applyRemote({ history: [{ episode_id: 'e1', position: 1, duration: 1000, updated_at: now + 5000 }] });
  eq(tie, 0, 'an equal stamp keeps this device');
});

test('clearing history sends a removal marker for every row', () => {
  fresh();
  Store.addHistory({ id: 'e1', url: 'u' });
  Store.savePosition('e2', 30, 100);
  Store.markSynced(Store.syncUpload({ all: true }));
  Store.clearHistory();
  const up = Store.syncUpload();
  eq(up.history.length, 2, 'both rows');
  assert(up.history.every(r => r.deleted === true), 'as markers');
});

test('deleting the account clears the tokens and the account state, only once the Worker agrees', async () => {
  const { w, vault } = fresh();
  Store.addHistory({ id: 'e1', url: 'u' });
  await acct.signIn('google', 'id', acct.newNonce());
  await Sync.run();
  w.deleteFails = true;
  let err = null;
  try { await Sync.deleteAccount({}); } catch (e) { err = e; }
  assert(err, 'a failed deletion is surfaced');
  eq(acct.signedIn(), true, 'control: still signed in after a failed deletion');
  eq(vault.peek() !== null, true, 'control: token kept to try again');
  w.deleteFails = false;
  const r = await Sync.deleteAccount({ appleAuthorizationCode: 'c', appleClientId: 'org.eardrama.web' });
  eq(r.deleted, true, 'deleted');
  const del = w.calls.filter(x => x.method === 'DELETE').pop();
  assert(del.auth, 'with the bearer');
  eq(del.body.apple_authorization_code, 'c', 'the Apple code for revocation');
  eq(vault.peek(), null, 'refresh token gone');
  eq(acct._test.access(), null, 'access token gone');
  eq(acct.state(), null, 'account state gone');
  eq(localStorage.getItem('ed.account'), null, 'and not on disk');
  eq(acct.signedIn(), false, 'signed out');
  eq(Store.hasPending(), true, 'the listening stays here, unsent');
});

// Contract §3.5. Registered last: Store keeps the forwarding it was given for the rest of the page.
test('forwarded ids: stored rows move once, by the newer stamp; synced rows forward as they land', () => {
  fresh();
  const f = API.forwardingOf({ 'jb|1921-03-11': 'jb|1943-11-21', 'jb|old-slug': 'jb|1944-01-02', 'q|old': 'q|new' },
                             ['jb|gone']);
  Store.addHistory({ id: 'jb|1921-03-11', title: 'No. 4', date: '1921-03-11', url: 'https://a/benny.mp3' });
  Store.savePosition('jb|1921-03-11', 600, 1800);
  Store.addHistory({ id: 'jb|1944-01-02', title: 'Kept', url: 'https://a/kept.mp3' });
  Store.savePosition('jb|1944-01-02', 300, 1800);
  const s = JSON.parse(localStorage.getItem('ed.stamps'));
  s.h['jb|old-slug'] = { at: s.h['jb|1944-01-02'].at - 5000, del: 0, dirty: 0 };   // an older row, never uploaded
  localStorage.setItem('ed.stamps', JSON.stringify(s));
  Store.addHistory({ id: 'jb|gone', title: 'Gone', url: 'https://a/gone.mp3' });
  Store.enqueue({ id: 'q|old', title: 'Old', url: 'https://a/q.mp3' });
  Store.enqueue({ id: 'jb|gone', title: 'Gone', url: 'https://a/gone.mp3' });
  Store.enqueue({ id: 'q|new', title: 'New', url: 'https://a/q.mp3' });
  const before = JSON.parse(localStorage.getItem('ed.stamps')).h['jb|1921-03-11'];

  assert(Store.forward(f) > 0, 'something moved');
  eq(Store.position('jb|1943-11-21').t, 600, 'the position moved to the new id');
  eq(Store.position('jb|1921-03-11'), null, 'and left the old one');
  const h = Store.history();
  assert(!h.some(x => x.id === 'jb|1921-03-11'), 'the old id left the history');
  eq(JSON.stringify(Store.stubs().episodes), '["jb|1943-11-21"]', 'the moved row is a stub the catalog draws again');
  const after = JSON.parse(localStorage.getItem('ed.stamps')).h;
  eq(after['jb|1943-11-21'].at, before.at, 'the row keeps its own stamp (a rewrite is not a listen)');
  eq(after['jb|old-slug'], undefined, 'an older moved row is dropped');
  eq(Store.position('jb|1944-01-02').t, 300, 'and the newer row it merged into wins');
  eq(Store.queue().map(x => x.id).join(), 'q|new', 'the queue maps, dedupes, and drops a tombstoned id');
  assert(h.some(x => x.id === 'jb|gone'), 'history keeps a tombstoned id: it is the person\'s record');
  eq(Store.forward(f), 0, 'it migrates once');

  Store.applyRemote({
    history: [{ episode_id: 'jb|1921-03-11', position: 900, duration: 1800, deleted: false, updated_at: Date.now() + 9000 }],
    queue: { items: ['jb|1921-03-11', 'jb|gone', 'jb|1943-11-21'], updated_at: Date.now() + 9000 },
  });
  eq(Store.position('jb|1943-11-21').t, 900, 'another device\'s row for the old id lands on the new one');
  eq(Store.position('jb|1921-03-11'), null, 'never under the old id');
  eq(Store.queue().map(x => x.id).join(), 'jb|1943-11-21', 'a synced queue forwards too');
});

test('forwarded series keys: follows move once, by the newer stamp; synced follows forward as they land', () => {
  fresh();
  const f = API.forwardingOf({}, [], { jbp: 'jb', older: 'suspense', both: 'twin' }, ['folkweave']);
  Store.toggleFollow({ key: 'jbp', name: 'JBP' });
  Store.toggleFollow({ key: 'folkweave', name: 'Folkweave' });
  Store.toggleFollow({ key: 'suspense', name: 'Suspense' });
  Store.toggleFollow({ key: 'twin', name: 'Twin' });
  Store.toggleFollow({ key: 'twin', name: 'Twin' });   // unfollowed, and after `both` below was followed
  const s = JSON.parse(localStorage.getItem('ed.stamps'));
  s.f.older = { at: s.f.suspense.at - 5000, on: 1, dirty: 0 };   // an older follow, never uploaded
  s.f.both = { at: s.f.twin.at - 5000, on: 1, dirty: 1 };
  localStorage.setItem('ed.stamps', JSON.stringify(s));
  localStorage.setItem('ed.follows', JSON.stringify([...Store.follows(), { key: 'older', name: 'Older' },
                                                     { key: 'both', name: 'Both' }]));
  const before = JSON.parse(localStorage.getItem('ed.stamps')).f.jbp;

  assert(Store.forward(f) > 0, 'something moved');
  const keys = Store.follows().map(x => x.key);
  assert(keys.includes('jb') && !keys.includes('jbp'), 'the follow moved to the new key');
  eq(JSON.parse(localStorage.getItem('ed.stamps')).f.jb.at, before.at, 'and keeps its own stamp');
  eq(JSON.parse(localStorage.getItem('ed.stamps')).f.jbp, undefined, 'the old key\'s stamp is gone');
  eq(JSON.stringify(Store.stubs().series), '["jb"]', 'the moved follow is a stub the index draws again');
  eq(keys.filter(k => k === 'suspense').length, 1, 'an older follow merges into the newer one');
  assert(!keys.includes('older'), 'and leaves');
  assert(!keys.includes('twin') && !keys.includes('both'), 'a newer unfollow of the new key wins');
  assert(keys.includes('folkweave'), 'a tombstoned key\'s follow stays: it is the person\'s choice');
  eq(Store.forward(f), 0, 'it migrates once');

  Store.applyRemote({ follows: [{ series_id: 'jbp', following: false, updated_at: Date.now() + 9000 }] });
  assert(!Store.follows().some(x => x.key === 'jb' || x.key === 'jbp'), 'another device\'s row for the old key lands on the new one');
  eq(JSON.parse(localStorage.getItem('ed.stamps')).f.jbp, undefined, 'never under the old key');
});

test('forwardingOf: aliases resolve, tombstones are gone, and a malformed or inherited name forwards nothing', () => {
  const f = API.forwardingOf({ a: 'b' }, []);
  eq(f.resolve('a'), 'b', 'an alias resolves');
  eq(f.resolve('c'), 'c', 'an unknown id is kept (it may be from a newer catalog)');
  eq(f.gone('c'), false, 'and is not gone');
  eq(API.forwardingOf({}, ['t']).resolve('toString'), 'toString', 'an inherited name is not an alias');
  eq(API.forwardingOf({ a: 5 }, []).resolve('a'), 'a', 'only a string target resolves');
  eq(API.forwardingOf({}, ['t']).gone('t'), true, 'a tombstoned id is gone');
  eq(API.forwardingOf(null, null).resolve('a'), 'a', 'a malformed file forwards nothing');
  const sf = API.forwardingOf({}, [], { jbp: 'jb', n: 3 }, ['folkweave']);
  eq(sf.resolveSeries('jbp'), 'jb', 'a series alias resolves');
  eq(sf.resolveSeries('jb'), 'jb', 'an unknown key is kept');
  eq(sf.resolveSeries('n'), 'n', 'only a string target resolves');
  eq(sf.resolveSeries('toString'), 'toString', 'an inherited name is not a series alias');
  eq(sf.seriesGone('folkweave'), true, 'a tombstoned key is gone');
  eq(sf.resolve('jbp'), 'jbp', 'series and episode forwarding are kept apart');
  eq(API.forwardingOf({ a: 'b' }, []).resolveSeries('a'), 'a', 'a catalog before series forwarding forwards no key');
});

test('open plays: an invite and the finished listing are read signed out, with no bearer and no refresh', async () => {
  const { w } = fresh();
  assert(!acct.signedIn(), 'no account');
  const v = await API.plays.openInvite('TOKEN');
  eq(v.title, 'T', 'the invite is read');
  await API.plays.finished({ limit: 5, cursor: '9:ABCDEFGH' });
  await API.plays.finishedOne('P 1');
  eq(w.calls.length, 3, 'three calls and nothing else (no refresh, no sign-in)');
  assert(w.calls.every(c => !c.auth && c.method === 'GET'), 'no bearer on any of them');
  eq(w.calls[0].invite, 'TOKEN', 'the token rides the x-invite header');
  eq(w.calls[0].search, '', 'never the query');
  eq(w.calls[1].search, '?limit=5&cursor=9%3AABCDEFGH', 'the listing pages by cursor');
  eq(w.calls[2].path, '/v1/plays/finished/P%201', 'one finished play');
});

test('open plays: a revoked or expired invite is kind gone, an unknown one is an error, and a placeholder Worker is not configured', async () => {
  fresh();
  const kind = async (fn) => { try { await fn(); return 'none'; } catch (e) { return `${e.kind}/${e.status}/${e.code}`; } };
  eq(await kind(() => API.plays.openInvite('GONE')), 'gone/410/invite_gone', 'revoked');
  eq(await kind(() => API.plays.openInvite('UNKNOWN')), 'error/404/invite_not_found', 'unknown');
  fresh({ worker: 'REPLACE_WITH_WORKER_BASE_URL' });
  eq(await kind(() => API.plays.finished()), 'not_configured/undefined/undefined', 'placeholder');
});

// Registered last: Sync.start keeps the card builder it is given for the rest of the page.
test('hydrate draws every stub, past one batch: a forwarding can leave 200 history rows to draw', async () => {
  fresh();
  const stubs = Array.from({ length: 200 }, (_, i) => ({ id: `s|${String(i).padStart(3, '0')}`, at: 1000 - i }));
  localStorage.setItem('ed.history', JSON.stringify(stubs));
  localStorage.setItem('ed.queue', JSON.stringify([{ id: 'q|1' }, { id: 's|000' }, { id: 'q|none' }]));
  localStorage.setItem('ed.follows', JSON.stringify([{ key: 's', name: null }]));
  const real = { detail: API.episodeDetail, index: API.seriesIndex };
  const asked = [];
  API.episodeDetail = async (id) => {
    asked.push(id);
    return id === 'q|none' ? null : { id, series: id.split('|')[0], title: `T ${id}`, recordings: [{ url: `https://a/${id}.mp3` }] };
  };
  API.seriesIndex = async () => ({ byKey: new Map([['s', { key: 's', name: 'Stubs' }]]) });
  let draws = 0;
  Sync.onChange((k) => { if (k === 'changed') draws++; });
  Sync.start({ card: (d, name) => ({ id: d.id, title: d.title, series: d.series, seriesName: name, url: d.recordings[0].url }) });
  try {
    await Sync.hydrate();
  } finally {
    API.episodeDetail = real.detail; API.seriesIndex = real.index;
  }
  eq(JSON.stringify(Store.stubs().episodes), '["q|none"]', 'every stub with a card is drawn; one the catalog lacks waits');
  eq(Store.history().length, 200, 'no row lost');
  eq(Store.history()[199].title, 'T s|199', 'the last row too');
  eq(Store.history()[0].at, 1000, 'each row keeps its own time');
  eq(asked.length, 202, 'each stub is asked for once');
  eq(Store.follows()[0].name, 'Stubs', 'a series stub is drawn from the index');
  eq(draws, 4, 'drawn as each batch of 60 lands');
});

(async () => {
  let passed = 0; let failed = 0;
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`✓ ${name}`); passed++; } catch (e) { console.error(`✗ FAIL ${name}: ${e.message}`); failed++; }
  }
  console.log(`${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
})();
