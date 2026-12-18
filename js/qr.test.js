/**
 * The QR encoder (js/qr-core.js), held to ISO/IEC 18004 by things this file knows independently:
 * the standard's own format strings for level M, the finder and timing patterns, a decoder written
 * here (format read back, unmasked, de-interleaved, every block's Reed-Solomon syndromes zero, the
 * bytes read out), and a reference matrix made by another encoder (qrencode 4.1.1, `-l M -8 -v 2 -m 0
 * -t ASCII`, kept in qr.test.ref.json) for a fixed link. Runs the SHIPPED file.
 *
 *   node js/qr.test.js
 */
'use strict';
const assert = require('node:assert');
const Q = require('./qr-core.js');

/* Table C.1 of the standard, level M, masks 0 to 7. */
const FORMAT_M = ['101010000010010', '101000100100101', '101111001111100', '101101101001011',
  '100010111111001', '100000011001110', '100111110010111', '100101010100000'];
FORMAT_M.forEach((bits, k) => assert.strictEqual(Q.formatBits(k).toString(2).padStart(15, '0'), bits, `format bits, mask ${k}`));
/* Table D.1: version 7 is 000111110010010100. */
assert.strictEqual(Q.versionBits(7).toString(2).padStart(18, '0'), '000111110010010100', 'version bits, 7');

/* ---- A decoder of this file's own ---- */
const BLOCKS = { 1: [10, [16]], 2: [16, [28]], 3: [26, [44]], 4: [18, [32, 32]], 5: [24, [43, 43]], 6: [16, [27, 27, 27, 27]],
  7: [18, [31, 31, 31, 31]], 8: [22, [38, 38, 39, 39]], 9: [22, [36, 36, 36, 37, 37]], 10: [26, [43, 43, 43, 43, 44]] };
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2,
  (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];
/* GF(256) by slow multiplication, sharing nothing with the encoder's tables. */
function gmul(a, b) { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a <<= 1; if (a & 0x100) a ^= 0x11d; } return r; }
function gpow(n) { let r = 1; for (let i = 0; i < n; i++) r = gmul(r, 2); return r; }

function isFunction(v, size, x, y) {
  if ((x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8)) return true;
  if (x === 6 || y === 6) return true;
  if (v >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6))) return true;
  for (const cy of ALIGN[v]) for (const cx of ALIGN[v]) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
    if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) return true;
  }
  return false;
}

function decode(m) {
  const size = m.length;
  const v = (size - 17) / 4;
  assert.ok(Number.isInteger(v) && BLOCKS[v], `a size this decoder knows: ${size}`);
  // Format, the copy beside the top-left finder, most significant bit first (Figure 25).
  const at = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  const f1 = at.map(([x, y]) => m[y][x]).reverse().join('');
  const f2 = [...Array(7).keys()].map((i) => m[size - 1 - i][8]).concat([...Array(8).keys()].map((i) => m[8][size - 8 + i])).join('');
  assert.strictEqual(f2, f1, 'the two format copies agree');
  const mask = FORMAT_M.indexOf(f1);
  assert.ok(mask >= 0, `format is a level M string: ${f1}`);
  assert.strictEqual(m[size - 8][8], 1, 'the dark module');
  const bits = [];
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let k = 0; k < size; k++) {
      const y = up ? size - 1 - k : k;
      for (const x of [right, right - 1]) if (!isFunction(v, size, x, y)) bits.push(m[y][x] ^ (MASK[mask](x, y) === 0 ? 1 : 0));
    }
    up = !up;
  }
  const [ec, sizes] = BLOCKS[v];
  const total = sizes.reduce((a, b) => a + b, 0) + ec * sizes.length;
  assert.ok(bits.length >= total * 8 && bits.length - total * 8 < 8, `data modules: ${bits.length} for ${total} codewords`);
  const words = [];
  for (let i = 0; i < total; i++) words.push(parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const blocks = sizes.map(() => []);
  let w = 0;
  for (let i = 0; i < sizes[sizes.length - 1]; i++) sizes.forEach((n, b) => { if (i < n) blocks[b].push(words[w++]); });
  for (let i = 0; i < ec; i++) sizes.forEach((n, b) => blocks[b].push(words[w++]));
  blocks.forEach((block, b) => {
    for (let s = 0; s < ec; s++) {
      let acc = 0;
      for (const c of block) acc = gmul(acc, gpow(s)) ^ c;
      assert.strictEqual(acc, 0, `block ${b}: syndrome ${s} is zero`);
    }
  });
  const data = blocks.flatMap((block, b) => block.slice(0, sizes[b]));
  const stream = data.map((c) => c.toString(2).padStart(8, '0')).join('');
  assert.strictEqual(stream.slice(0, 4), '0100', 'byte mode');
  const lenBits = v < 10 ? 8 : 16;
  const n = parseInt(stream.slice(4, 4 + lenBits), 2);
  const out = [];
  for (let i = 0; i < n; i++) out.push(parseInt(stream.slice(4 + lenBits + i * 8, 12 + lenBits + i * 8), 2));
  return { text: new TextDecoder().decode(Uint8Array.from(out)), mask, version: v };
}

function finders(code) {
  const { size, modules: m } = code;
  const ring = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
  for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    for (let y = 0; y < 7; y++) assert.strictEqual([...m[oy + y].slice(ox, ox + 7)].join(''), ring[y], `finder at ${ox},${oy} row ${y}`);
  }
  for (let i = 0; i < 8; i++) {
    assert.strictEqual(m[7][i] + m[i][7] + m[7][size - 1 - i] + m[i][size - 8] + m[size - 8][i] + m[size - 1 - i][7], 0, 'separators are light');
  }
  for (let i = 8; i < size - 8; i++) { assert.strictEqual(m[6][i], (i + 1) % 2, 'timing row'); assert.strictEqual(m[i][6], (i + 1) % 2, 'timing column'); }
}

const LINKS = ['https://eardrama.org/read/7K3M9Q', 'https://eardrama.org/parts#class=ABCD2345', 'https://eardrama.org/read/7K3M9Q#class=ABCD2345',
  'a', 'x'.repeat(14), 'x'.repeat(15), 'café · naïve', 'v'.repeat(70), 'u'.repeat(100), 'y'.repeat(107), 't'.repeat(140), 'z'.repeat(180), 'w'.repeat(213)];
const versions = new Set();
for (const text of LINKS) {
  const code = Q.encode(text);
  assert.ok(code, `encodes ${text.length} characters`);
  assert.strictEqual(code.size, 17 + 4 * code.version);
  finders(code);
  const back = decode(code.modules.map((r) => [...r]));
  assert.strictEqual(back.text, text, `reads back: ${text.slice(0, 30)}`);
  assert.strictEqual(back.mask, code.mask);
  versions.add(code.version);
  for (let k = 0; k < 8; k++) assert.strictEqual(decode(Q.encode(text, { mask: k }).modules.map((r) => [...r])).text, text, `mask ${k}`);
}
assert.strictEqual(Q.encode('x'.repeat(14)).version, 1, '14 bytes fit version 1');
assert.strictEqual(Q.encode('x'.repeat(15)).version, 2, '15 bytes need version 2');
assert.strictEqual(Q.encode('https://eardrama.org/read/7K3M9Q#class=ABCD2345').version, 4, 'a class room link is version 4');
assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((v) => versions.has(v)), `versions covered: ${[...versions]}`);
assert.strictEqual(Q.encode('w'.repeat(214)), null, 'past version 10 is refused, never truncated');

/* The decoder is no rubber stamp: one flipped data module fails a syndrome. */
{
  const m = Q.encode(LINKS[0]).modules.map((r) => [...r]);
  m[m.length - 1][m.length - 1] ^= 1;
  assert.throws(() => decode(m), /syndrome/, 'a flipped module is caught');
}

/* Another encoder's matrix for the same link, version 2, level M, byte mode (qrencode 4.1.1, which picked the mask the file names). */
const REF = require('./qr.test.ref.json');
{
  const ours = Q.encode(REF.text, { mask: REF.mask });
  assert.strictEqual(ours.version, REF.version);
  assert.deepStrictEqual(ours.modules.map((r) => [...r].join('')), REF.rows, 'equals the reference encoder, module for module');
}

/* The path: every dark module covered once, inside the quiet zone. */
{
  const code = Q.encode(LINKS[0]);
  const { d, box } = Q.path(code);
  assert.strictEqual(box, code.size + 8, 'four modules of quiet zone on each side');
  const seen = code.modules.map((r) => new Uint8Array(r.length));
  for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(w); i++) seen[y - 4][x - 4 + i] += 1;
  assert.deepStrictEqual(seen.map((r) => [...r]), code.modules.map((r) => [...r]), 'the path draws the modules');
}
console.log(`qr: PASS (${LINKS.length} texts, versions ${[...versions].sort((a, b) => a - b).join(', ')})`);
