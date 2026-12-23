/**
 * The period radios (Decision 093, RADIOS-DESIGN §9.1), run against the SHIPPED js/radio-core.js and
 * design-radios.json: every case of catalog/tests/golden/radio_spec.json (Swift and Kotlin read the same file), the
 * rules that need no golden (the menu, the stored keys, what the labels and a paused set may show).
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

const ctx = vm.createContext({});
vm.runInContext(CORE_SRC, ctx, { filename: 'radio-core.js' });
const C = vm.runInContext('RadioCore', ctx);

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
const spec = (c) => C.radioSpec(DATA, c.radio, c.state);
const pair = (c) => C.pairRadio(DATA, c.item, c.prefs);

test('golden: every case in catalog/tests/golden/radio_spec.json (every stack runs these)', () => {
  const off = (cases, got) => cases.map(c => { const d = diff(got(c), c.want, golden.tolerance); return d ? `${c.name}${d}` : null; });
  const bad = [...off(golden.pairing, pair), ...off(golden.cases, spec)].filter(Boolean);
  ok(!bad.length, bad.slice(0, 3).join('\n        '));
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
    const { label } = spec(c);
    ok(Number.isInteger(y) ? label.endsWith(`a set like those of ${y}`) : !/\d/.test(label), `${c.name}: ${label}`);
  }
  for (const c of golden.pairing) if (c.prefs.pin && DATA.set.includes(c.prefs.pin)) ok(pair(c).year === null, `${c.name}: a pin claims no year`);
});

test('a paused or idle set shows no glow and no eye; nothing pulses (§6.2)', () => {
  for (const c of golden.cases.filter(x => ['idle', 'paused', 'error'].includes(x.state.phase))) {
    const s = spec(c);
    ok(s.lamp.level === 0, `${c.name}: lamp ${s.lamp.level}`);
    ok(!s.eye || s.eye.on === false, `${c.name}: eye on`);
  }
});

test('trim where a verb cannot act: tone without Level volume, tuning with no duration (§4.3)', () => {
  const iphone = golden.cases.filter(c => /volume read-only/.test(c.name)).map(spec).filter(s => s.controls.tone);
  ok(iphone.length && iphone.every(s => s.controls.tone.role === 'trim'), 'tone is trim on iPhone');
  const unk = golden.cases.filter(c => /duration unknown/.test(c.name)).map(spec);
  ok(unk.length && unk.every(s => s.controls.tune.role === 'trim' && s.scale.marks.length === 0), 'tuning is trim with no duration');
});

console.log(failures ? `FAIL: ${failures} of ${passes + failures}` : `PASS: ${passes} radio tests`);
process.exitCode = failures ? 1 : 0;
