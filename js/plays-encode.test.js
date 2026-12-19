/**
 * The finished file's containers (PLAYS-DESIGN §2.14 rule 6), run against the SHIPPED js/plays-encode.js with
 * synthetic encoded packets, so no browser encoder is needed. Each file is read back by a reader written here,
 * independently of the writer: the MP4 box tree and its sample tables (stts, stsc, stsz, stco) against mdat;
 * every Ogg page's CRC, its lacing, the granule positions, OpusHead and OpusTags.
 *   node js/plays-encode.test.js
 * Mutants (built from the source below, each must fail): a chunk offset that forgets the mdat header; a CRC
 * polynomial one bit off; the last page's granule not trimmed to the length.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, 'plays-encode.js'), 'utf8');
const load = (src) => vm.runInNewContext(`${src}\n;PlaysEncode`, { TextEncoder, Uint8Array, DataView, BigInt, Math, Error, String, Map });

let passes = 0, failures = 0;
function ok(cond, name) { if (cond) passes++; else { failures++; console.log(`FAIL ${name}`); } }
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

/* ---- an independent MP4 reader ---- */
const be32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const tag = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
function children(b, start, end) {
  const out = [];
  for (let at = start; at < end;) {
    const size = be32(b, at);
    if (size < 8 || at + size > end) throw new Error(`bad box at ${at}`);
    out.push({ type: tag(b, at + 4), at, size });
    at += size;
  }
  return out;
}
function path4(b, names) {
  let start = 0, end = b.length, hit = null;
  for (const n of names) {
    hit = children(b, start, end).find((c) => c.type === n);
    if (!hit) throw new Error(`no ${n}`);
    start = hit.at + 8; end = hit.at + hit.size;
  }
  return hit;
}
/** Problems with an .m4a, or [] when its tables agree with its data. */
function readMp4(b, packets) {
  const bad = [];
  const top = children(b, 0, b.length).map((c) => c.type);
  if (top.join() !== 'ftyp,moov,mdat') bad.push(`top ${top}`);
  const stbl = ['moov', 'trak', 'mdia', 'minf', 'stbl'];
  const body = (n) => { const x = path4(b, [...stbl, n]); return b.subarray(x.at + 12, x.at + x.size); };
  const stsz = body('stsz');
  const count = be32(stsz, 4);
  const sizes = be32(stsz, 0) ? Array(count).fill(be32(stsz, 0)) : Array.from({ length: count }, (_, i) => be32(stsz, 8 + 4 * i));
  const stco = body('stco');
  const offsets = Array.from({ length: be32(stco, 0) }, (_, i) => be32(stco, 4 + 4 * i));
  const stsc = body('stsc');
  const rows = Array.from({ length: be32(stsc, 0) }, (_, i) => [be32(stsc, 4 + 12 * i), be32(stsc, 8 + 12 * i)]);
  const per = offsets.map((_, c) => rows.filter((r) => r[0] <= c + 1).pop()[1]);
  const stts = body('stts');
  const durations = [];
  for (let i = 0; i < be32(stts, 0); i++) for (let k = 0; k < be32(stts, 4 + 8 * i); k++) durations.push(be32(stts, 8 + 8 * i));
  if (durations.length !== count) bad.push(`stts ${durations.length} vs stsz ${count}`);
  if (per.reduce((a, n) => a + n, 0) !== count) bad.push('stsc does not place every sample');
  const mdat = path4(b, ['mdat']);
  let k = 0;
  offsets.forEach((off, c) => {
    if (off < mdat.at + 8 || off >= mdat.at + mdat.size) bad.push(`chunk ${c + 1} at ${off} is outside mdat`);
    let at = off;
    for (let i = 0; i < per[c]; i++, k++) {
      const want = packets[k];
      if (!want || sizes[k] !== want.length || !b.subarray(at, at + sizes[k]).every((x, j) => x === want[j])) { bad.push(`sample ${k} is not packet ${k}`); return; }
      at += sizes[k];
    }
  });
  const mdhd = path4(b, ['moov', 'trak', 'mdia', 'mdhd']);
  const mediaDuration = be32(b, mdhd.at + 24);
  if (mediaDuration !== durations.reduce((a, d) => a + d, 0)) bad.push('mdhd duration is not the sum of stts');
  const elst = path4(b, ['moov', 'trak', 'edts', 'elst']);
  const stsd = path4(b, [...stbl, 'stsd']);
  const entry = b.subarray(stsd.at + 16, stsd.at + stsd.size);
  return { bad, mediaDuration, segment: be32(b, elst.at + 16), mediaTime: be32(b, elst.at + 20), entry: tag(entry, 4),
           channels: (entry[24] << 8) | entry[25], rate: be32(entry, 32) >>> 16, esds: tag(entry, 40) };
}

/* ---- an independent Ogg reader ---- */
function crcOgg(bytes) {
  let c = 0;
  for (const x of bytes) {
    c ^= x << 24;
    for (let i = 0; i < 8; i++) c = (c & 0x80000000) ? ((c << 1) ^ 0x04c11db7) >>> 0 : (c << 1) >>> 0;
  }
  return c >>> 0;
}
function readOgg(b) {
  const bad = [], pages = [], packets = [];
  let cur = [];
  for (let at = 0; at < b.length;) {
    if (tag(b, at) !== 'OggS') { bad.push(`no OggS at ${at}`); break; }
    const dv = new DataView(b.buffer, b.byteOffset + at);
    const n = b[at + 26];
    const lacing = [...b.subarray(at + 27, at + 27 + n)];
    const size = 27 + n + lacing.reduce((a, x) => a + x, 0);
    const copy = b.slice(at, at + size); copy.fill(0, 22, 26);
    if (crcOgg(copy) !== dv.getUint32(22, true)) bad.push(`page ${pages.length} CRC`);
    let o = at + 27 + n, done = 0;
    for (const v of lacing) { cur.push(...b.subarray(o, o + v)); o += v; if (v < 255) { packets.push(Uint8Array.from(cur)); cur = []; done++; } }
    pages.push({ flags: b[at + 5], granule: Number(dv.getBigInt64(6, true)), serial: dv.getUint32(14, true), seq: dv.getUint32(18, true), done });
    at += size;
  }
  return { bad, pages, packets };
}

/* ---- synthetic packets ---- */
const packet = (n, seed, first = 0) => Uint8Array.from({ length: n }, (_, i) => (i === 0 && first ? first : (i * 31 + seed * 7) & 0xff));
const aacPackets = Array.from({ length: 101 }, (_, i) => packet(150 + (i * 37) % 200, i));
/** Opus TOC 0xF8: CELT, 20 ms, one frame (RFC 6716 table 2), so 960 samples a packet. One packet is 600 bytes, to lace past 255. */
const opusPackets = Array.from({ length: 160 }, (_, i) => packet(i === 7 ? 600 : 60 + (i % 40), i, 0xf8));

function checkMp4(E, label) {
  const bytes = E.mp4(aacPackets.map((data) => ({ data })), { sampleRate: 48000, skip: 2112, length: 101 * 1024 - 3000 });
  const r = readMp4(bytes, aacPackets);
  eq(r.bad, [], `${label}: the box tree and sample tables agree with mdat`);
  eq([r.entry, r.esds, r.channels, r.rate], ['mp4a', 'esds', 1, 48000], `${label}: one mono AAC entry at 48 kHz`);
  eq([r.mediaDuration, r.mediaTime, r.segment], [101 * 1024, 2112, 101 * 1024 - 3000], `${label}: the edit list cuts the priming and the tail`);
  return r.bad.length === 0;
}
function checkOgg(E, label) {
  const length = 160 * 960 - 1000;
  const bytes = E.ogg(opusPackets.map((data) => ({ data })), { preSkip: 312, length, title: 'Adelphi, Scene II' });
  const r = readOgg(bytes);
  eq(r.bad, [], `${label}: every page's CRC`);
  const head = r.packets[0];
  eq([String.fromCharCode(...head.subarray(0, 8)), head[8], head[9], head[10] | (head[11] << 8)], ['OpusHead', 1, 1, 312], `${label}: OpusHead, mono, the pre-skip`);
  const tags = new TextDecoder().decode(r.packets[1]);
  ok(tags.startsWith('OpusTags') && tags.includes('TITLE=Adelphi, Scene II'), `${label}: OpusTags carry the title`);
  eq(r.packets.slice(2).map((p) => p.length), opusPackets.map((p) => p.length), `${label}: every packet back whole, 600 bytes laced across three segments`);
  eq([r.pages[0].flags, r.pages[0].granule, r.pages[1].granule, r.pages[r.pages.length - 1].flags], [2, 0, 0, 4], `${label}: begins, headers at granule 0, ends`);
  ok(r.pages.every((p, i) => p.seq === i && p.serial === r.pages[0].serial), `${label}: pages numbered in order on one stream`);
  let sum = 0;
  const granules = r.pages.slice(2).map((p, i, all) => { sum += p.done * 960; return i === all.length - 1 ? null : sum; });
  ok(r.pages.slice(2, -1).every((p, i) => p.granule === granules[i]), `${label}: each page's granule is the samples finished through it`);
  eq(r.pages[r.pages.length - 1].granule, 312 + length, `${label}: the last granule is the pre-skip plus the length`);
  return r.bad.length === 0 && r.pages[r.pages.length - 1].granule === 312 + length;
}

const E = load(SRC);
checkMp4(E, 'mp4');
checkOgg(E, 'ogg');
eq([...E.aacConfig(48000, 1)], [0x11, 0x88], 'AudioSpecificConfig for AAC-LC, 48 kHz, mono');
eq([0xf8, 0xe0, 0x0b, 0x69].map((t) => E.opusSamples(Uint8Array.of(t, 0x03))), [960, 120, 2880, 1920], 'Opus TOC durations');
eq(E.oggCrc(new TextEncoder().encode('123456789')), 0x89a1897f, 'the Ogg CRC of the check string');
ok((() => { try { E.mp4([], { sampleRate: 48000 }); return false; } catch { return true; } })(), 'no packets is refused');

const mutants = [
  ['a chunk offset that forgets the mdat header', 'ftyp.length + moovSize + 8', 'ftyp.length + moovSize + 0', checkMp4],
  ['a CRC polynomial one bit off', '0x04c11db7', '0x04c11db6', checkOgg],
  ['the last granule not trimmed', 'granule: last ? end : granule', 'granule: granule', checkOgg],
];
for (const [name, from, to, check] of mutants) {
  ok(SRC.includes(from), `mutant "${name}" finds its line`);
  const before = failures;
  const quiet = console.log;
  console.log = () => {};
  let caught = false;
  try { check(load(SRC.replace(from, to)), name); } catch { caught = true; }
  console.log = quiet;
  const killed = caught || failures > before;
  failures = before;
  ok(killed, `mutant "${name}" fails the tests`);
}

console.log(`${failures ? 'FAIL' : 'PASS'}: ${passes} passed, ${failures} failed (plays-encode)`);
process.exit(failures ? 1 : 0);
