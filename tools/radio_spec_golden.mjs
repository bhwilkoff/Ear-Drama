// Writes catalog/tests/golden/radio_spec.json (Decision 093, RADIOS-DESIGN §9.1): the inputs, and every expected
// answer computed by the SHIPPED js/radio-core.js (pairRadio, radioSpec) over design-radios.json. js/radio.test.js,
// apple/Tests/RadioSpecTests.swift and Android RadioSpecTest.kt hold their stacks to it. Re-run when a pairing row,
// a number, a control or a scale in design-radios.json changes, and port the change to every stack the same day.
//   node tools/radio_spec_golden.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/radio-core.js'), 'utf8'), ctx, { filename: 'radio-core.js' });
const C = vm.runInContext('RadioCore', ctx);
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-radios.json'), 'utf8'));

const STATIONS = ['Tonight in 1941', 'Mystery', 'Comedy', 'Drama', 'Western', 'Science fiction', 'Adventure', 'Music'];
const CAPS = { volumeSettable: true, levelAvailable: true, remote: false, guest: false };
const base = {
  phase: 'playing', online: true, position: 754, duration: 1740, ahead: 30, band: 'episode', live: false,
  stations: STATIONS, station: null, volume: 0.6, caps: CAPS, level: true,
  sleep: { choice: 'off', remaining: null, fade: 1 }, clock: { h: 21, m: 7 }, year: 1938,
};
const st = (over) => ({ ...base, ...over, caps: { ...CAPS, ...(over.caps || {}) } });

const pairing = [];
const pair = (name, item, prefs) => pairing.push({ name, item, prefs, want: C.pairRadio(data, item, prefs) });
const on = { on: true, pin: '', last: '' };
for (const y of [1922, 1923, 1927, 1928, 1934, 1935, 1937, 1938, 1941, 1942, 1946, 1949, 1950, 1957, 1958, 1962, 1975]) pair(`year ${y}`, { year: y }, on);
pair('a year-only date', { date: '1936' }, on);
pair('a full date', { date: '1933-02-14' }, on);
pair('undated with last set', { date: null }, { ...on, last: 'clock' });
pair('undated with last not in set', { date: null }, { ...on, last: 'crystal' });
pair('undated with nothing', { date: null }, on);
pair('a pin over a dated item', { date: '1933-02-14' }, { ...on, pin: 'clock' });
pair('a pin not in set', { date: '1933-02-14' }, { ...on, pin: 'crystal' });
pair('Tonight in 1941 (the evening year)', { year: 1941 }, on);
pair('a genre-station slot (the slot episode year)', { date: '1951-06-02' }, on);
pair('a live session holds: first slot', { date: '1952-01-01', held: { radio: 'console', year: 1941 } }, on);
pair('a live session holds: next slot of another year', { date: '1936-05-05', held: { radio: 'console', year: 1941 } }, on);
pair('a pin wins over a held live set', { date: '1936-05-05', held: { radio: 'console', year: 1941 } }, { ...on, pin: 'tombstone' });
// R6: the set of seven. The undated fallback is the tabletop (it was the console); each new radio pinned and held.
pair('undated, a play listen-through: the fallback (tabletop since R6)', { date: null }, { on: true, pin: '', last: '' });
pair('undated with last the transistor', { date: null }, { ...on, last: 'transistor' });
pair('a pin of the battery set over a 1950 item', { date: '1950-03-01' }, { ...on, pin: 'boxset' });
pair('a pin of the tabletop over an undated item', { date: null }, { ...on, pin: 'tabletop' });
pair('a live session holds the transistor across a 1925 slot', { date: '1925-11-28', held: { radio: 'transistor', year: 1959 } }, on);

const cases = [];
const spec = (name, radio, state) => cases.push({ name: `${radio}: ${name}`, radio, state, want: C.radioSpec(data, radio, state) });
for (const r of data.set) {
  const R = data.radios[r];
  const has = (verb) => R.controls.some(c => c.verb === verb);
  spec('idle', r, st({ phase: 'idle', position: 0, ahead: null }));
  for (const a of [0, 2, 4]) spec(`loading at ahead ${a}`, r, st({ phase: 'loading', ahead: a }));
  spec('loading, nothing buffered yet', r, st({ phase: 'loading', ahead: null }));
  spec('playing', r, st({}));
  for (const a of [15, 5, 0]) spec(`buffering at ahead ${a}`, r, st({ phase: 'buffering', ahead: a }));
  spec('paused', r, st({ phase: 'paused' }));
  spec('error', r, st({ phase: 'error' }));
  spec('offline with buffer', r, st({ phase: 'buffering', online: false, ahead: 8 }));
  spec('offline without buffer', r, st({ phase: 'buffering', online: false, ahead: 0 }));
  spec('live, Stations', r, st({ live: true, station: 2, band: 'stations', year: 1941 }));
  spec('live, the switch on Episode', r, st({ live: true, station: 2, band: 'episode', year: 1941 }));
  spec('band Stations, not live', r, st({ band: 'stations' }));
  spec('no stations loaded', r, st({ band: 'stations', stations: null }));
  spec('sleep: end of this episode', r, st({ sleep: { choice: 'end', remaining: null, fade: 1 } }));
  for (const m of [15, 30, 45, 60]) spec(`sleep: ${m} minutes, just set`, r, st({ sleep: { choice: m, remaining: m * 60, fade: 1 } }));
  spec('sleep: 30 minutes, mid-countdown', r, st({ sleep: { choice: 30, remaining: 610, fade: 1 } }));
  spec('sleep: mid-fade', r, st({ sleep: { choice: 15, remaining: 4, fade: 0.4 } }));
  spec('guest', r, st({ caps: { guest: true } }));
  spec('AirPlay or Cast', r, st({ caps: { remote: true, volumeSettable: false } }));
  spec('volume read-only (iPhone)', r, st({ caps: { volumeSettable: false, levelAvailable: false }, level: null }));
  spec('volume unknown', r, st({ volume: null }));
  spec('Level volume off', r, st({ level: false }));
  spec('undated (no year in the label)', r, st({ year: null }));
  for (const d of [180, 870, 1740, 3594, 7200, null]) spec(`scale: duration ${d === null ? 'unknown' : d / 60 + ' min'}`, r, st({ duration: d, position: d ? d / 3 : 0 }));
  spec('scale: eight stations, a long name', r, st({ live: true, station: 5, band: 'stations',
    stations: ['Tonight in 1941', 'Mystery', 'Comedy', 'A station with a very long name indeed', 'Western', 'Science fiction', 'Adventure', 'Music'] }));
  spec('clock at 3:45', r, st({ clock: { h: 15, m: 45 } }));
  if (has('preset')) spec('push button: Tonight latched', r, st({ live: true, station: 0, band: 'stations' }));
}

const golden = {
  about: 'Decision 093, RADIOS-DESIGN §9.1: the period radios\' pairing and spec. Inputs are here; data is design-radios.json at the repository root, read as shipped. Expected answers come from js/radio-core.js via tools/radio_spec_golden.mjs. js/radio.test.js, apple/Tests/RadioSpecTests.swift and Android RadioSpecTest.kt hold their stacks to it: numbers within `tolerance`, strings, booleans, nulls and array lengths exactly.',
  tolerance: 0.01,
  data: 'design-radios.json',
  pairing,
  cases,
};
// One case per line: a reviewer reads a changed answer as a changed line.
const lines = (xs) => `[\n${xs.map(x => `  ${JSON.stringify(x)}`).join(',\n')}\n ]`;
const text = `{\n "about": ${JSON.stringify(golden.about)},\n "tolerance": ${golden.tolerance},\n "data": ${JSON.stringify(golden.data)},\n`
  + ` "pairing": ${lines(pairing)},\n "cases": ${lines(cases)}\n}\n`;
JSON.parse(text);
fs.writeFileSync(path.join(ROOT, 'catalog/tests/golden/radio_spec.json'), text);
console.log(`wrote catalog/tests/golden/radio_spec.json: ${pairing.length} pairing cases, ${cases.length} spec cases`);
