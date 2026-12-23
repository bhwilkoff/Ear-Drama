/**
 * The label (Decision 081, WEB-DESIGN §6.4r), run against the SHIPPED js/api.js and js/label-core.js:
 * the golden cases every stack runs (catalog/tests/golden/label_spec.json), the tier thresholds, the
 * honest blanks (an undated
 * show draws no arc; red never appears).
 *   node js/label.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const API_SRC = fs.readFileSync(path.join(__dirname, 'api.js'), 'utf8');
const CORE_SRC = fs.readFileSync(path.join(__dirname, 'label-core.js'), 'utf8');
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'tests', 'golden', 'label_spec.json'), 'utf8'));
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-tokens.json'), 'utf8'));

const ctx = vm.createContext({ console, URL, URLSearchParams, setTimeout, clearTimeout });
vm.runInContext(API_SRC, ctx, { filename: 'api.js' });
vm.runInContext(CORE_SRC, ctx, { filename: 'label-core.js' });
const L = vm.runInContext('LabelCore', ctx);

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
  const keys = new Set([...Object.keys(want), ...Object.keys(got)]);
  for (const k of keys) { const d = diff(got[k], want[k], tol, `${at}.${k}`); if (d) return d; }
  return null;
}
const goldenFailures = (core) => golden.cases.map(c => { const d = diff(core.labelSpec(c.item, c.size), c.want, golden.tolerance); return d ? `${c.name}${d}` : null; }).filter(Boolean);

test('golden: every case in catalog/tests/golden/label_spec.json (every stack runs these)', () => {
  const bad = goldenFailures(L);
  ok(!bad.length, bad.slice(0, 3).join('\n        '));
});

test('a tier begins at its threshold', () => {
  ok(L.tierOf(tokens.art.label.tiers.M - 1) === 'S' && L.tierOf(tokens.art.label.tiers.M) === 'M' && L.tierOf(tokens.art.label.tiers.L) === 'L', 'tier thresholds');
});

test('honest blanks: undated draws no arc; an arc runs clockwise; no red anywhere', () => {
  for (const it of [{ kind: 'series', name: 'X' }, { kind: 'series', name: 'X', first: 'unknown' }, { kind: 'episode', name: 'X', num: 3 }]) {
    ok(L.labelSpec(it, 200).arc === null, `an arc for ${JSON.stringify(it)}`);
  }
  for (const c of golden.cases) {
    const s = L.labelSpec(c.item, c.size);
    if (s.arc) ok(s.arc.from > s.arc.to, `${c.name}: the arc does not run clockwise`);
    ok(!/record|error/i.test(JSON.stringify(s).replace(/RECORDED/g, '')), `${c.name}: a reserved color`);
  }
});

test('a play\'s "+N" never stands on its bars, whatever the parts\' sizes, and the bars keep their shares', () => {
  const overlap = (core, cast) => {
    const s = core.labelSpec({ kind: 'play', voices: cast.length, cast }, 48), t = s.text[0], last = s.cast.bars[s.cast.bars.length - 1];
    const left = t.x - t.size * [...t.s].reduce((w, ch) => w + (core.T.glyphs.body[ch] ?? core.T.glyphs.body.default) + core.T.glyphs.tracking, 0);
    return last.x + last.w + core.T.play.cast.gap > left + 0.01;
  };
  const casts = [new Array(58).fill(8), new Array(120).fill(3), [40, 38, 36, 30, 28, 27, 26, 25, 1], [9, 9, 9, 9, 9, 9, 9, 1]];
  for (const cast of casts) {
    ok(!overlap(L, cast), `+${cast.length - 7} on its bars`);
    const bars = L.labelSpec({ kind: 'play', voices: 9, cast }, 48).cast.bars;
    bars.forEach((b, i) => ok(Math.abs(b.w / bars[0].w - Math.round((100 * cast[i]) / cast[0]) / 100) < 0.01, `bar ${i}'s share`));
  }
  ok(L.labelSpec({ kind: 'play', voices: 3, cast: [30, 20, 10] }, 48).cast.bars[0].w === 76, 'a cast that fits draws full width');
});

const pageFailures = (core) => golden.playPage.cases.map(c => { const d = diff(core.labelSpec(c.item, c.size), c.want, golden.tolerance); return d ? `${c.name}${d}` : null; }).filter(Boolean);
test('golden: the play\'s page label (B31 2.1), every tier, the twelve frame plays', () => {
  const bad = pageFailures(L);
  ok(!bad.length, bad.slice(0, 3).join('\n        '));
});

test('the play\'s page: one column per part up to the cap, the rest as one dimmer column, no column off the page', () => {
  for (const [size, max] of [[56, 6], [128, 10], [360, 12]]) {
    for (const n of [1, 2, max, max + 1, 67]) {
      const cast = Array.from({ length: n }, (_, i) => 100 - i);
      const s = L.labelSpec({ kind: 'play', name: 'Peter Pan', cast }, size);
      ok(s.cols.bars.length === Math.min(n, max), `${n} parts at ${size}: ${s.cols.bars.length} columns`);
      ok(s.cols.bars.filter(b => b.rest).length === (n > max ? 1 : 0), `${n} parts at ${size}: the rest column`);
      const last = s.cols.bars[s.cols.bars.length - 1];
      ok(last.x + last.w <= L.T.play.page.x0 + L.T.play.page.span + 0.01, `${n} parts at ${size}: a column past the page`);
    }
  }
  const two = L.labelSpec({ kind: 'play', name: 'Pariah', cast: [90, 88] }, 128).cols.bars;
  ok(two[0].w === two[1].w && two[0].w === L.T.play.page.cols.maxW.M, 'a two-hander is two capped slabs');
  ok(L.labelSpec({ kind: 'play', name: 'X', cast: [100, 1] }, 128).cols.bars[1].h >= 0.08 * 26 - 0.01, 'the smallest part keeps 8%');
});

test('the play\'s page: the era ruler lights the playwright\'s cell, none undated, none at S; the line only at L', () => {
  const at = (it, size) => L.labelSpec({ kind: 'play', name: 'Lysistrata', cast: [3, 2], ...it }, size);
  ok(at({ era: 'Antiquity' }, 128).ruler.lit === 0 && at({ era: '1900-1930' }, 128).ruler.lit === 6, 'the lit cell');
  ok(at({}, 128).ruler.lit === -1, 'undated: the baseline alone');
  ok(at({ era: '1800s' }, 56).ruler === null, 'no ruler at S');
  const line = (it) => (at(it, 360).text.find(t => t.face === 'body') || {}).s;
  ok(line({ author: 'Aristophanes', life: { born: -447, died: -386 } }) === 'ARISTOPHANES · 447-386 BCE', 'BCE life');
  ok(line({ author: 'Bernard Shaw', life: { born: 1856, died: 1950 } }) === 'SHAW · 1856-1950', 'a life');
  ok(line({ author: 'Caroline Verhoeff' }) === 'VERHOEFF', 'no dates: the surname alone');
  ok(line({}) === undefined, 'no author, no dates: no line');
  ok(!at({ author: 'Bernard Shaw', life: { born: 1856, died: 1950 } }, 128).text.some(t => t.face === 'body'), 'no line at M');
  ok(at({ hue: 'comedy' }, 128).ground === 'board.comedy' && at({}, 128).ground === 'brand.surfaceAlt', 'the board is the form\'s, else neutral');
});

test('every disc kind with a name draws text inside its label', () => {
  for (const kind of ['series', 'episode', 'drama', 'person']) {
    for (const size of [32, 56, 128, 360, 1920]) {
      const s = L.labelSpec({ kind, name: 'The Whistler Mystery', genre: 'mystery' }, size);
      ok(s.text.length && s.text.every(t => t.s && t.size > 0), `${kind} at ${size} has no text`);
      const r = s.label ? s.label.r : L.T.person.fitR;
      for (const t of s.text) ok(t.y > 50 - r && t.y < 50 + r, `${kind} at ${size}: text outside its label (y ${t.y})`);
    }
  }
});

console.log(`${failures ? 'FAIL' : 'PASS'}: ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
