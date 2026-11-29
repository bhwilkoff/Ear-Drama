#!/usr/bin/env node
// RADIOS-DESIGN §2.6 rule 7 and §9.2: at the drawn size, no scale label crosses the dial's ground (its bezel) or a
// tick, and no two labels touch, on every radio in `set`, both bands and every golden scale case; every label is
// numerals or a composed dial name in capitals; the first and last print. Measures what js/radio.js draws: the
// labels RadioCore.dialLabels returns, with geometry checked here independently (separating axes, not the
// segment test radio-core uses to drop labels).
//
//   node tools/test_radio_scale_fit.mjs                     # the check
//   node tools/test_radio_scale_fit.mjs --control tonight   # a raw station name on a dial: must fail
//   node tools/test_radio_scale_fit.mjs --control outward   # every label 10 units outward: must fail
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = require(path.join(ROOT, 'js/radio-core.js'));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-radios.json'), 'utf8'));
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog/tests/golden/radio_spec.json'), 'utf8'));
const control = process.argv.includes('--control') ? process.argv[process.argv.indexOf('--control') + 1] : null;

let dialLabels = C.dialLabels;
if (control === 'tonight') {
  // the composition rule dropped: each label carries its station's whole name, as "Tonight in 1943"
  dialLabels = (d, id, marks) => C.dialLabels(d, id, marks).map(l => ({ ...l, text: marks.find(m => m.at === l.at).text }));
} else if (control === 'outward') {
  dialLabels = (d, id, marks) => {
    const sc = d.radios[id].layers.find(l => l.kind === 'scale');
    return C.dialLabels(d, id, marks).map(l => {
      if (sc.shape === 'line') return { ...l, y: l.y - 10 };
      const dx = l.x - sc.c[0], dy = l.y - sc.c[1], L = Math.hypot(dx, dy);
      return { ...l, x: l.x + (dx / L) * 10, y: l.y + (dy / L) * 10, arc: l.arc && { ...l.arc, r: l.arc.r + 10 } };
    });
  };
} else if (control) {
  console.error(`unknown control ${control}`);
  process.exit(2);
}

// separating-axis test for two convex quads
function axes(q) { return q.map((p, i) => { const r = q[(i + 1) % q.length]; return [p[1] - r[1], r[0] - p[0]]; }); }
function overlap(a, b) {
  for (const ax of [...axes(a), ...axes(b)]) {
    const pa = a.map(p => p[0] * ax[0] + p[1] * ax[1]), pb = b.map(p => p[0] * ax[0] + p[1] * ax[1]);
    if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
  }
  return true;
}
function insidePoly(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

const STATIONS = [
  ['Tonight in 1943', 'Drama', 'Mystery', 'Science fiction', 'Western', 'Comedy', 'News', 'Documentary', 'Serials'],
  ['Tonight in 1941', 'Mystery', 'Comedy', 'Drama', 'Western', 'Science fiction', 'Adventure', 'Music'],
  ['Tonight in 1937', 'A station name far too long for its gap', 'Western'],
];
const cases = [];
for (const id of data.set) {
  for (const duration of [180, 870, 1740, 3594, 7200]) cases.push({ id, name: `${duration} s`, state: { phase: 'playing', duration, position: 0, caps: {} } });
  STATIONS.forEach((stations, k) => cases.push({ id, name: `stations ${k}`, state: { phase: 'playing', live: true, stations, station: 0, caps: {} } }));
}
for (const g of golden.cases) if (g.want && g.want.scale) cases.push({ id: g.radio, name: `golden ${g.name}`, marks: g.want.scale.marks });

const fails = [];
let labels = 0;
for (const cs of cases) {
  const R = data.radios[cs.id];
  const sc = R.layers.find(l => l.kind === 'scale');
  const marks = cs.marks || C.radioSpec(data, cs.id, cs.state).scale.marks;
  const texts = marks.filter(m => m.text);
  if (!texts.length) continue;
  const bezel = C.bezelOf(R, sc);
  const got = dialLabels(data, cs.id, marks);
  const where = `${cs.id} ${cs.name}`;
  if (!got.length) fails.push(`${where}: no label printed of ${texts.length}`);
  const quads = got.map(l => C.labelQuads(l));
  got.forEach((l, i) => {
    labels++;
    if (!/^(\d+|[A-Z][A-Z&'.-]*)$/.test(l.text)) fails.push(`${where}: "${l.text}" is neither numerals nor a dial name in capitals`);
    if (bezel && !quads[i].every(q => q.every(p => insidePoly(p, bezel)))) fails.push(`${where}: "${l.text}" crosses the dial's edge`);
    for (const m of marks) if (quads[i].some(q => overlap(q, C.tickOf(sc, m.at)))) { fails.push(`${where}: "${l.text}" crosses the tick at ${m.at}`); break; }
    if (i && quads[i - 1].some(a => quads[i].some(b => overlap(a, b)))) fails.push(`${where}: "${got[i - 1].text}" and "${l.text}" touch`);
  });
  const name = (t) => C.dialName(t);
  if (got.length && got[0].text !== name(texts[0].text)) fails.push(`${where}: the first label ${texts[0].text} did not print`);
  // the last prints too, unless even the first and last alone cannot share the dial (the cathedral's small window)
  const pair = texts.length > 1 ? dialLabels(data, cs.id, marks.map(m => (m === texts[0] || m === texts[texts.length - 1] ? m : { ...m, text: null }))) : got;
  if (got.length && got[got.length - 1].text !== name(texts[texts.length - 1].text) && pair.length > 1) fails.push(`${where}: the last label ${texts[texts.length - 1].text} did not print`);
}

const uniq = [...new Set(fails)];
if (uniq.length) {
  for (const f of uniq.slice(0, 25)) console.log(`FAIL ${f}`);
  console.log(`${uniq.length} scale-fit failures over ${cases.length} cases${control ? ` (control: ${control})` : ''}`);
  process.exit(1);
}
console.log(`scale fit ok: ${labels} labels over ${cases.length} cases on ${data.set.length} radios, inside their dials, clear of ticks and each other`);
