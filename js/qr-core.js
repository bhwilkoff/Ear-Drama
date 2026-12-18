/**
 * A QR code for a link (ISO/IEC 18004): byte mode, error correction M, versions 1 to 10 (up to 213
 * bytes, far past any link the app shares), the mask chosen by the standard's penalty score. No DOM:
 * `encode` answers the modules, `path` the SVG path of the dark ones. Written here because the site
 * loads no third-party code (tools/test_no_third_party_code.mjs).
 */
const QRCore = (() => {
  'use strict';
  /** Per version at level M: error-correction codewords per block, then the data codewords of each block. */
  const BLOCKS = [null,
    [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]],
    [16, [27, 27, 27, 27]], [18, [31, 31, 31, 31]], [22, [38, 38, 39, 39]], [22, [36, 36, 36, 37, 37]], [26, [43, 43, 43, 43, 44]]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const MAX_VERSION = 10;
  const QUIET = 4;

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  /** The Reed-Solomon remainder of `data` for `n` error-correction codewords. */
  function remainder(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(gen.length + 1).fill(0);
      for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= mul(gen[j], EXP[i]); }
      gen = next;
    }
    const rem = new Array(n).fill(0);
    for (const b of data) {
      const f = b ^ rem.shift();
      rem.push(0);
      for (let j = 0; j < n; j++) rem[j] ^= mul(gen[j + 1], f);
    }
    return rem;
  }

  const capacity = (v) => BLOCKS[v][1].reduce((a, b) => a + b, 0);
  const countBits = (v) => (v < 10 ? 8 : 16);
  /** The smallest version that holds `n` bytes, or 0 when none here does. */
  function versionFor(n) {
    for (let v = 1; v <= MAX_VERSION; v++) if (4 + countBits(v) + 8 * n <= 8 * capacity(v)) return v;
    return 0;
  }

  /** The data and error-correction codewords in the order they are laid down. */
  function codewords(bytes, v) {
    const total = capacity(v);
    const bits = [];
    const put = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
    put(4, 4);
    put(bytes.length, countBits(v));
    for (const b of bytes) put(b, 8);
    put(0, Math.min(4, total * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) data.push(pad);
    const [ec, sizes] = BLOCKS[v];
    const blocks = [];
    let at = 0;
    for (const n of sizes) { const d = data.slice(at, at + n); at += n; blocks.push({ d, e: remainder(d, ec) }); }
    const out = [];
    for (let i = 0; i < sizes[sizes.length - 1]; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
    for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.e[i]);
    return out;
  }

  /** A BCH remainder: `value` shifted past `bits` places and reduced by `poly`. */
  function bch(value, poly, bits) {
    let r = value << bits;
    for (let i = 31 - Math.clz32(r); i >= bits; i = 31 - Math.clz32(r)) r ^= poly << (i - bits);
    return r;
  }
  const formatBits = (mask) => ((mask << 10) | bch(mask, 0x537, 10)) ^ 0x5412;
  const versionBits = (v) => (v << 12) | bch(v, 0x1f25, 12);

  const MASKS = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];

  /** The function patterns of a version: `m` the modules, `fn` which of them carry no data. */
  function frame(v) {
    const size = 17 + 4 * v;
    const m = Array.from({ length: size }, () => new Uint8Array(size));
    const fn = Array.from({ length: size }, () => new Uint8Array(size));
    const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = dark ? 1 : 0; fn[y][x] = 1; } };
    const finder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    const centers = ALIGN[v];
    for (const cy of centers) for (const cx of centers) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    for (let i = 0; i < 9; i++) { set(8, i, i === 6); set(i, 8, i === 6); }
    for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, i === 7); }
    if (v >= 7) {
      const bits = versionBits(v);
      for (let i = 0; i < 18; i++) {
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        set(a, b, (bits >>> i) & 1); set(b, a, (bits >>> i) & 1);
      }
    }
    return { size, m, fn };
  }

  function placeFormat(m, size, mask) {
    const bits = formatBits(mask);
    const bit = (i) => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) m[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) m[size - 15 + i][8] = bit(i);
  }

  /** The standard's four penalty rules. */
  function penalty(m, size) {
    let score = 0;
    const runs = (get) => {
      for (let a = 0; a < size; a++) {
        let run = 1;
        for (let b = 1; b <= size; b++) {
          if (b < size && get(a, b) === get(a, b - 1)) { run += 1; continue; }
          if (run >= 5) score += run - 2;
          run = 1;
        }
        for (let b = 0; b + 10 < size; b++) {
          const s = [];
          for (let k = 0; k < 11; k++) s.push(get(a, b + k));
          const key = s.join('');
          if (key === '10111010000' || key === '00001011101') score += 40;
        }
      }
    };
    runs((a, b) => m[a][b]);
    runs((a, b) => m[b][a]);
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
    }
    let dark = 0;
    for (const row of m) for (const c of row) dark += c;
    score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
    return score;
  }

  /**
   * The code for `text` (UTF-8): `{ version, size, mask, modules }`, `modules[y][x]` 1 for dark; null when
   * it is longer than version 10 holds. `mask` (0 to 7) is chosen by penalty unless given.
   */
  function encode(text, { mask = null } = {}) {
    const bytes = [...new TextEncoder().encode(String(text))];
    const version = versionFor(bytes.length);
    if (!version) return null;
    const words = codewords(bytes, version);
    const { size, m, fn } = frame(version);
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (fn[y][x]) continue;
        if (i < words.length * 8) m[y][x] = (words[i >>> 3] >>> (7 - (i & 7))) & 1;
        i += 1;
      }
    }
    const masked = (k) => {
      const out = m.map((row) => Uint8Array.from(row));
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[k](x, y)) out[y][x] ^= 1;
      placeFormat(out, size, k);
      return out;
    };
    let best = null;
    for (let k = 0; k < 8; k++) {
      if (mask !== null && k !== mask) continue;
      const out = masked(k);
      const score = penalty(out, size);
      if (!best || score < best.score) best = { mask: k, modules: out, score };
    }
    return { version, size, mask: best.mask, modules: best.modules };
  }

  /** The dark modules as one SVG path, in module units, inside a viewBox that includes the quiet zone. */
  function path(code) {
    let d = '';
    for (let y = 0; y < code.size; y++) {
      for (let x = 0; x < code.size; x++) {
        if (!code.modules[y][x]) continue;
        let w = 1;
        while (x + w < code.size && code.modules[y][x + w]) w += 1;
        d += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`;
        x += w;
      }
    }
    return { d, box: code.size + 2 * QUIET };
  }

  return { encode, path, formatBits, versionBits, remainder, QUIET, MAX_VERSION };
})();
if (typeof module !== 'undefined') module.exports = QRCore;
