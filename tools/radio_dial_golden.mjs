// Writes catalog/tests/golden/radio_dial.json (RADIOS-DESIGN §2.6, Decision 094): the dial's printing as the SHIPPED
// js/radio-core.js computes it (dialName, dialLabels) over design-radios.json, for every radio in `set` on both bands,
// at the drawn size and at a ten-foot size. apple/Tests/RadioDialTests.swift and Android RadioDialTest.kt hold their
// ports (RadioDial.swift, RadioDial.kt) to it, so the three stacks print the same words in the same places.
//   node tools/radio_dial_golden.mjs           # write the file
//   node tools/radio_dial_golden.mjs --check   # fail when the file is stale
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = require(path.join(ROOT, 'js/radio-core.js'));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-radios.json'), 'utf8'));
const OUT = path.join(ROOT, 'catalog/tests/golden/radio_dial.json');

// The genre stations' names as published in stations.json (2026-11-29), in its order, with Tonight's slot first.
const GENRES = ['Drama', 'Mystery', 'Science fiction', 'Western', 'Comedy', 'News', 'Documentary', 'Serials'];
const STATIONS = [
  ['Tonight in 1941', ...GENRES],
  ['Tonight in 1943', 'Mystery', 'Comedy', 'Drama', 'Western', 'Science fiction'],
  ['Tonight in 1937', 'Western'],
];
const NAMES = ['Tonight in 1941', 'Tonight in 1943', ...GENRES, '0', '5', '120', '  Science   fiction ', 'Rock ’n’ roll',
  "Rock 'n' roll", 'Thriller & suspense', 'Sci-fi', 'Dr. Christian', 'Café society', 'straße', '', '1940s radio', 'K.F.I. 640'];

const r3 = (v) => Math.round(v * 1000) / 1000;
const label = (l) => ({ at: r3(l.at), text: l.text, x: r3(l.x), y: r3(l.y), rot: r3(l.rot), w: r3(l.w), h: r3(l.h), font: l.font,
  arc: l.arc ? { c: l.arc.c, r: r3(l.arc.r), a0: r3(l.arc.a0), flip: l.arc.flip } : null });

const cases = [];
for (const id of data.set) {
  const sc = data.radios[id].layers.find(l => l.kind === 'scale');
  const states = [];
  for (const duration of [180, 870, 1740, 3594, 7200]) states.push([`episode ${duration} s`, { phase: 'playing', duration, position: 0, caps: {} }]);
  STATIONS.forEach((stations, k) => states.push([`stations ${k}`, { phase: 'playing', live: true, stations, station: 0, caps: {} }]));
  for (const [name, state] of states) {
    const marks = C.radioSpec(data, id, state).scale.marks;
    // the drawn size, and a ten-foot size (the scale's words at 1.6 times, as tenFoot raises them on a TV)
    for (const size of [sc.size, r3(sc.size * 1.6)]) {
      const d = size === sc.size ? data : { ...data, radios: { ...data.radios, [id]: { ...data.radios[id],
        layers: data.radios[id].layers.map(l => (l === sc ? { ...l, size } : l)) } } };
      cases.push({ name: `${id} ${name} at ${size}`, radio: id, size, marks, want: C.dialLabels(d, id, marks).map(label) });
    }
  }
}

const golden = {
  about: 'RADIOS-DESIGN 2.6: RadioCore.dialName and dialLabels over design-radios.json; written by tools/radio_dial_golden.mjs.',
  tolerance: 0.01,
  names: NAMES.map(n => ({ in: n, want: C.dialName(n) })),
  cases,
};
const text = `${JSON.stringify(golden, null, 0).replace(/\{"name"/g, '\n{"name"')}\n`;
if (process.argv.includes('--check')) {
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== text) { console.error('catalog/tests/golden/radio_dial.json is stale: run node tools/radio_dial_golden.mjs'); process.exit(1); }
  console.log(`radio_dial.json current: ${cases.length} cases, ${cases.reduce((a, c) => a + c.want.length, 0)} labels`);
} else {
  fs.writeFileSync(OUT, text);
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${cases.length} cases, ${cases.reduce((a, c) => a + c.want.length, 0)} labels, ${NAMES.length} names`);
}
