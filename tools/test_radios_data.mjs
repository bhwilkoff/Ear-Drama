// design-radios.json matches RADIOS-DESIGN §2 (Decision 093): known kinds and verbs, the path grammar (M L C Q Z),
// each radio in `set` with one power and one tune control, no text anywhere in the art (an allow-list of keys, and
// string values only where a string is a reference or an enumeration), every material, part and tile referenced
// exists, the size budgets of §2.8, and every scale's ink against the face it is printed on (`face`, default
// dial-face) at least 4.5:1 (7:1 in its high-contrast form: black or white, whichever reads, on the plain face).
// Negative controls, run here on copies: a layer with a `text` field, an `A` in a path, a radio over 20 KB, a radio
// named in pairing but not in `set`, a second tune control, a layer past the viewBox (a cropped radio), a sheen of an
// unknown kind, a pale ink, a trim part that does not exist, a toggle without its off detent. Each must fail.
//   node tools/test_radios_data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-radios.json'), 'utf8'));

const LAYER_KINDS = ['path', 'rect', 'ellipse', 'group', 'fretwork', 'shadow', 'glass', 'scale', 'lamp', 'part'];
const CONTROL_VERBS = { knob: ['power-volume', 'tune', 'tone', 'band', 'sleep'], thumbwheel: ['power-volume', 'tune'], toggle: ['power'],
  button: ['preset'], eye: ['signal'], clock: ['time'] };
const LAYER_KEYS = new Set(['id', 'kind', 'd', 'x', 'y', 'w', 'h', 'rx', 'ry', 'cx', 'cy', 'material', 'grain', 'clip', 'opacity', 'wear',
  'dark', 'bevel', 'layers', 'cloth', 'blur', 'offset', 'highlight', 'shape', 'c', 'r', 'fromDeg', 'toDeg', 'from', 'to', 'tick', 'textR',
  'textDy', 'ink', 'face', 'font', 'size', 'maxMarks', 'needle', 'at', 'halo', 'spill', 'fixed', 'part', 'deg']);
// Inside a layer, a string may only be a reference or an enumeration: never words to draw.
const STRING_OK = { id: /^[a-z][a-z0-9-]*$/, kind: null, d: null, material: null, cloth: null, spill: null, ink: null, face: null, part: null, clip: null, around: null,
  font: /^(text|display|dial|dial-geo)$/, shape: /^(arc|line)$/, tile: null, blend: /^(normal|multiply|screen)$/, tint: /^#[0-9a-f]{6}$/i };
const SHEEN_KINDS = /^(band|spot|crescent)$/;
const list = (x) => (x ? (Array.isArray(x) ? x : [x]) : []);
const NUM = /^-?\d+(\.\d+)?$/;
const ARITY = { M: 2, L: 2, C: 6, Q: 4, Z: 0 };

function pathProblems(d) {
  if (typeof d !== 'string') return ['a path is not a string'];
  const toks = d.trim().split(/\s+/);
  if (toks.some(t => !(t in ARITY) && !NUM.test(t))) return ['a path uses a command outside M L C Q Z'];
  for (let i = 0; i < toks.length;) {
    const cmd = toks[i++];
    if (!(cmd in ARITY)) return [`a path has a stray token ${cmd}`];
    let n = 0;
    while (i < toks.length && !(toks[i] in ARITY)) { n++; i++; }
    if (n !== ARITY[cmd]) return [`a path's ${cmd} has ${n} numbers, not ${ARITY[cmd]}`];
  }
  return [];
}

const hex = (c) => { const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const aged = (m) => { const b = hex(m.base); return m.aging && m.aging.amount ? mix(b, hex(m.aging.tint), m.aging.amount) : b; };

function sheenProblems(s, where, bad) {
  if (!SHEEN_KINDS.test(s.kind)) bad.push(`${where} has a sheen of unknown kind ${s.kind}`);
  if (s.kind === 'crescent' && !(Array.isArray(s.offset) && s.offset.length === 2 && s.offset.every(Number.isFinite))) bad.push(`${where} has a crescent without an offset`);
  if (!(s.opacity >= 0 && s.opacity <= 1)) bad.push(`${where} has a sheen opacity outside 0-1`);
}

/** The extent of a layer's geometry in its own units, or null (groups, scales, lamps). A shadow counts with its
 *  offset; its blur may fade past the edge (the drawing does not clip it). */
function extent(l) {
  if (l.d) {
    const n = l.d.match(/-?\d+(\.\d+)?/g).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
    const [dx, dy] = l.kind === 'shadow' ? (l.offset || [0, 0]) : [0, 0];
    return [Math.min(...xs) + dx, Math.min(...ys) + dy, Math.max(...xs) + dx, Math.max(...ys) + dy];
  }
  if (l.cx !== undefined) return [l.cx - l.rx, l.cy - l.ry, l.cx + l.rx, l.cy + l.ry];
  if (l.kind === 'part') return [l.at[0] - l.r, l.at[1] - l.r, l.at[0] + l.r, l.at[1] + l.r];
  if (l.x !== undefined) return [l.x, l.y, l.x + l.w, l.y + l.h];
  return null;
}

export function validate(data, sizes) {
  const bad = [];
  const set = data.set || [];
  if (data.v !== 1) bad.push(`format v ${data.v} is not 1`);
  const radios = data.radios || {};
  for (const k of Object.keys(radios)) if (!set.includes(k)) bad.push(`radio ${k} is drawn but not in set`);
  for (const k of set) if (!radios[k]) bad.push(`set names ${k}, which has no drawing`);
  for (const row of (data.pairing && data.pairing.rows) || []) if (!set.includes(row.radio)) bad.push(`pairing names ${row.radio}, not in set`);
  if (!data.pairing || !set.includes(data.pairing.fallback)) bad.push('the pairing fallback is not in set');
  const rows = (data.pairing && data.pairing.rows) || [];
  if (!rows.length || rows[rows.length - 1].to !== null) bad.push('the last pairing row must take every later year (to: null)');
  for (let i = 1; i < rows.length - 1; i++) if (!(rows[i].to > rows[i - 1].to)) bad.push('pairing rows are not in year order');
  for (const n of ['lampReadyS', 'eyeFullS', 'eyeSteps', 'minuteSteps', 'lampFadeOffMs', 'lampFadeOnMs', 'swapMs', 'needleHz', 'darkGlow', 'slowDragPtS', 'charEm', 'labelGapEm'])
    if (!data.numbers || data.numbers[n] === undefined) bad.push(`numbers.${n} is missing`);

  const mats = data.materials || {};
  for (const m of ['walnut', 'walnut-figured', 'walnut-dark', 'veneer-light', 'cloth-weave', 'escutcheon-brass', 'dial-face', 'dial-ink', 'glass',
    'knob-bakelite', 'button-ivory', 'plastic-ivory', 'gold-trim', 'chrome', 'eye-green', 'lamp-warm']) if (!mats[m]) bad.push(`material ${m} is required`);
  const tiles = data.textures || {};
  for (const [name, m] of Object.entries(mats)) {
    if (!hex(m.base)) bad.push(`material ${name} has no base color`);
    for (const t of list(m.texture)) {
      if (!tiles[t.tile]) bad.push(`material ${name} names tile ${t.tile}, which is not generated`);
      if (!/^(normal|multiply|screen)$/.test(t.blend)) bad.push(`material ${name} blends with ${t.blend}`);
    }
    for (const sh of list(m.sheen)) sheenProblems(sh, `material ${name}`, bad);
    for (const s of (m.gradient && m.gradient.stops) || []) if (!hex(s[1])) bad.push(`material ${name} has a stop that is not a hex color`);
  }

  const parts = data.parts || {};
  function walk(layers, where, ids) {
    for (const l of layers || []) {
      for (const [k, v] of Object.entries(l)) {
        if (!LAYER_KEYS.has(k)) bad.push(`${where} layer ${l.id} has a field "${k}" the format does not know (no text may be drawn)`);
        if (typeof v === 'string' && k in STRING_OK && STRING_OK[k] && !STRING_OK[k].test(v)) bad.push(`${where} layer ${l.id}: "${k}" is not an allowed value`);
        if (typeof v === 'string' && !(k in STRING_OK)) bad.push(`${where} layer ${l.id} holds a string in "${k}"`);
      }
      // Nested objects (grain, wear, bevel, needle, highlight, halo, dark) may hold numbers, booleans and references only.
      const nested = JSON.stringify([l.grain, l.wear, l.bevel, l.needle, l.highlight, l.halo, l.dark]);
      for (const m of nested.matchAll(/"([a-zA-Z]+)":"([^"]*)"/g)) {
        if (!(m[1] in STRING_OK) || (STRING_OK[m[1]] && !STRING_OK[m[1]].test(m[2]))) bad.push(`${where} layer ${l.id} holds the string "${m[2]}" in "${m[1]}"`);
      }
      if (!LAYER_KINDS.includes(l.kind)) bad.push(`${where} layer ${l.id} has an unknown kind ${l.kind}`);
      if (l.d !== undefined) for (const p of pathProblems(l.d)) bad.push(`${where} layer ${l.id}: ${p}`);
      for (const ref of ['material', 'ink', 'face']) if (l[ref] && !mats[l[ref]]) bad.push(`${where} layer ${l.id} names material ${l[ref]}, which does not exist`);
      if (l.kind === 'part' && (!parts[l.part] || !(l.r > 0) || !Array.isArray(l.at))) bad.push(`${where} trim part ${l.id} names part ${l.part}, which does not exist, or lacks at and r`);
      if (l.kind === 'scale' && l.ink && mats[l.ink]) {
        // The scale's ink on the face it is printed on, aged as drawn; and the high-contrast form, black or white.
        const fm = mats[l.face || 'dial-face'];
        if (fm) {
          const c = contrast(aged(fm), aged(mats[l.ink]));
          if (c < 4.5) bad.push(`${where} scale: ${l.ink} on ${l.face || 'dial-face'} is ${c.toFixed(2)}:1, under 4.5:1`);
          const hc = Math.max(contrast(hex(fm.base), [0, 0, 0]), contrast(hex(fm.base), [255, 255, 255]));
          if (hc < 7) bad.push(`${where} scale: the high-contrast scale on the plain ${l.face || 'dial-face'} is ${hc.toFixed(2)}:1, under 7:1`);
        }
      }
      if (l.needle && l.needle.material && !mats[l.needle.material]) bad.push(`${where} needle names material ${l.needle.material}`);
      if (l.kind === 'fretwork' && !ids.has(l.cloth)) bad.push(`${where} fretwork ${l.id} sits over ${l.cloth}, which is not drawn before it`);
      for (const sh of list(l.highlight)) sheenProblems(sh, `${where} layer ${l.id}`, bad);
      if (l.kind === 'lamp' && l.spill && !ids.has(l.spill)) bad.push(`${where} lamp spills on ${l.spill}, which is not drawn before it`);
      ids.add(l.id);
      if (l.layers) walk(l.layers, where, ids);
    }
  }
  for (const [name, p] of Object.entries(parts)) walk(p.layers, `part ${name}`, new Set());

  for (const id of set) {
    const r = radios[id];
    if (!r) continue;
    if (typeof r.name !== 'string' || !r.name) bad.push(`${id} has no menu name`);
    if (!Array.isArray(r.viewBox) || r.viewBox[0] !== 1000) bad.push(`${id}'s viewBox is not 1000 wide`);
    walk(r.layers, id, new Set());
    // Drawn whole (§1.1): every layer, shadows with their blur, lies inside the viewBox, so nothing is cropped by it.
    const [W, Hh] = r.viewBox || [0, 0];
    for (const l of r.layers) {
      const e = extent(l);
      if (e && (e[0] < -0.5 || e[1] < -0.5 || e[2] > W + 0.5 || e[3] > Hh + 0.5)) bad.push(`${id} layer ${l.id} reaches past the viewBox (${e.map(Math.round)}): the radio would be cropped`);
    }
    for (const c of r.controls || []) {
      const rr = c.r || Math.max(c.w || 0, c.h || 0) / 2;
      if (c.at[0] - rr < 0 || c.at[1] - rr < 0 || c.at[0] + rr > W || c.at[1] + rr > Hh) bad.push(`${id} control ${c.id} reaches past the viewBox`);
    }
    const ctl = r.controls || [];
    const count = (v) => ctl.filter(c => c.verb === v).length;
    if (count('power-volume') + count('power') !== 1) bad.push(`${id} must carry exactly one power control`);
    if (count('tune') !== 1) bad.push(`${id} must carry exactly one tune control`);
    if (r.layers.filter(l => l.kind === 'scale').length !== 1) bad.push(`${id} must have exactly one dial scale`);
    if (count('preset') && count('preset') !== 6) bad.push(`${id} has ${count('preset')} push buttons, not six`);
    if ((count('sleep') || count('time')) && !(count('sleep') === 1 && count('time') === 1)) bad.push(`${id}: a sleep knob and a clock come together`);
    for (const c of ctl) {
      if (!CONTROL_VERBS[c.kind] || !CONTROL_VERBS[c.kind].includes(c.verb)) bad.push(`${id} control ${c.id}: ${c.kind} cannot carry ${c.verb}`);
      if (c.part && !parts[c.part]) bad.push(`${id} control ${c.id} names part ${c.part}, which does not exist`);
      if (c.kind === 'knob' && !(c.hitR >= c.r)) bad.push(`${id} control ${c.id}: hitR is smaller than the knob`);
      if ((c.kind === 'thumbwheel' || c.kind === 'toggle') && !(c.w > 0 && c.h > 0 && c.hitR >= Math.max(c.w, c.h) / 2)) bad.push(`${id} control ${c.id}: a ${c.kind} needs w, h and a hitR at least half its size`);
      const dv = (c.detents || []).map(d => d.value);
      const need = { 'power-volume': ['off', 'on'], power: ['off', 'on'], tone: ['off', 'on'], band: ['episode', 'stations'], sleep: ['off', 'end'] }[c.verb];
      if (need && need.some(v => !dv.includes(v))) bad.push(`${id} control ${c.id} lacks the ${need.join('/')} detents`);
      if (c.verb === 'sleep') for (const m of data.numbers.sleepMinutes || []) if (!dv.includes(String(m))) bad.push(`${id} sleep knob lacks the ${m} minute detent`);
      if (c.verb === 'power-volume' && !c.range) bad.push(`${id} control ${c.id} has no volume range`);
      for (const v of Object.values(c)) if (typeof v === 'string' && !/^[a-z0-9-]+$/.test(v)) bad.push(`${id} control ${c.id} holds the string "${v}"`);
    }
    const size = Buffer.byteLength(JSON.stringify(r));
    if (size > 20480) bad.push(`${id} is ${size} bytes minified, over the 20 KB budget`);
  }

  if (sizes) {
    if (sizes.tiles > 160 * 1024) bad.push(`the tiles are ${sizes.tiles} bytes together, over 160 KB`);
    if (sizes.tiles + sizes.data > 300 * 1024) bad.push(`data and tiles are ${sizes.tiles + sizes.data} bytes, over 300 KB`);
    if (sizes.code > 62 * 1024) bad.push(`js/radio-core.js, js/radio.js and js/radio-mode.js are ${sizes.code} bytes, over 62 KB`);
  }
  return bad;
}

const size = (p) => (fs.existsSync(path.join(ROOT, p)) ? fs.statSync(path.join(ROOT, p)).size : 0);
const sizes = {
  data: size('design-radios.json'),
  tiles: Object.keys(DATA.textures).filter(k => !k.startsWith('$')).reduce((n, k) => n + size(`art/radios/${k}.png`), 0),
  code: size('js/radio-core.js') + size('js/radio.js') + size('js/radio-mode.js'),
};

let passes = 0, failures = 0;
function test(name, fn) {
  try { fn(); passes++; console.log(`  ok    ${name}`); } catch (e) { failures++; console.log(`  FAIL  ${name}\n        ${e.message}`); }
}
const clone = () => JSON.parse(JSON.stringify(DATA));

test('design-radios.json passes every rule of RADIOS-DESIGN §2', () => {
  const bad = validate(DATA, sizes);
  if (bad.length) throw new Error(bad.slice(0, 6).join('\n        '));
});
test('every tile named in textures exists on disk', () => {
  for (const k of Object.keys(DATA.textures)) if (!size(`art/radios/${k}.png`)) throw new Error(`art/radios/${k}.png is missing (python3 tools/radio_textures.py)`);
});
test(`budgets: data ${sizes.data} B, tiles ${sizes.tiles} B, code ${sizes.code} B`, () => {
  if (!sizes.code) throw new Error('no radio code found');
});
test('negative control: a layer with a text field fails', () => {
  const d = clone(); d.radios[d.set[0]].layers[1].text = 'ACME';
  if (!validate(d).some(p => /"text"/.test(p))) throw new Error('a text field passed');
});
test('negative control: a string smuggled into a nested field fails', () => {
  const d = clone(); d.radios[d.set[0]].layers[1].grain = { angleDeg: 0, caption: 'Model 90' };
  if (!validate(d).some(p => /Model 90/.test(p))) throw new Error('a nested string passed');
});
test('negative control: an A (arc) in a path fails', () => {
  const d = clone(); const l = d.radios[d.set[0]].layers.find(x => x.d); l.d = l.d.replace(/ Z$/, ' A 10 10 0 0 1 20 20 Z');
  if (!validate(d).some(p => /M L C Q Z/.test(p))) throw new Error('an arc passed');
});
test('negative control: a radio over 20 KB fails', () => {
  const d = clone(); const r = d.radios[d.set[0]];
  for (let i = 0; i < 400; i++) r.layers.push({ id: `pad${i}`, kind: 'rect', x: 0, y: 0, w: 1, h: 1, material: 'walnut' });
  if (!validate(d).some(p => /20 KB/.test(p))) throw new Error('an oversized radio passed');
});
test('negative control: a pairing row naming a radio not in set fails', () => {
  const d = clone(); d.pairing.rows[0].radio = 'crystal';
  if (!validate(d).some(p => /not in set/.test(p))) throw new Error('an undrawn radio in pairing passed');
});
test('negative control: a second tune control fails', () => {
  const d = clone(); const r = d.radios[d.set[0]]; r.controls.push({ ...r.controls.find(c => c.verb === 'tune'), id: 'tune2' });
  if (!validate(d).some(p => /exactly one tune/.test(p))) throw new Error('two tune controls passed');
});
test('negative control: a layer that runs past the viewBox (the R3 console grille) fails', () => {
  const d = clone(); const r = d.radios.console;
  r.layers.push({ id: 'spill-over', kind: 'path', d: `M 186 800 L 242 800 L 242 ${r.viewBox[1] + 114} L 186 ${r.viewBox[1] + 114} Z`, material: 'walnut' });
  if (!validate(d).some(p => /past the viewBox/.test(p))) throw new Error('a cropped layer passed');
});
test('negative control: a sheen of an unknown kind fails', () => {
  const d = clone(); d.materials.walnut.sheen = [{ kind: 'swirl', opacity: 0.2 }];
  if (!validate(d).some(p => /unknown kind swirl/.test(p))) throw new Error('an unknown sheen passed');
});
test('negative control: dial ink too pale fails', () => {
  const d = clone(); d.materials['dial-ink'].base = '#c9b48a';
  if (!validate(d).some(p => /4\.5:1/.test(p))) throw new Error('a pale ink passed');
});
test('negative control: engraved fill darkened on the battery set\'s black panel fails', () => {
  const d = clone(); d.materials['engrave-fill'].base = '#4a4038';
  if (!validate(d).some(p => /engrave-fill on phenolic/.test(p))) throw new Error('a dark ink on a dark panel passed');
});
test('negative control: a trim part that does not exist fails', () => {
  const d = clone(); d.radios.boxset.layers.find(l => l.kind === 'part').part = 'knob-missing';
  if (!validate(d).some(p => /trim part/.test(p))) throw new Error('a missing part passed');
});
test('negative control: a toggle without its off detent fails', () => {
  const d = clone(); const c = d.radios.boxset.controls.find(x => x.kind === 'toggle'); c.detents = c.detents.filter(x => x.value !== 'off');
  if (!validate(d).some(p => /off\/on detents/.test(p))) throw new Error('a toggle with no off passed');
});

console.log(failures ? `FAIL: ${failures} of ${passes + failures}` : `PASS: ${passes} radio data checks`);
process.exitCode = failures ? 1 : 0;
