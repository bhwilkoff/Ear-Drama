/**
 * Reading together on the web (WEB-DESIGN §4.17, PLAYS-DESIGN §12), against a stubbed Worker.
 *
 *   node js/read.test.js
 *
 * Runs the SHIPPED js/api.js, js/read-core.js and js/read-session.js. ReadCore's port of the
 * protocol is golden-checked against worker/test/read-golden.json (the file every client port
 * reads). The stub Worker answers like worker/src/read-rooms.js and is built from
 * worker/src/read-protocol.js's own functions, so it holds no rule of its own; its fake socket
 * refuses or accepts as a school network might. The casting board's arithmetic (Fill evenly,
 * totals, scene ranges) is checked on a small cast.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const API_SRC = fs.readFileSync(path.join(__dirname, 'api.js'), 'utf8');
const CORE_SRC = fs.readFileSync(path.join(__dirname, 'read-core.js'), 'utf8');
const SESSION_SRC = fs.readFileSync(path.join(__dirname, 'read-session.js'), 'utf8');
const PLAYS_SRCS = ['plays-core.js', 'plays-store.js', 'mic-check.js', 'plays-session.js', 'read-record.js'].map((f) => [f, fs.readFileSync(path.join(__dirname, f), 'utf8')]);
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker', 'test', 'read-golden.json'), 'utf8'));

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg || ''} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}
function ok(v, msg) { if (!v) throw new Error(msg || 'expected true'); }

function coreFrom(src) {
  const ctx = vm.createContext({});
  vm.runInContext(src, ctx, { filename: 'read-core.js' });
  return vm.runInContext('ReadCore', ctx);
}
const C = coreFrom(CORE_SRC);

/* ---- The goldens: every case of a function the client ports ---- */
const PORTED = ['normalizeCode', 'codeFromBytes', 'clockOffset', 'canLead', 'partsOf', 'whoReads', 'nextMine', 'leaderGone',
  'cleanName', 'receiverOf', 'recordRefusal', 'leaderName', 'canRemove',
  'scenePads', 'soundRefusal', 'pressRefusal', 'soundsAfter'];
const norm = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
function goldenFailures(core) {
  const bad = [];
  for (const c of golden.cases) {
    if (PORTED.includes(c.fn)) {
      const got = norm(core[c.fn](...c.args));
      if (JSON.stringify(got) !== JSON.stringify(norm(c.expect))) bad.push(`${c.fn} (${c.note}): got ${JSON.stringify(got)}`);
    } else if (c.fn === 'joinSnapshot') {
      // A snapshot is all a client holds: from it alone the client must land on the server's next line.
      const snap = c.expect;
      const cast = c.args[1];
      const got = norm(core.nextMine(core.roomOf(snap), cast, snap.you, snap.cursor));
      if (JSON.stringify(got) !== JSON.stringify(norm(snap.next_mine))) bad.push(`snapshot next line (${c.note}): got ${JSON.stringify(got)}`);
      const lit = core.mineIndexes(core.roomOf(snap), cast, snap.you);
      if (snap.next_mine && !lit.includes(cast.findIndex((l) => l[0] === snap.next_mine.line))) bad.push(`snapshot lit lines (${c.note})`);
    }
  }
  return bad;
}

test('golden: every ported case in worker/test/read-golden.json (every client port runs these)', () => {
  const bad = goldenFailures(C);
  ok(!bad.length, bad.slice(0, 3).join('\n    '));
});

test('a reading waits for the leader by name, when the snapshot carries one', () => {
  eq(C.waitingFor({ leader_name: 'Ben', members: [], seats: [] }), 'Ben');
  eq(C.waitingFor({ members: [], seats: [] }), null);
});

test('golden: the constants are the protocol\'s', () => {
  for (const k of ['PROTOCOL_VERSION', 'CODE_ALPHABET', 'CODE_LENGTH', 'MAX_MEMBERS', 'MEMBER_GONE_MS', 'LEADER_GONE_MS', 'POLL_MS', 'MODES']) {
    eq(C[k], golden.constants[k], k);
  }
});

test('a reading that ended or never was says which, never "could not be reached"', () => {
  eq(C.refusal('room_ended'), 'This reading has ended.');
  eq(C.refusal('no_such_room'), 'No reading with that code.');
  eq(C.refusal('pair_expired'), 'That code has expired.');
  eq(C.refusal('no_such_pair'), 'No screen shows that code.');
});

test('Record in the room: this device records only its own line at the cursor, once per arming', () => {
  const cast = [['l1', 'directions'], ['l2', 'role:LUCY'], ['l3', 'role:TOM'], ['l4', 'role:LUCY']];
  const snap = { kind: 'adult', mode: 'record', cursor: 'l2', cursor_gen: 1, claims: { 'role:LUCY': 'ann' }, done: [], you: { id: 'ann', role: 'reader', receives: false } };
  ok(C.shouldRecord(snap, cast, null), 'my line at the cursor');
  ok(!C.shouldRecord({ ...snap, mode: 'read' }, cast, null), 'not in a table read');
  ok(!C.shouldRecord({ ...snap, cursor: 'l3' }, cast, null), 'not another part\'s line');
  ok(!C.shouldRecord(snap, cast, 'l2'), 'not twice for one arming');
  ok(!C.shouldRecord({ ...snap, done: ['l2'] }, cast, null), 'not a line already done');
  ok(!C.shouldRecord({ ...snap, you: { ...snap.you, receives: true } }, cast, null), 'the receiving device records only in One microphone');
  eq(C.settleJustDid({ ...snap, done: ['l2'] }, 'l2'), null, 'done: Again may re-arm it');
  eq(C.settleJustDid(snap, 'l2'), 'l2', 'still at the cursor and undone: kept');
  const rows = C.takeRows({ ...snap, done: ['l2'], members: [{ id: 'ann', live: true, name: 'Ann' }] }, cast, new Set(['l4']), (p) => p.startsWith('role:'));
  eq(rows.rows.map((r) => r.state), ['away', 'open', 'recorded']);
  eq(rows.counts.map((c) => [c.holder, c.recorded, c.lines]), [['ann', 1, 2]]);
  eq(C.readerName({ members: [{ id: 'ann', name: 'Ann' }], seats: [] }, { holder: 'ann', members: ['ann'] }), 'Ann');
});

test('a slow poll never rewinds the cursor: an older generation is dropped', () => {
  const a = { type: 'snapshot', code: 'ABC123', generation: 5, server_time: 10 };
  ok(C.newer(null, a));
  ok(!C.newer(a, { ...a, generation: 4, server_time: 20 }), 'older generation');
  ok(C.newer(a, { ...a, generation: 6, server_time: 5 }), 'newer generation');
  ok(C.newer(a, { ...a, code: 'ZZZ999', generation: 1 }), 'another room');
});

test('the leader\'s Next and Back, and Rehearse\'s Again to the scene start', () => {
  const cast = [['a', 'directions'], ['b', 'role:X'], ['c', 'role:Y'], ['d', 'directions'], ['e', 'role:X']];
  eq(C.step(cast, 'b', 1), 'c');
  eq(C.step(cast, 'b', -1), 'a');
  eq(C.step(cast, 'e', 1), null, 'the end');
  eq(C.step(cast, 'a', -1), null, 'the start');
  eq(C.sceneStart(cast, 'e', [0, 3]), 'd');
  eq(C.sceneStart(cast, 'c', [0, 3]), 'a');
  eq(C.nextLine({ line: 'b', in: 3 }), 'Next: you, in 3 lines');
  eq(C.nextLine({ line: 'b', in: 1 }), 'Next: you, in 1 line');
  eq(C.nextLine({ line: 'b', in: 0 }), 'Your line');
  eq(C.nextLine(null), null);
});

/* ---- The casting board ---- */
const CAST = [['l1', 'directions'], ['l2', 'role:A'], ['l3', 'role:B'], ['l4', 'role:A'], ['l5', 'directions'], ['l6', 'role:C'], ['l7', 'role:A'], ['l8', 'role:B']];
const WORDS = [5, 40, 10, 30, 6, 12, 20, 8];
const STARTS = [0, 4];
const SEATS = [{ id: 's1', label: 'Lucy' }, { id: 's2', label: 'Tom' }, { id: 's3', label: 'Ana' }];

test('facts per part: lines, words, scenes, the longest speech', () => {
  const f = Object.fromEntries(C.partFacts(CAST, WORDS, STARTS).map((x) => [x.part, x]));
  eq([f['role:A'].lines, f['role:A'].words, f['role:A'].scenes, f['role:A'].longest], [3, 90, 2, 40]);
  eq([f['role:C'].lines, f['role:C'].words, f['role:C'].scenes], [1, 12, 1]);
});

test('Fill evenly is deterministic, largest part first to the lightest seat, and keeps the casting made', () => {
  const parts = C.partFacts(CAST, WORDS, STARTS).filter((p) => p.part.startsWith('role:'));
  const a = C.fillEvenly(parts, SEATS, [], CAST, WORDS);
  eq(a.map((x) => [x.part, x.seat]), [['role:A', 's1'], ['role:B', 's2'], ['role:C', 's3']]);
  eq(C.fillEvenly(parts, SEATS, [], CAST, WORDS), a, 'the same answer twice');
  const kept = C.fillEvenly(parts, SEATS, [{ part: 'role:A', seat: 's3', from: null, to: null }], CAST, WORDS);
  eq(kept[0], { part: 'role:A', seat: 's3', from: null, to: null }, 'the teacher\'s choice stands');
  eq(kept.slice(1).map((x) => x.seat), ['s1', 's2']);
  const totals = C.seatTotals(CAST, WORDS, a, SEATS);
  eq(totals.map((t) => t.words), [90, 18, 12]);
});

test('names outnumbering parts: the board counts the seats with no line, and Share lines gives each one some (WK-01)', () => {
  const parts = C.partFacts(CAST, WORDS, STARTS).filter((p) => p.part.startsWith('role:'));
  const six = ['s1', 's2', 's3', 's4', 's5', 's6'].map((id) => ({ id, label: id }));
  eq(C.seatsWithoutLines(CAST, WORDS, [], six), [], 'nothing is said before anything is cast');
  const even = C.fillEvenly(parts, six, [], CAST, WORDS);
  eq(C.seatsWithoutLines(CAST, WORDS, even, six), ['s4', 's5', 's6'], 'Fill evenly leaves three names with nothing');
  const shared = C.shareLines(parts, six, [], CAST, WORDS);
  eq(C.seatsWithoutLines(CAST, WORDS, shared, six), [], 'Share lines leaves no one empty');
  eq(C.shareLines(parts, six, [], CAST, WORDS), shared, 'the same answer twice');
  const lines = C.seatTotals(CAST, WORDS, shared, six).reduce((n, t) => n + t.lines, 0);
  eq(lines, 6, 'every speaking line is held by exactly one seat');
  const cover = shared.map((a) => [a.part, a.from, a.to]);
  ok(cover.some(([, f]) => f), 'a part is cut into runs of its lines');
  const keep = C.shareLines(parts, six, [{ part: 'role:A', seat: 's6', from: null, to: null }], CAST, WORDS);
  ok(C.seatTotals(CAST, WORDS, keep, six).find((t) => t.seat === 's6').lines > 0, 'the teacher\'s own casting still holds a line');
  const more = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((id) => ({ id, label: id }));
  eq(C.seatsWithoutLines(CAST, WORDS, C.shareLines(parts, more, [], CAST, WORDS), more).length, 2, 'six speaking lines, eight names: two are still named, never hidden');
});

test('Split by scene: a part\'s ranges at scene boundaries, and a range counts only its lines', () => {
  const r = C.sceneRanges(CAST, 'role:A', STARTS);
  eq(r.map((x) => [x.from, x.to, x.lines]), [['l2', 'l4', 2], ['l7', 'l7', 1]]);
  const split = [{ part: 'role:A', seat: 's1', from: 'l2', to: 'l4' }, { part: 'role:A', seat: 's2', from: 'l7', to: 'l7' }];
  eq(C.seatTotals(CAST, WORDS, split, SEATS).map((t) => t.lines), [2, 1, 0]);
  eq(C.toWire(split)[0], { part: 'role:A', seat: 's1', from: 'l2', to: 'l4' });
  eq(C.toWire([{ part: 'role:B', seat: 's3', from: null, to: null }])[0], { part: 'role:B', seat: 's3' }, 'a whole part carries no range');
});

/* ---- The session against a stub Worker built from read-protocol.js ---- */
function world() {
  const w = { t: 1763500000000, timers: [], seq: 0 };
  w.now = () => w.t;
  w.timers_ = {
    setTimeout: (fn, ms) => { const id = ++w.seq; w.timers.push({ id, at: w.t + Math.max(0, ms || 0), fn }); return id; },
    clearTimeout: (id) => { w.timers = w.timers.filter((x) => x.id !== id); },
  };
  const flush = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  w.flush = flush;
  w.advance = async (ms) => {
    const end = w.t + ms;
    for (;;) {
      await flush();
      w.timers.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = w.timers[0];
      if (!next || next.at > end) break;
      w.t = next.at;
      w.timers.shift();
      next.fn();
    }
    w.t = end;
    await flush();
  };
  return w;
}

function stubWorker(P, w) {
  const s = { rooms: new Map(), calls: [], sockets: [], blockSockets: false, urls: [], n: 0 };
  const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
  const problem = (status, error, detail) => json(status, { error, detail });
  const cast = [['l1', 'directions'], ['l2', 'role:LUCY'], ['l3', 'role:TOM'], ['l4', 'role:LUCY'], ['l5', 'role:TOM']];
  const member = (role) => { s.n++; return { id: `m${s.n}`, key: `key-${s.n}`, role, seat: null, joined_at: w.now(), seen_at: w.now() }; };
  const snap = (room, id) => P.joinSnapshot(room.room, cast, room.members, id, w.now());
  function broadcast(room) {
    for (const ws of s.sockets) {
      if (ws.room !== room || !ws.member || ws.readyState !== 1) continue;
      if (room.members.some((m) => m.id === ws.member)) ws.deliver(snap(room, ws.member));
      else { ws.member = null; ws.deliver({ type: 'error', error: 'not_a_member' }); }
    }
    for (const p of (room.parked || []).slice()) p.answer();
  }
  function apply(room, id, msg) {
    const r = P.applyMessage({ room: room.room, cast, members: room.members }, id, msg, w.now());
    if (r.error) return r;
    room.room = r.room; room.members = r.members;
    if (r.changed) broadcast(room);
    return r;
  }
  s.cast = cast;
  s.fetch = async (url, init = {}) => {
    const u = new URL(url);
    s.urls.push(u.pathname + u.search);
    const method = init.method || 'GET';
    const raw = init.body && typeof init.body !== 'string';
    const body = init.body && !raw ? JSON.parse(init.body) : null;
    const key = (init.headers || {})['x-read-key'];
    s.calls.push({ method, path: u.pathname, key });
    const tk = /^\/v1\/read\/([^/]+)\/takes\/(.+)$/.exec(u.pathname);
    if (tk) {
      const room = s.rooms.get(P.normalizeCode(tk[1]));
      if (!room) return problem(404, 'no_such_room');
      const id = room.keys.get(key);
      if (!id) return problem(403, 'not_a_member');
      const me = room.members.find((x) => x.id === id);
      room.inbox = room.inbox || { waiting: [], seen: -Infinity };
      if (tk[2] === 'inbox') {
        if (P.receiverOf(room.room) !== id) return problem(403, 'receivers_only');
        room.inbox.seen = w.now();
        return new Promise((resolve) => {
          const waiter = { resolve };
          room.inbox.waiting.push(waiter);
          w.timers_.setTimeout(() => {
            if (!room.inbox.waiting.includes(waiter)) return;
            room.inbox.waiting = room.inbox.waiting.filter((x) => x !== waiter);
            room.inbox.seen = w.now();
            resolve({ ok: true, status: 204, headers: { get: () => null }, json: async () => null });
          }, 25000);
        });
      }
      const meta = JSON.parse(init.headers['x-take']);
      const refusal = P.recordRefusal(room.room, cast, me, meta.lineID);
      if (refusal) return problem(refusal === 'not_your_line' || refusal === 'readers_only' ? 403 : 409, refusal);
      if (s.offline) throw new TypeError('Failed to fetch');
      // As take-relay.js: a sender waits for the next pickup while the receiver was there in the last 10 s.
      let waiter = room.inbox.waiting.shift();
      if (!waiter && w.now() - room.inbox.seen <= 10000) {
        for (let i = 0; i < 1000 && !waiter; i++) { await new Promise((r) => w.timers_.setTimeout(r, 10)); waiter = room.inbox.waiting.shift(); }
      }
      if (!waiter) return problem(409, 'nobody_receiving');
      const bytes = init.body;
      const fields = { id: decodeURIComponent(tk[2]), lineID: meta.lineID, part: cast.find((l) => l[0] === meta.lineID)[1], frames: meta.frames, sampleRate: meta.sampleRate, capture: 'room', seat: me.seat, member: id };
      s.takes = (s.takes || []).concat([fields]);
      waiter.resolve({ ok: true, status: 200, headers: { get: (h) => (h === 'x-take' ? JSON.stringify(fields) : null) }, arrayBuffer: async () => bytes, json: async () => null });
      return json(201, { ...fields, delivered: true });
    }
    if (u.pathname === '/v1/read') {
      const code = 'ABC123';
      const m = member('reader');
      const klass = body.kind === 'class' ? { kind: 'class', class_id: body.class_id, seats: body.seats, assignments: body.assignments } : { kind: 'adult' };
      const made = P.newRoom({ code, ...klass, script_id: body.script_id, script_revision: body.script_revision }, cast, m.id, w.now());
      const room = { room: made.room, members: [m], keys: new Map([[m.key, m.id]]), pollOnly: !!s.pollOnly };
      s.rooms.set(code, room);
      return json(200, { ...snap(room, m.id), member_key: m.key, transport: room.pollOnly ? 'poll' : 'socket' });
    }
    const m = /^\/v1\/read\/([^/]+)(?:\/(join|send))?$/.exec(u.pathname);
    const room = m && s.rooms.get(P.normalizeCode(m[1]));
    if (!room) return problem(404, 'no_such_room');
    if (m[2] === 'join') {
      const refusal = P.joinRefusal(room.room, room.members, body, w.now());
      if (refusal) return problem(409, refusal);
      const me = { ...member(body.role || 'reader'), seat: body.seat || null, name: P.cleanName(room.room, body.name) || null };
      room.members.push(me); room.keys.set(me.key, me.id);
      room.room = { ...room.room, generation: room.room.generation + 1 };
      broadcast(room);
      return json(200, { ...snap(room, me.id), member_key: me.key, transport: room.pollOnly ? 'poll' : 'socket' });
    }
    const id = room.keys.get(key);
    if (!id || !room.members.some((x) => x.id === id)) return problem(403, 'not_a_member');
    room.members = room.members.map((x) => (x.id === id ? { ...x, seen_at: w.now() } : x));
    if (m[2] === 'send') {
      const r = apply(room, id, body);
      if (r.error) return problem(r.error === 'stale' ? 409 : 403, r.error, r.detail);
      if (!room.members.some((x) => x.id === id)) return json(200, { left: true });
      return json(200, r.reply ? { ...snap(room, id), reply: r.reply } : snap(room, id));
    }
    // As read-rooms.js: a poll at the room's generation waits for a change, or 20 s.
    const gen = u.searchParams.get('gen');
    if (gen !== null && Number(gen) >= room.room.generation) {
      const since = w.now();
      room.parked = room.parked || [];
      return new Promise((resolve) => {
        const p = {};
        p.answer = () => {
          if (!room.parked.includes(p)) return;
          room.parked = room.parked.filter((x) => x !== p);
          w.timers_.clearTimeout(p.timer);
          if (!room.members.some((x) => x.id === id)) return resolve(problem(403, 'not_a_member'));
          resolve(json(200, { ...snap(room, id), held_ms: w.now() - since }));
        };
        p.timer = w.timers_.setTimeout(p.answer, 20000);
        room.parked.push(p);
      });
    }
    return json(200, snap(room, id));
  };
  s.WebSocket = class {
    constructor(url) {
      this.url = url; this.readyState = 0; this.sent = []; this.member = null;
      s.urls.push(url);
      const code = /\/v1\/read\/([^/]+)\/socket$/.exec(new URL(url).pathname)[1];
      this.room = s.rooms.get(code);
      s.sockets.push(this);
      w.timers_.setTimeout(() => {
        if (s.blockSockets || !this.room || this.room.pollOnly) { this.readyState = 3; if (this.onclose) this.onclose({}); return; }
        this.readyState = 1; if (this.onopen) this.onopen({});
      }, 50);
    }
    deliver(msg) { w.timers_.setTimeout(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(msg) }); }, 5); }
    send(data) {
      const msg = JSON.parse(data);
      this.sent.push(msg);
      if (!this.member) {
        if (msg.type !== 'hello') { this.deliver({ type: 'error', error: 'hello_first' }); return; }
        const id = this.room.keys.get(msg.key);
        if (!id) { this.deliver({ type: 'error', error: 'not_a_member' }); return; }
        this.member = id;
        this.deliver(snap(this.room, id));
        return;
      }
      const r = apply(this.room, this.member, msg);
      if (r.error) this.deliver({ type: 'error', error: r.error, detail: r.detail });
      else if (r.reply) this.deliver(r.reply);
    }
    close() { this.readyState = 3; }
    drop() { this.readyState = 3; if (this.onclose) this.onclose({}); }
  };
  return s;
}

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function client(w, server, storage = memStorage()) {
  const ctx = vm.createContext({
    console, URL, URLSearchParams, JSON, Promise, Map, Set, Error, encodeURIComponent, decodeURIComponent, setImmediate,
    crypto: globalThis.crypto, TextEncoder, TextDecoder, Float32Array, Int32Array, Uint8Array, DataView, ArrayBuffer, Blob, Math, Date,
    CONFIG: { worker: 'https://api.test' },
    AbortSignal: { timeout: () => undefined },
    fetch: (url, init) => server.fetch(url, init),
    WebSocket: server.WebSocket,
    location: { search: '', hostname: 'localhost' },
    navigator: { onLine: true },
  });
  vm.runInContext(API_SRC, ctx, { filename: 'api.js' });
  vm.runInContext(CORE_SRC, ctx, { filename: 'read-core.js' });
  vm.runInContext(SESSION_SRC, ctx, { filename: 'read-session.js' });
  const api = vm.runInContext('API', ctx);
  api.read._test.clock(w.now);
  const session = vm.runInContext('ReadSession', ctx).make({ api, core: vm.runInContext('ReadCore', ctx), timers: w.timers_, now: w.now, storage });
  for (const [f, src] of PLAYS_SRCS) vm.runInContext(src, ctx, { filename: f });
  return { api, session, storage, ctx };
}

/* ---- Record in the room: the shipped ReadRecord and RecordingSession over a stub microphone ---- */
const zeros = (n) => new Float32Array(n);
function tone(seconds, rate = 48000) {
  const out = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < out.length; i++) out[i] = 0.3 * Math.sin(2 * Math.PI * 160 * (i / rate));
  return out;
}
function joinF(...parts) { const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; }
/** The stub microphone door: plays nothing; the first capture is room tone, every later one a short line then silence. */
function stubMicrophone(log) {
  let captures = 0;
  let captured = zeros(0);
  return {
    sampleRate: 48000, capture: 'direct',
    async start() { log.opened += 1; }, stop() {},
    beginCapture(onChunk) {
      captures += 1;
      captured = captures === 1 ? Float32Array.from({ length: 48000 }, () => (Math.random() - 0.5) * 0.001) : joinF(zeros(9600), tone(0.6), zeros(60000));
      if (captures > 1) log.takes += 1;
      for (let i = 0; i < captured.length; i += 960) onChunk(captured.subarray(i, Math.min(i + 960, captured.length)));
    },
    endCapture() { const c = captured; captured = zeros(0); return { samples: c, sampleRate: 48000 }; },
    startMeter() {}, stopMeter() { return 0; }, async playTake() { log.played += 1; }, stopPlayback() {},
    async toTakeRate(c) { return c; },
  };
}
const RSCRIPT = {
  id: 'gut-1', revision: 'r1', kind: 'radio', title: 'Fixture', authors: [], source: { name: 'Fixture', url: 'https://example.org' },
  rights: { bucket: 'script_source_cleared', evidence: [] },
  lines: [
    { id: 'l1', kind: 'direction', source: '(A room.)' },
    { id: 'l2', kind: 'speech', role: 'LUCY', parts: [{ say: 'Hello.' }] },
    { id: 'l3', kind: 'speech', role: 'TOM', parts: [{ say: 'Hi.' }] },
    { id: 'l4', kind: 'speech', role: 'LUCY', parts: [{ say: 'Bye.' }] },
    { id: 'l5', kind: 'speech', role: 'TOM', parts: [{ say: 'So long.' }] },
  ],
  roles: [{ name: 'LUCY', lines: 2, words: 2 }, { name: 'TOM', lines: 2, words: 3 }],
};
/** A microphone check that hears a quiet second, then a voice, and is answered at once (the room has no headphones question). */
function answeredCheck(ctx) {
  const k = vm.runInContext('MicCheck', ctx).create();
  const run = k.run;
  k.run = (audio, o) => {
    const done = run(audio, o);
    k.hear(Float32Array.from({ length: 57600 }, (_, i) => (i < 48000 ? 0.0002 : 0.2) * Math.sin(i / 20)));
    k.answer(null);
    return done;
  };
  return k;
}
async function recorder(w, c, log, script = RSCRIPT) {
  const store = c.ctx.PlayStore ? c.ctx.PlayStore.open(c.ctx.PlayStore.memoryBackend()) : vm.runInContext('PlayStore.open(PlayStore.memoryBackend())', c.ctx);
  await store.load();
  const RS = vm.runInContext('RecordingSession', c.ctx);
  const RR = vm.runInContext('ReadRecord', c.ctx);
  const cast = script.lines.map((l) => [l.id, l.kind === 'speech' ? `role:${l.role}` : l.kind === 'direction' ? 'directions' : 'sound']);
  const rr = RR.make({
    api: c.api, store, session: c.session, script, cast, timers: w.timers_, diag: (line) => { (log.diag = log.diag || []).push(line); },
    engine: (o) => RS.create({ ...o, check: answeredCheck(c.ctx), audio: stubMicrophone(log), voice: { available: () => true, speak: async () => { log.spoke += 1; return true; }, cancel() {} }, sleep: async () => {} }),
  });
  return { rr, store };
}

/* ---- The Sound seat (PLAYS-DESIGN §12.2) ---- */
const SOUND_SRC = fs.readFileSync(path.join(__dirname, 'read-sound.js'), 'utf8');
/** The SHIPPED js/read-sound.js against a pack and a player that only note what they are asked. */
function screenRig(src = SOUND_SRC) {
  const log = [];
  const ctx = vm.createContext({ console, Promise, Map, PlaysCore: {}, SoundCore: {}, PlayStore: { memoryBackend: () => ({}) }, ReadCore: C,
    SoundStore: {
      create: () => ({ loadPack: async () => {}, cue: (id) => ({ id, loop: id === 'rain', kind: 'effect' }), fetchCue: async (c) => { log.push(`fetch ${c.id}`); return true; }, cueSamples: async (c) => c.id }),
      player: () => ({ blocked: () => false, warm() {}, stopAll: (ms) => log.push(`stop ${ms}`), play: async (data, o) => { log.push(`play ${data}${o.loop ? ' looping' : ''}`); return { stop() {} }; } }),
    } });
  vm.runInContext(src, ctx, { filename: 'read-sound.js' });
  const screen = vm.runInContext('ReadSound', ctx).screen({ el: () => ({ hidden: true }), muted: true });
  return { screen, log, settle: () => new Promise((r) => setTimeout(r, 0)) };
}

// MEASURES (feature): the shared screen fetches a scene's pads, plays each press once, fades on Stop, and plays nothing pressed before it joined
// IF RED (2): hold the merge; the room would hear nothing, or hear a press twice
// SEEN RED: js/read-sound.js: `seen = h.n;` -> `void 0;`
test('the screen plays each press once, fades on Stop, and nothing from before it joined', async () => {
  const { screen, log, settle } = screenRig();
  const snap = (heard, mode = 'read') => ({ mode, pads: ['door', 'rain'], heard });
  screen.paint(snap([{ n: 1, cue: 'door' }]));
  await settle();
  eq(log, ['fetch door', 'fetch rain'], 'a late screen fetches and plays nothing');
  log.length = 0;
  screen.paint(snap([{ n: 1, cue: 'door' }, { n: 2, cue: 'rain' }]));
  await settle();
  screen.paint(snap([{ n: 2, cue: 'rain' }]));
  await settle();
  eq(log, ['play rain looping'], 'one press, one sound');
  log.length = 0;
  screen.paint(snap([{ n: 2, cue: 'rain' }, { n: 3, cue: null }]));
  eq(log, ['stop 500'], 'Stop fades');
  log.length = 0;
  screen.paint(snap([{ n: 4, cue: 'door' }], 'record'));
  await settle();
  eq(log, ['stop 0'], 'nothing sounds while the room records');
});

// MEASURES (feature): Sound is offered to a reader in Table read and Rehearse, never in Record, never while another reader holds it, and knows when no screen is there
// IF RED (2): hold the merge; pads would press into a take, or two readers would think they hold them
// SEEN RED: js/read-core.js: `return { mine, screen: screenHere(members, 0) };` -> `return { mine, screen: true };`
test('Sound is offered only where it can be taken, and knows whether a screen is there', () => {
  const snap = (over = {}) => ({ kind: 'adult', mode: 'read', you: { id: 'ann', role: 'reader' },
    members: [{ id: 'ann', role: 'reader', live: true }, { id: 'bob', role: 'reader', live: true }], ...over });
  eq(C.soundState(snap()), { mine: false, screen: false }, 'free, no screen');
  eq(C.soundState(snap({ sound_by: 'bob' })), null, 'held by another');
  eq(C.soundState(snap({ mode: 'record', sound_by: 'ann' })), null, 'never in Record');
  eq(C.soundState(snap({ sound_by: 'ann', members: [{ id: 'ann', role: 'reader', live: true }, { id: 'tv', role: 'screen', live: true }] })), { mine: true, screen: true }, 'mine, with a screen');
});

async function main() {
  const P = await import(pathToFileURL(path.join(ROOT, 'worker', 'src', 'read-protocol.js')).href);
  const body = { script_id: 'gut-1', script_revision: 'r1', cast: [] };

  // MEASURES (feature): a table read's elapsed time against the play's, from the first line turned, gone when the mode changes; a tapped note joined to typed words
  // IF RED (2): hold the merge; the room would show a wrong time, or a teacher's note would lose a word
  // SEEN RED: worker/src/read-protocol.js: `room.mode === "read" && !room.read_at` -> `!room.read_at`
  test('table read time and one-tap notes (PLAYS-DESIGN §12.3, §12.4)', () => {
    const cast = [['l1', 'role:A'], ['l2', 'role:B'], ['l3', 'role:A']];
    const room = { mode: 'read', leader: 'm', cursor: 'l1', cursor_gen: 0, generation: 1 };
    const first = P.applyCursor(room, cast, 'm', { line: 'l2', base: 0 }, 1000).room;
    eq(first.read_at, 1000, 'the first turn stamps it');
    eq(P.applyCursor(first, cast, 'm', { line: 'l3', base: 1 }, 5000).room.read_at, 1000, 'later turns keep it');
    eq(P.applyCursor({ ...room, mode: 'rehearse' }, cast, 'm', { line: 'l2', base: 0 }, 1000).room.read_at, undefined, 'a rehearsal is not timed');
    const world = { room: { ...first, claims: {}, seats: [], assignments: [], done: [] }, cast, members: [{ id: 'm', role: 'reader', seen_at: 1000 }] };
    const gone = P.applyMessage(world, 'm', { type: 'mode', mode: 'rehearse' }, 6000).room;
    eq(JSON.parse(JSON.stringify(gone)).read_at, undefined, 'a change of mode drops it');
    eq(C.tableTime(null, 9000, 30), null, 'nothing before the first turn');
    eq(C.tableTime(1000, 1000 + 760000, 30), '12:40 of about 30 min');
    eq(C.tableTime(1000, 1000 + 3600000, 30), '60:00 of about 30 min', 'no "over"');
    eq(C.addNote('', 'Slower'), 'Slower');
    eq(C.addNote('Slower', 'Closer'), 'Slower. Closer');
    eq(C.addNote('Too loud! ', 'Once more'), 'Too loud! Once more');
    eq(C.addNote('x'.repeat(499), 'Louder'), 'x'.repeat(499), 'no room');
    eq((C.addNote('', 'Slower') + ' on the last line').trim(), 'Slower on the last line', 'typing after the chip sends both');
    eq(C.NOTE_WORDS, ['Slower', 'Faster', 'Louder', 'Softer', 'Closer', 'Farther', 'Once more']);
  });

  test('the socket: the key goes in a first hello message, never in a URL, and the leader\'s Next reaches a reader', async () => {
    const w = world();
    const server = stubWorker(P, w);
    const lead = client(w, server);
    await lead.session.open(body);
    const reader = client(w, server);
    await reader.session.join('abc-123');
    await w.advance(200);
    eq(lead.session.state().transport, 'socket');
    eq(reader.session.state().transport, 'socket');
    const ws = server.sockets.find((x) => x.member);
    eq(ws.sent[0].type, 'hello');
    ok(ws.sent[0].key.startsWith('key-'), 'the hello carries the key');
    ok(!server.urls.some((u) => /key-/.test(u)), 'no URL holds a key');
    await lead.session.send({ type: 'cursor', line: 'l2', base: 0 });
    await w.advance(50);
    eq(reader.session.state().snap.cursor, 'l2', 'the reader follows');
    eq(reader.session.state().snap.cursor_gen, 1);
  });

  test('a network that blocks sockets falls back to polling the same room with the same messages', async () => {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    await lead.session.open(body);
    const reader = client(w, server);
    await reader.session.join('ABC123');
    await w.advance(300);
    eq(reader.session.state().transport, 'poll');
    eq(lead.session.state().transport, 'poll');
    await lead.session.send({ type: 'cursor', line: 'l3', base: 0 });
    eq(lead.session.state().snap.cursor, 'l3', 'the HTTP answer is the snapshot');
    await w.advance(1100);
    eq(reader.session.state().snap.cursor, 'l3', 'the reader\'s poll brings the move');
    ok(server.calls.some((c) => c.method === 'GET' && c.key), 'polled with the key in its header');
  });

  // 2026-11-23 free-tier audit: a poll every second plus a ping every ten seconds was ~66
  // requests a minute per member; a class of 30 used up the shared account in under an hour.
  test('polling is a long poll: a quiet room costs at most 4 polls a minute and no pings', async () => {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    await lead.session.open(body);
    await w.advance(300);
    eq(lead.session.state().transport, 'poll');
    const before = server.calls.length;
    await w.advance(60000);
    const after = server.calls.slice(before);
    const polls = after.filter((c) => c.method === 'GET' && c.path === '/v1/read/ABC123').length;
    const posts = after.filter((c) => c.method === 'POST').length;
    ok(polls <= 4, `polls in 60 s: ${polls}`);
    eq(posts, 0, 'no HTTP ping while polling');
    const last = lead.api.read.samples().slice(-1)[0];
    ok(last && last.t1 - last.t0 < 1000, 'a held poll is a clock sample with the wait taken out');
    const reader = client(w, server);
    await reader.session.join('ABC123');
    await w.advance(300);
    await lead.session.send({ type: 'cursor', line: 'l3', base: 0 });
    await w.advance(50);
    eq(reader.session.state().snap.cursor, 'l3', 'the parked poll brings the move at once');
    eq(reader.session.state().slow, false, 'time spent waiting is not a slow connection');
  });

  // App Store 1.2, PLAYS-DESIGN §12.13.
  for (const blocked of [false, true]) {
    test(`over ${blocked ? 'polling' : 'the socket'}: the leader removes a reader, whose device stops; leaving tells the room`, async () => {
      const w = world();
      const server = stubWorker(P, w);
      server.blockSockets = blocked;
      const lead = client(w, server);
      const ann = client(w, server);
      const bob = client(w, server);
      await lead.session.open(body);
      await ann.session.join('ABC123', { name: 'Ann' });
      await bob.session.join('ABC123', {});
      await w.advance(300);
      eq(C.removable(ann.session.state().snap), [], 'a reader may remove nobody');
      const rows = C.removable(lead.session.state().snap);
      eq(rows.map((r) => r.label), ['Ann', 'A reader']);
      await ann.session.send({ type: 'claim', part: 'role:LUCY' });
      await lead.session.send({ type: 'remove', member: rows[0].id });
      await w.advance(1500);
      eq([ann.session.state().ended, ann.session.state().key], ['not_a_member', null], 'the removed device is out and keeps no key');
      eq(ann.storage.getItem('ed.read'), null);
      const calls = server.calls.length;
      await w.advance(60000);
      ok(!server.calls.slice(calls).some((c) => c.key === 'key-2'), 'it asks nothing more');
      const s = lead.session.state().snap;
      eq([s.locked, s.claims, s.members.length], [true, {}, 2]);
      bob.session.leave();
      await w.advance(1500);
      eq(lead.session.state().snap.members.length, 1, 'a leaver is gone at once, not after 2 minutes');
      eq(C.refusal('not_a_member'), 'You are no longer in this reading.');
    });
  }

  test('in a class only the teacher may remove, and a name is its seat', () => {
    const base = { kind: 'class', members: [{ id: 't', role: 'reader', seat: null, name: null, live: true }, { id: 'd1', role: 'reader', seat: 's1', name: null, live: false }, { id: 'tv', role: 'screen', seat: null, name: null, live: true }], seats: [{ id: 's1', label: 'Lucy' }] };
    eq(C.removable({ ...base, you: { id: 't', owner: true, leads: false } }).map((r) => [r.label, r.live]), [['Lucy', false], ['A screen', true]]);
    eq(C.removable({ ...base, you: { id: 'd1', owner: false, leads: true } }), [], 'a student who leads removes nobody');
  });

  test('a dropped socket keeps following by polling, then the socket comes back', async () => {
    const w = world();
    const server = stubWorker(P, w);
    const lead = client(w, server);
    await lead.session.open(body);
    await w.advance(200);
    eq(lead.session.state().transport, 'socket');
    server.sockets[0].drop();
    await w.advance(10);
    eq(lead.session.state().transport, 'poll');
    await w.advance(2500);
    eq(lead.session.state().transport, 'socket', 'the socket again after the retry');
  });

  test('a stale move is refused and the device resyncs from the snapshot', async () => {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    await lead.session.open(body);
    await lead.session.send({ type: 'cursor', line: 'l2', base: 0 });
    let code = null;
    try { await lead.session.send({ type: 'cursor', line: 'l4', base: 0 }); } catch (e) { code = e.code; }
    eq(code, 'stale');
    await w.flush();
    eq(lead.session.state().snap.cursor, 'l2', 'the room did not jump');
  });

  test('a reload resumes with this tab\'s key and lands at the cursor', async () => {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    await lead.session.open(body);
    await lead.session.send({ type: 'cursor', line: 'l4', base: 0 });
    const again = client(w, server, lead.storage);
    eq(await again.session.resume('ABC123'), true);
    eq(again.session.state().snap.cursor, 'l4');
    eq(await client(w, server).session.resume('ABC123'), false, 'another tab holds no key');
  });

  test('every answer is a clock sample, and a ping\'s pong adds one (T4\'s delay measurement)', async () => {
    const w = world();
    const server = stubWorker(P, w);
    const lead = client(w, server);
    await lead.session.open(body);
    const n = lead.api.read.samples().length;
    ok(n >= 1, 'create was a sample');
    await w.advance(10500);
    ok(lead.api.read.samples().length > n, 'a ping added a sample');
  });

  test('an ended room ends here and forgets the key', async () => {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    await lead.session.open(body);
    await lead.session.send({ type: 'end' });
    await w.flush();
    eq(lead.session.state().ended, 'room_ended');
    eq(lead.storage.getItem('ed.read'), null);
  });

  async function recordingRoom() {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    await lead.session.open(body);
    const ann = client(w, server);
    await ann.session.join('ABC123', { name: 'Ann' });
    await ann.session.send({ type: 'claim', part: 'role:LUCY' });
    await lead.session.send({ type: 'mode', mode: 'record' });
    const leadLog = { opened: 0, takes: 0, played: 0, spoke: 0 };
    const annLog = { opened: 0, takes: 0, played: 0, spoke: 0 };
    const L = await recorder(w, lead, leadLog);
    const A = await recorder(w, ann, annLog);
    return { w, server, lead, ann, L, A, leadLog, annLog };
  }

  test('Record in the room: the holder\'s device records its line, the take passes to the leader, and the cursor moves on', async () => {
    const { w, server, lead, ann, L, A, leadLog, annLog } = await recordingRoom();
    L.rr.onSnapshot();
    await w.advance(1500);
    await A.rr.arm();
    eq(annLog.opened, 1, 'one tap opened the microphone');
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    await w.flush();
    eq(annLog.takes, 2, 'Ann\'s device recorded line 2, then her next line 4 when the cursor reached it');
    eq(leadLog.opened, 0, 'the leader\'s device opened no microphone');
    eq(annLog.diag, ['l2', 'l4'], 'the diag hook names each line the microphone is opened for (T7b)');
    eq(leadLog.diag || [], [], 'and the leader\'s device names none');
    eq(annLog.played + annLog.spoke, 0, 'no device played a sound during the take');
    const lp = L.rr.production();
    ok(lp && lp.chosen.l2, 'the take reached the leader\'s device');
    eq(lp.takes[0].member, ann.session.state().snap.you.id, 'credited to the reader who recorded it');
    eq(lp.takes[0].capture, 'room');
    eq(A.rr.state().outbox.length, 0, 'nothing waits on Ann\'s device');
    await w.advance(1500);
    const snap = lead.session.state().snap;
    ok(snap.done.includes('l2'), 'the line is done');
    ok(snap.done.includes('l4'), 'line 4 too, the cursor having skipped the open line 3');
    eq(snap.cursor, 'l4', 'nothing held after line 4: the cursor stays');
    eq(server.takes.map((t) => t.lineID), ['l2', 'l4']);
    eq(snap.members.find((m) => m.id === ann.session.state().snap.you.id).name, 'Ann', 'the name she gave travels');
    L.rr.detach(); A.rr.detach();
  });

  // ROUND3-LOOP tick 29: "Open: class-room takes did not end on silence (adult rooms did)." The same reader, the same
  // microphone, in an adult room (a claimed part) and a class room (a seat's assignment): the take ends on its own
  // silence in both, no Stop pressed, and the line is done.
  async function roomOfKind(kind) {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    const reader = client(w, server);
    if (kind === 'class') {
      // The stub Worker takes no sign-in: the teacher's signed-in create goes the anonymous way to it.
      lead.api.account.call = (method, p, b) => lead.api.account.anon(method, p, { body: b });
      await lead.session.open({ ...body, kind: 'class', class_id: 'c1', seats: [{ id: 's1', label: 'Ann' }], assignments: [{ part: 'role:LUCY', seat: 's1' }] });
      await reader.session.join('ABC123', { seat: 's1', seat_key: 'sk-1' });
    } else {
      await lead.session.open(body);
      await reader.session.join('ABC123', { name: 'Ann' });
      await reader.session.send({ type: 'claim', part: 'role:LUCY' });
    }
    await lead.session.send({ type: 'mode', mode: 'record' });
    const leadLog = { opened: 0, takes: 0, played: 0, spoke: 0 };
    const log = { opened: 0, takes: 0, played: 0, spoke: 0 };
    const L = await recorder(w, lead, leadLog);
    const R = await recorder(w, reader, log);
    L.rr.onSnapshot();
    await w.advance(1500);
    await R.rr.arm();
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    await w.flush();
    await w.advance(1500);
    const out = { kind: lead.session.state().snap.kind, opened: log.diag || [], recording: R.rr.state().recording,
                  done: lead.session.state().snap.done, kept: Object.keys((R.rr.production() || { chosen: {} }).chosen),
                  arrived: Object.keys((L.rr.production() || { chosen: {} }).chosen) };
    L.rr.detach(); R.rr.detach();
    return out;
  }
  for (const kind of ['adult', 'class']) {
    test(`Record in the room, ${kind} room: a take ends on the reader's silence with no Stop, and the line is done`, async () => {
      const r = await roomOfKind(kind);
      ok(r.opened[0] === 'l2', `the reader's microphone opened on line 2 (opened ${JSON.stringify(r.opened)})`);
      ok(r.kept.includes('l2'), `the take of line 2 ended and was kept (kept ${JSON.stringify(r.kept)}, still recording ${r.recording})`);
      ok(r.done.includes('l2'), `line 2 is done (done ${JSON.stringify(r.done)})`);
      ok(r.arrived.includes('l2'), `the take reached the receiving device (arrived ${JSON.stringify(r.arrived)})`);
    });
  }

  // Audit 2026-12 W26 (PLAYS-DESIGN §4.7 rule 4). Broken control, 2026-12-18: against the branch's parent, `rr.pause` does not exist (threw).
  test('Record in the room: a reader who leaves the page records again only at their own press', async () => {
    const { w, lead, L, A, annLog } = await recordingRoom();
    L.rr.onSnapshot();
    await w.advance(1500);
    await A.rr.arm();
    A.rr.pause('hidden');
    eq([A.rr.state().armed, A.rr.state().notice], [false, 'hidden'], 'the device is no longer armed, and says why');
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    await w.flush();
    eq(annLog.takes, 0, 'the microphone does not open on her line while she is away');
    await A.rr.arm();
    await w.advance(1500);
    await w.flush();
    eq([annLog.opened, A.rr.state().notice], [1, null], 'Start recording again asks for no second permission and clears the line');
    ok(annLog.takes >= 1, 'and her line is recorded');
    L.rr.detach(); A.rr.detach();
  });

  test('nobody receiving, or a dropped network: the take waits on the device and is sent when both are there', async () => {
    const { w, server, lead, L, A, annLog, leadLog } = await recordingRoom();
    L.rr.detach();
    await A.rr.arm();
    server.offline = true;
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    await w.flush();
    eq(annLog.takes, 2, 'the takes finished');
    eq(A.rr.state().outbox.length, 2, 'they wait on Ann\'s device');
    eq(A.rr.production().roomOutbox.length, 2, 'the wait is kept with the production, so a reload keeps it');
    server.offline = false;
    await w.advance(6000);
    eq(A.rr.state().outbox.length, 2, 'still waiting: the leader\'s device is not receiving');
    eq(A.rr.state().lastError, 'nobody_receiving');
    const back = await recorder(w, lead, leadLog);
    back.rr.resume(); // as read-ui does: a long poll brings no snapshot until something changes
    await w.advance(12000);
    await w.flush();
    eq(A.rr.state().outbox.length, 0, 'sent once the leader\'s device holds the pickup');
    ok(back.rr.production().chosen.l2 && back.rr.production().chosen.l4, 'and both arrived');
    back.rr.detach(); A.rr.detach();
  });

  test('Again re-arms the reader\'s microphone for a new take; every take is kept and the newest is chosen', async () => {
    const { w, lead, L, A, annLog } = await recordingRoom();
    L.rr.onSnapshot();
    await A.rr.arm();
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(3000);
    await w.flush();
    eq(annLog.takes, 2);
    await lead.session.send({ type: 'again', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(3000);
    await w.flush();
    eq(annLog.takes, 3, 'Again recorded line 2 again, and line 4, already done, was not');
    const lp = L.rr.production();
    eq(lp.takes.length, 3, 'every take kept');
    eq(lp.chosen.l2, lp.takes[2].id, 'the newest take of line 2 is chosen');
    L.rr.detach(); A.rr.detach();
  });

  test('T7c: a take that ends after the leader moved the cursor marks its line done; the cursor coming back opens no second microphone', async () => {
    const { w, lead, L, ann } = await recordingRoom();
    L.rr.detach();
    // An engine whose take ends only when the test says, so the leader can move the cursor during it.
    const opens = [];
    let finish = null;
    const store = vm.runInContext('PlayStore.open(PlayStore.memoryBackend())', ann.ctx);
    await store.load();
    const RR = vm.runInContext('ReadRecord', ann.ctx);
    const cast = RSCRIPT.lines.map((l) => [l.id, l.kind === 'speech' ? `role:${l.role}` : l.kind === 'direction' ? 'directions' : 'sound']);
    const rr = RR.make({
      api: ann.api, store, session: ann.session, script: RSCRIPT, cast, timers: w.timers_,
      engine: () => ({ started: true, phase: { kind: 'ready' }, async begin() {}, stopListening() {}, end() {},
        recordInRoom: (line) => { opens.push(line); return new Promise((done) => { finish = () => done({ id: `t${opens.length}`, lineID: line, part: 'role:LUCY', file: 'x.wav', frames: 1, sampleRate: 48000 }); }); } }),
    });
    await rr.arm();
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    eq(opens, ['l2'], 'Ann\'s microphone opened for her line');
    await lead.session.send({ type: 'cursor', line: 'l1', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    eq(ann.session.state().snap.cursor, 'l1', 'Ann\'s device saw the leader move the cursor during her take');
    finish();
    await w.advance(1500);
    const s = lead.session.state().snap;
    ok(s.done.includes('l2'), 'the line is done although the cursor had moved away');
    eq(s.cursor, 'l1', 'the cursor stays where the leader put it');
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(3000);
    eq(opens, ['l2'], 'the cursor back on line 2 opens no second microphone');
    rr.detach();
  });

  test('One microphone: the leader\'s device records the line at the cursor whoever holds it and moves on; nothing is sent', async () => {
    const { w, server, lead, L, A, leadLog, annLog } = await recordingRoom();
    L.rr.setOneMic(true);
    await L.rr.arm();
    await lead.session.send({ type: 'cursor', line: 'l3', base: lead.session.state().snap.cursor_gen });
    await w.advance(3000);
    await w.flush();
    ok(leadLog.takes >= 1, 'the leader\'s device recorded');
    eq(annLog.opened, 0, 'Ann\'s device opened no microphone');
    const lp = L.rr.production();
    eq(lp.takes[0].part, 'role:TOM', 'credited to the line\'s part');
    ok(!(server.takes || []).length, 'nothing passed through the Worker');
    ok(lead.session.state().snap.cursor !== 'l3', 'the cursor moved on');
    L.rr.detach(); A.rr.detach();
  });

  // MEASURES (feature): a take still travelling to the leader's device when the leader leaves Record is in the room's recording afterwards
  // IF RED (3): stop the release; the reader's device has marked the take sent, so the last line read would be on no leader's device
  // SEEN RED: js/read-record.js: `await accept(got.take, got.bytes);` -> `if (mine === pickupRun) await accept(got.take, got.bytes);`
  test('Record in the room: a take that was travelling when the leader left Record is kept on the receiving device', async () => {
    const w = world();
    const lead = client(w, stubWorker(P, w));
    const store = vm.runInContext('PlayStore.open(PlayStore.memoryBackend())', lead.ctx);
    await store.load();
    const cast = RSCRIPT.lines.map((l) => [l.id, l.kind === 'speech' ? `role:${l.role}` : l.kind === 'direction' ? 'directions' : 'sound']);
    let snap = { code: 'ABC123', kind: 'adult', mode: 'record', cursor: 'l4', cursor_gen: 3, done: ['l2'], members: [], you: { receives: true, leads: true } };
    // A pickup the test answers by hand: the take's bytes are still crossing when the leader presses.
    let hand = null;
    const rr = vm.runInContext('ReadRecord', lead.ctx).make({
      api: { read: { inbox: () => new Promise((resolve) => { hand = resolve; }) } }, store, script: RSCRIPT, cast, timers: w.timers_,
      session: { state: () => ({ snap, key: 'k' }), onChange: () => () => {}, send: async () => {} }, engine: () => ({ end() {} }),
    });
    rr.onSnapshot();
    await w.flush();
    ok(hand && rr.state().receiving, 'in Record, the receiving device holds the pickup');
    snap = { ...snap, mode: 'read' };
    rr.onSnapshot();
    hand({ take: { id: 'T-LAST', lineID: 'l4', part: 'role:LUCY', frames: 480, sampleRate: 48000 }, bytes: new Uint8Array([1, 2, 3]).buffer });
    await w.flush();
    const kept = rr.production();
    eq(kept && kept.chosen.l4, 'T-LAST', 'the take that arrived after the leader left Record is in the recording:');
    ok(await store.readTake(kept.id, 'r-T-LAST.wav'), 'and its audio is on this device');
    rr.detach();
  });

  // MEASURES (feature): two takes that arrive together on the leader's device are both in the room's one recording
  // IF RED (3): stop the release; a take its reader has marked sent would be in a second recording nobody is shown
  // SEEN RED: js/read-record.js: `if (!making) making = findOrMake()` -> `making = findOrMake()`
  test('Record in the room: two takes arriving together go into one recording', async () => {
    const w = world();
    const lead = client(w, stubWorker(P, w));
    const store = vm.runInContext('PlayStore.open(PlayStore.memoryBackend())', lead.ctx);
    await store.load();
    const cast = RSCRIPT.lines.map((l) => [l.id, l.kind === 'speech' ? `role:${l.role}` : l.kind === 'direction' ? 'directions' : 'sound']);
    let snap = { code: 'ABC123', kind: 'adult', mode: 'record', cursor: 'l4', cursor_gen: 3, done: [], members: [], you: { receives: true, leads: true } };
    // Two pickups answered by hand: the one from before the leader left Record, and the one after.
    const hands = [];
    const rr = vm.runInContext('ReadRecord', lead.ctx).make({
      api: { read: { inbox: () => new Promise((resolve) => { hands.push(resolve); }) } }, store, script: RSCRIPT, cast, timers: w.timers_,
      session: { state: () => ({ snap, key: 'k' }), onChange: () => () => {}, send: async () => {} }, engine: () => ({ end() {} }),
    });
    rr.onSnapshot();
    await w.flush();
    snap = { ...snap, mode: 'read' };
    rr.onSnapshot();
    snap = { ...snap, mode: 'record' };
    rr.onSnapshot();
    await w.flush();
    eq(hands.length, 2, 'pickups held:');
    const take = (id, lineID) => ({ take: { id, lineID, part: 'role:LUCY', frames: 480, sampleRate: 48000 }, bytes: new Uint8Array([1, 2, 3]).buffer });
    hands[0](take('T-A', 'l2'));
    hands[1](take('T-B', 'l4'));
    await w.flush();
    const rooms = store.productions.filter((p) => p.room === 'ABC123');
    // Thrown by assert, so a failure names this test (tools/testproof.py reads the line).
    require('node:assert').strictEqual(rooms.length, 1, 'recordings made for the room');
    eq(rooms[0].takes.map((x) => x.id).sort(), ['T-A', 'T-B'], 'both takes are in it:');
    rr.detach();
  });

  // MEASURES (feature): a line still waiting on a reader's device when the leader leaves Record reaches the leader's recording, and the pickup is let go later
  // IF RED (3): stop the release; the last line read would stay on the reader's device and never be in the recording
  // SEEN RED: js/read-record.js: `if (expecting(s) && s.you` -> `if (recording && s.you`
  test('Record in the room: a take waiting when the leader leaves Record still arrives, and the pickup is let go after 30 idle minutes', async () => {
    const w = world();
    const lead = client(w, stubWorker(P, w));
    const store = vm.runInContext('PlayStore.open(PlayStore.memoryBackend())', lead.ctx);
    await store.load();
    const cast = RSCRIPT.lines.map((l) => [l.id, l.kind === 'speech' ? `role:${l.role}` : l.kind === 'direction' ? 'directions' : 'sound']);
    let snap = { code: 'ABC123', kind: 'adult', mode: 'record', cursor: 'l4', cursor_gen: 3, done: [], members: [], you: { receives: true, leads: true } };
    const hands = [];
    const rr = vm.runInContext('ReadRecord', lead.ctx).make({
      api: { read: { inbox: () => new Promise((resolve) => { hands.push(resolve); }) } }, store, script: RSCRIPT, cast, timers: w.timers_, now: w.now,
      session: { state: () => ({ snap, key: 'k' }), onChange: () => () => {}, send: async () => {} }, engine: () => ({ end() {} }),
    });
    rr.onSnapshot();
    await w.flush();
    snap = { ...snap, mode: 'read', recorded: true };
    rr.onSnapshot();
    await w.flush();
    require('node:assert').strictEqual(rr.state().receiving, true, 'the pickup is held after leaving Record');
    hands[0]({ take: { id: 'T-LATE', lineID: 'l4', part: 'role:LUCY', frames: 480, sampleRate: 48000 }, bytes: new Uint8Array([1, 2, 3]).buffer });
    await w.flush();
    eq(rr.production() && rr.production().chosen.l4, 'T-LATE', 'the waiting take is in the recording:');
    await w.advance(31 * 60 * 1000);
    hands[hands.length - 1](null);
    await w.flush();
    const asked = hands.length;
    rr.onSnapshot();
    await w.flush();
    eq([rr.state().receiving, hands.length], [false, asked], 'after 30 idle minutes the pickup is let go and not taken again:');
    rr.detach();
  });

  // MEASURES (feature): a line marked Everyone lights as each reader's next line and is nobody's part
  // IF RED (2): hold the merge; readers would not know to speak the crowd's lines
  // SEEN RED: js/read-core.js: `member.id === receiverOf(room) : member.role === 'reader';` -> `member.id === receiverOf(room) : false;`
  test('Everyone: the line is next for each reader and held by none', () => {
    const cast = [['l1', 'role:LUCY'], ['l2', 'role:ALL']];
    const room = { kind: 'adult', mode: 'read', claims: { 'role:ALL': 'bob' }, everyone: ['role:ALL'], assignments: [] };
    const members = ['ann', 'bob'].map((id) => ({ id, role: 'reader', seen_at: 0 }));
    eq(members.map((m) => C.nextMine(room, cast, m, 'l2')), [{ line: 'l2', in: 0 }, { line: 'l2', in: 0 }]);
    const reads = C.whoReads(room, cast, members, 'l2', 0);
    eq([reads.holder, reads.seat, reads.everyone], [null, null, true]);
  });

  // MEASURES (feature): the Worker's Everyone is offered only for the parts the apps call a group
  // IF RED (2): hold the merge; the leader's switch would be refused, or one person's part shared out
  // SEEN RED: worker/src/read-protocol.js: `if (GROUP_FIRST.includes(words[0])) return true;` -> `if (words[0].startsWith('all')) return true;`
  test('Everyone: the Worker reads a group part as the apps do (group_parts.json)', () => {
    const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'tests', 'golden', 'group_parts.json'), 'utf8'));
    eq([P.GROUP_FIRST, P.GROUP_WHOLE, P.GROUP_LAST], [g.first, g.whole, g.last]);
    eq(g.cases.filter((c) => P.groupPart(c.name) !== c.group).map((c) => c.name), []);
  });

  // MEASURES (feature): in Record the leader's device records an Everyone line and the reading goes on; no reader's microphone opens for it
  // IF RED (3): stop the release; the crowd's line would be skipped or the room would stop on it
  // SEEN RED: js/read-record.js: `session.send({ type: 'line-done', line, base: now.cursor_gen }).catch(() => {});` -> `void 0;`
  test('Record in the room: the leader\'s device records an Everyone line and the cursor goes on', async () => {
    const w = world();
    const server = stubWorker(P, w);
    server.blockSockets = true;
    const lead = client(w, server);
    const ann = client(w, server);
    const script = { ...RSCRIPT, lines: RSCRIPT.lines.map((l) => (l.id === 'l2' ? { ...l, role: 'ALL' } : l)) };
    server.cast[1] = ['l2', 'role:ALL'];
    await lead.session.open(body);
    await ann.session.join('ABC123', { name: 'Ann' });
    await ann.session.send({ type: 'claim', part: 'role:LUCY' });
    await lead.session.send({ type: 'everyone', part: 'role:ALL', on: true });
    await lead.session.send({ type: 'mode', mode: 'record' });
    const leadLog = { opened: 0, takes: 0, played: 0, spoke: 0 };
    const annLog = { opened: 0, takes: 0, played: 0, spoke: 0 };
    const L = await recorder(w, lead, leadLog, script);
    const A = await recorder(w, ann, annLog, script);
    L.rr.onSnapshot();
    await w.advance(1500);
    await A.rr.arm();
    await L.rr.arm();
    await lead.session.send({ type: 'cursor', line: 'l2', base: lead.session.state().snap.cursor_gen });
    await w.advance(1500);
    await w.flush();
    await w.advance(1500);
    ok(L.rr.production() && L.rr.production().chosen.l2, 'the leader\'s device holds the take of the Everyone line');
    eq((annLog.diag || []).includes('l2'), false, 'Ann\'s microphone did not open for it');
    const s = lead.session.state().snap;
    eq([s.done.includes('l2'), s.cursor !== 'l2'], [true, true], 'done, and the reading went on');
    L.rr.detach(); A.rr.detach();
  });

  let pass = 0; let fail = 0;
  for (const t of tests) {
    // The stack, so a failure shows the line that said no (tools/testproof.py reads it to tell an assertion from a crash).
    try { await t.fn(); console.log(`  ok    ${t.name}`); pass++; } catch (e) { console.log(`  FAIL  ${t.name}\n    ${e.stack || e.message}`); fail++; }
  }
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); console.log('FAIL harness'); process.exit(1); });
