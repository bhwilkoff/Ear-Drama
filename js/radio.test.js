/**
 * The period radios (Decision 093, RADIOS-DESIGN §9.1), run against the SHIPPED js/radio-core.js and
 * design-radios.json: every case of catalog/tests/golden/radio_spec.json (Swift and Kotlin read the same file), the
 * rules that need no golden (no chance or clock in the core, the menu, the stored keys), and the negative controls
 * the design names, each seen to fail: one pairing row moved (1934 to 1935), eyeFullS changed, the guest rule
 * dropped, and a comparator that must see a difference.
 *   node js/radio.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const CORE_SRC = fs.readFileSync(path.join(__dirname, 'radio-core.js'), 'utf8');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-radios.json'), 'utf8'));
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'tests', 'golden', 'radio_spec.json'), 'utf8'));

function load(src) {
  const ctx = vm.createContext({});
  vm.runInContext(src, ctx, { filename: 'radio-core.js' });
  return vm.runInContext('RadioCore', ctx);
}
const C = load(CORE_SRC);

let passes = 0, failures = 0;
function test(name, fn) {
  try { fn(); passes += 1; console.log(`  ok    ${name}`); }
  catch (e) { failures += 1; console.log(`  FAIL  ${name}\n        ${e.message}`); }
}
function ok(v, msg) { if (!v) throw new Error(msg); }

/** The first difference between `got` and `want` (numbers within tol), or null. */
function diff(got, want, tol, at = '') {
  if (typeof want === 'number') return typeof got === 'number' && Math.abs(got - want) <= tol ? null : `${at}: got ${got}, want ${want}`;
  if (want === null || typeof want !== 'object') return got === want ? null : `${at}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`;
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) return `${at}: got ${JSON.stringify(got)}, want ${want.length} items`;
    for (let i = 0; i < want.length; i++) { const d = diff(got[i], want[i], tol, `${at}[${i}]`); if (d) return d; }
    return null;
  }
  if (!got || typeof got !== 'object') return `${at}: got ${JSON.stringify(got)}, want an object`;
  for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) { const d = diff(got[k], want[k], tol, `${at}.${k}`); if (d) return d; }
  return null;
}
const failuresOf = (core, data, cmp = diff) => [
  ...golden.pairing.map(c => { const d = cmp(core.pairRadio(data, c.item, c.prefs), c.want, golden.tolerance); return d ? `${c.name}${d}` : null; }),
  ...golden.cases.map(c => { const d = cmp(core.radioSpec(data, c.radio, c.state), c.want, golden.tolerance); return d ? `${c.name}${d}` : null; }),
].filter(Boolean);

test('golden: every case in catalog/tests/golden/radio_spec.json (every stack runs these)', () => {
  ok(golden.pairing.length >= 20 && golden.cases.length >= 100, `the golden has its cases (${golden.pairing.length}, ${golden.cases.length})`);
  const bad = failuresOf(C, DATA);
  ok(!bad.length, bad.slice(0, 3).join('\n        '));
});

test('golden: the cases cover every radio in set, every phase and the §9.1 years', () => {
  for (const r of DATA.set) ok(golden.cases.some(c => c.radio === r), `no case for ${r}`);
  for (const p of ['idle', 'loading', 'playing', 'buffering', 'paused', 'error']) ok(golden.cases.some(c => c.state.phase === p), `no ${p} case`);
  for (const y of [1922, 1927, 1928, 1934, 1935, 1937, 1938, 1941, 1942, 1949, 1950, 1957, 1958, 1975]) ok(golden.pairing.some(c => c.item.year === y), `no ${y}`);
  ok(golden.cases.some(c => c.state.caps.guest) && golden.cases.some(c => c.state.caps.remote), 'guest and remote cases');
});

test('negative control: one pairing row moved (1934 to 1935) fails the goldens', () => {
  const d = JSON.parse(JSON.stringify(DATA));
  d.pairing.rows.find(r => r.to === 1934).to = 1935;
  ok(failuresOf(C, d).length > 0, 'a moved row passed every golden');
});

test('negative control: eyeFullS changed fails the goldens', () => {
  const d = JSON.parse(JSON.stringify(DATA));
  d.numbers.eyeFullS = 25;
  ok(failuresOf(C, d).length > 0, 'a changed eyeFullS passed every golden');
});

test('negative control: the guest rule dropped fails the goldens', () => {
  const mutant = CORE_SRC.replace("if (caps.guest) out.role = 'readout';", '');
  ok(mutant !== CORE_SRC, 'the mutation applied');
  ok(failuresOf(load(mutant), DATA).length > 0, 'a guest with adjustable knobs passed every golden');
});

test('negative control: the comparator sees a difference (a one-step error and a dropped label)', () => {
  const c = golden.cases.find(x => x.radio === 'tombstone' && /playing$/.test(x.name));
  const got = JSON.parse(JSON.stringify(c.want));
  ok(!diff(got, c.want, golden.tolerance), 'an identical answer passes');
  got.eye.wedgeDeg += 0.02;
  ok(diff(got, c.want, golden.tolerance), 'a 0.02 degree change passed');
  got.eye.wedgeDeg = c.want.eye.wedgeDeg;
  got.scale.marks[1].text = null;
  ok(diff(got, c.want, golden.tolerance), 'a dropped mark label passed');
});

test('the core is pure: no clock, no chance, no DOM, no audio (honesty list items 1 and 2)', () => {
  for (const bad of ['Math.random', 'Date.now', 'new Date', 'document', 'window', 'AudioContext', 'performance', '.play(', 'setTimeout'])
    ok(!CORE_SRC.includes(bad), `radio-core.js uses ${bad}`);
  const s = golden.cases[5];
  ok(JSON.stringify(C.radioSpec(DATA, s.radio, s.state)) === JSON.stringify(C.radioSpec(DATA, s.radio, s.state)), 'the same answer twice');
});

test('the menu: Off, Match the air date, then the radios by name in set order (§8.1)', () => {
  const m = C.menu(DATA).map(x => x.text);
  ok(JSON.stringify(m) === JSON.stringify(['Off', 'Match the air date', 'Battery set', 'Cathedral', 'Tombstone', 'Console', 'Tabletop', 'Clock radio', 'Transistor']), m.join(', '));
  ok(C.choiceOf({ on: false, pin: 'clock' }, DATA) === 'off', 'off wins');
  ok(C.choiceOf({ on: true, pin: '' }, DATA) === 'match', 'on without a pin is Match the air date');
  ok(C.choiceOf({ on: true, pin: 'tombstone' }, DATA) === 'tombstone', 'a pin');
  ok(C.choiceOf({ on: true, pin: 'crystal' }, DATA) === 'match', 'a pin not in set reads as Match');
  ok(C.KEYS.on === 'ed.radio.on' && C.KEYS.pin === 'ed.radio.pin' && C.KEYS.last === 'ed.radio.last', 'the stored keys of §8.3');
});

test('index.html offers the same choices: the np-radio menu and Library\'s Radio row (§8.1, §8.2)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const sel = /<select id="np-radio">([\s\S]*?)<\/select>/.exec(html);
  ok(sel, 'no select#np-radio');
  const opts = [...sel[1].matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)].map(m => `${m[1]}=${m[2]}`);
  const want = C.menu(DATA).map(x => `${x.value}=${x.text}`);
  ok(JSON.stringify(opts) === JSON.stringify(want), `menu ${opts.join(', ')}`);
  const lib = [...html.matchAll(/name="radio-choice" value="([^"]+)"(?: checked)?> ([^<]+)<\/label>/g)].map(m => `${m[1]}=${m[2].trim()}`);
  ok(JSON.stringify(lib) === JSON.stringify(want), `Library row ${lib.join(', ')}`);
  ok(/value="off" checked/.test(html), 'Off is the default (§4.2 item 5)');
});

test('labels name a year only when the table chose the set (§3.2, honesty item 6)', () => {
  for (const c of golden.cases) {
    const y = c.state.year;
    ok(Number.isInteger(y) ? c.want.label.endsWith(`a set like those of ${y}`) : !/\d/.test(c.want.label), `${c.name}: ${c.want.label}`);
  }
  for (const c of golden.pairing) if (c.prefs.pin && DATA.set.includes(c.prefs.pin)) ok(c.want.year === null, `${c.name}: a pin claims no year`);
});

test('a paused or idle set shows no glow and no eye; nothing pulses (§6.2)', () => {
  for (const c of golden.cases.filter(x => ['idle', 'paused', 'error'].includes(x.state.phase))) {
    ok(c.want.lamp.level === 0, `${c.name}: lamp ${c.want.lamp.level}`);
    ok(!c.want.eye || c.want.eye.on === false, `${c.name}: eye on`);
  }
});

test('trim where a verb cannot act: tone without Level volume, tuning with no duration (§4.3)', () => {
  const iphone = golden.cases.filter(c => /volume read-only/.test(c.name) && c.want.controls.tone);
  ok(iphone.length && iphone.every(c => c.want.controls.tone.role === 'trim'), 'tone is trim on iPhone');
  const unk = golden.cases.filter(c => /duration unknown/.test(c.name));
  ok(unk.every(c => c.want.controls.tune.role === 'trim' && c.want.scale.marks.length === 0), 'tuning is trim with no duration');
});

console.log(failures ? `FAIL: ${failures} of ${passes + failures}` : `PASS: ${passes} radio tests`);
process.exitCode = failures ? 1 : 0;
