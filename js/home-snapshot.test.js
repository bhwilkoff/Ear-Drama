/**
 * Home persisted (H10): the kept evening and stations, over the SHIPPED js/home-snapshot.js with an in-memory
 * localStorage: only the clock's neighborhood is kept, a stale or foreign snapshot is not drawn, a full disk
 * leaves Home working, and a mutant that skips the age rule must fail.
 *   node js/home-snapshot.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, 'home-snapshot.js'), 'utf8');
function load(src, storage) {
  const ctx = vm.createContext({ console, Date, JSON, Number, localStorage: storage });
  vm.runInContext(src.replace(/^if \(typeof module[^\n]*$/m, ''), ctx, { filename: 'home-snapshot.js' });
  return vm.runInContext('HomeSnapshot', ctx);
}
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };

const H = 3600 * 1000;
const NOW = Date.parse('2026-12-20T02:00:00Z');
const slot = (startH, endH, id) => ({ utc_start: new Date(NOW + startH * H).toISOString(), utc_end: new Date(NOW + endH * H).toISOString(), episode: { id } });
const day = { evening: '1949-12-19', slots: [slot(-1, 0, 'a|1949-12-19'), slot(0, 1, 'b|1949-12-19')] };
const stations = [{ genre: 'mystery', name: 'Mystery', slots: [slot(-30, -29, 'old|x'), slot(-1, 1, 'm|1950-01-01'), slot(100, 101, 'far|y')] },
                  { genre: 'empty', name: 'Empty', slots: [slot(-30, -29, 'old|z')] }];

let passes = 0, failures = 0;
function test(name, fn) {
  try { fn(); passes += 1; console.log(`  ok    ${name}`); }
  catch (e) { failures += 1; console.log(`  FAIL  ${name}\n        ${e.message}`); }
}
function ok(v, msg) { if (!v) throw new Error(msg); }

function suite(H0, label) {
  test(`${label}: build keeps only slots near the clock and drops a station left with none`, () => {
    const s = H0.build({ day, stations }, NOW);
    ok(s.stations.length === 1 && s.stations[0].slots.length === 1 && s.stations[0].slots[0].episode.id === 'm|1950-01-01', JSON.stringify(s.stations));
    ok(s.day.slots.length === 2, 'the evening is kept whole');
  });
  test(`${label}: nothing to keep builds nothing`, () => { ok(H0.build({ day: null, stations: [] }, NOW) === null, 'null'); });
  test(`${label}: saved, then loaded at once on the next start`, () => {
    const st = mem(); const h = load(SRC, st);
    ok(h.save(h.build({ day, stations }, NOW)), 'saved');
    const back = h.load(NOW + 60000);
    ok(back && back.day.evening === '1949-12-19' && back.stations[0].genre === 'mystery', 'loaded');
  });
  test(`${label}: older than three days is not drawn`, () => {
    const st = mem(); const h = load(SRC, st);
    h.save(h.build({ day, stations }, NOW));
    ok(h.load(NOW + 2 * 24 * H) !== null, 'two days old still draws');
    ok(h.load(NOW + 4 * 24 * H) === null, 'four days old does not');
  });
  test(`${label}: unreadable or foreign version is not drawn`, () => {
    const st = mem(); const h = load(SRC, st);
    st.setItem(h.KEY, '{nope'); ok(h.load(NOW) === null, 'bad json');
    st.setItem(h.KEY, JSON.stringify({ v: 2, at: NOW, day, stations })); ok(h.load(NOW) === null, 'version');
  });
  test(`${label}: a full disk or blocked storage leaves Home working`, () => {
    const full = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('x'); } };
    const h = load(SRC, full);
    ok(h.save(h.build({ day, stations }, NOW)) === false, 'save reports false');
    ok(h.load(NOW) === null, 'load is null'); h.clear();
  });
}
suite(load(SRC, mem()), 'shipped');

// Negative control: a mutant that never ages a snapshot must fail the age test above.
const mutant = SRC.replace('now - snap.at > MAX_AGE_MS', 'false');
ok(mutant !== SRC, 'the mutation applied');
{
  const st = mem(); const h = load(mutant, st);
  h.save(h.build({ day, stations }, NOW));
  test('mutant (no age rule) is caught', () => { ok(h.load(NOW + 4 * 24 * H) !== null, 'the mutant draws an old snapshot, so the real test would fail'); });
}
console.log(`${failures ? 'FAIL' : 'PASS'}: ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
