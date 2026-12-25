/**
 * The finished file (Decision 100, PLAYS-DESIGN §2.14 rule 6, WEB-DESIGN §4.10d item 8).
 * `encode(samples, rate, title, { onProgress })` resolves to `{ blob, name, mime, kind }`, taking the first rung
 * the browser's own AudioEncoder supports: AAC-LC in MP4 (.m4a), else Opus in Ogg (.ogg), else the 16-bit WAV.
 * Both containers are written here (no package, AGENTS.md); `mp4` and `ogg` are pure and tested without a browser.
 */
const PlaysEncode = (() => {
  'use strict';

  const RUNGS = [
    { kind: 'm4a', mime: 'audio/mp4', config: { codec: 'mp4a.40.2', numberOfChannels: 1, bitrate: 96000 } },
    { kind: 'ogg', mime: 'audio/ogg', config: { codec: 'opus', numberOfChannels: 1, bitrate: 64000 } },
  ];

  /* ---- bytes ---- */

  function concat(parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  const utf8 = (s) => new TextEncoder().encode(s);
  function u(bytes, value, little = false) {
    const b = new Uint8Array(bytes);
    const v = new DataView(b.buffer);
    if (bytes === 1) v.setUint8(0, value);
    else if (bytes === 2) v.setUint16(0, value, little);
    else if (bytes === 4) v.setUint32(0, value >>> 0, little);
    else v.setBigUint64(0, BigInt(value), little);
    return b;
  }

  /* ---- MP4 (ISO/IEC 14496-12 and -14), moov before mdat ---- */

  const box = (type, ...body) => { const c = concat(body); return concat([u(4, c.length + 8), ascii(type), c]); };
  const full = (type, version, flags, ...body) => box(type, u(1, version), u(4, flags).subarray(1), ...body);
  const MATRIX = concat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map((x) => u(4, x)));
  const descriptor = (tag, ...body) => {
    const c = concat(body);
    return concat([u(1, tag), Uint8Array.of(0x80 | ((c.length >> 21) & 0x7f), 0x80 | ((c.length >> 14) & 0x7f), 0x80 | ((c.length >> 7) & 0x7f), c.length & 0x7f), c]);
  };
  const FREQ = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
  /** AudioSpecificConfig for AAC-LC when the encoder hands none back. */
  function aacConfig(sampleRate, channels) {
    const i = FREQ.indexOf(sampleRate);
    if (i < 0) throw new Error(`no AAC frequency index for ${sampleRate}`);
    return Uint8Array.of((2 << 3) | (i >> 1), ((i & 1) << 7) | (channels << 3));
  }
  function runs(values) {
    const out = [];
    for (const v of values) { const last = out[out.length - 1]; if (last && last[1] === v) last[0]++; else out.push([1, v]); }
    return out;
  }

  /**
   * An .m4a from AAC packets: `packets` are `{ data: Uint8Array, duration }` (duration in samples, default 1024);
   * `skip` samples of encoder priming are cut by an edit list and `length` is the samples a person hears.
   */
  function mp4(packets, { sampleRate, channels = 1, asc = null, bitrate = 96000, skip = 0, length = null } = {}) {
    if (!packets.length) throw new Error('no audio to write');
    const sizes = packets.map((p) => p.data.length);
    const durations = packets.map((p) => p.duration || 1024);
    const total = durations.reduce((a, b) => a + b, 0);
    const heard = Math.max(0, Math.min(length == null ? total - skip : length, total - skip));
    const PER_CHUNK = 48;
    const chunks = Math.ceil(packets.length / PER_CHUNK);
    const chunkBytes = [];
    for (let c = 0; c < chunks; c++) chunkBytes.push(sizes.slice(c * PER_CHUNK, (c + 1) * PER_CHUNK).reduce((a, b) => a + b, 0));
    const stscRows = [[1, Math.min(PER_CHUNK, packets.length)]];
    const tail = packets.length % PER_CHUNK;
    if (chunks > 1 && tail) stscRows.push([chunks, tail]);

    const ftyp = box('ftyp', ascii('M4A '), u(4, 0), ascii('M4A '), ascii('isom'), ascii('mp42'));
    const moovWith = (offsets) => box('moov',
      full('mvhd', 0, 0, u(4, 0), u(4, 0), u(4, sampleRate), u(4, heard), u(4, 0x10000), u(2, 0x100), new Uint8Array(10), MATRIX, new Uint8Array(24), u(4, 2)),
      box('trak',
        full('tkhd', 0, 3, u(4, 0), u(4, 0), u(4, 1), u(4, 0), u(4, heard), new Uint8Array(8), u(2, 0), u(2, 0), u(2, 0x100), u(2, 0), MATRIX, u(4, 0), u(4, 0)),
        box('edts', full('elst', 0, 0, u(4, 1), u(4, heard), u(4, skip), u(2, 1), u(2, 0))),
        box('mdia',
          full('mdhd', 0, 0, u(4, 0), u(4, 0), u(4, sampleRate), u(4, total), u(2, 0x55c4), u(2, 0)),
          full('hdlr', 0, 0, u(4, 0), ascii('soun'), new Uint8Array(12), utf8('SoundHandler\0')),
          box('minf',
            full('smhd', 0, 0, u(2, 0), u(2, 0)),
            box('dinf', full('dref', 0, 0, u(4, 1), full('url ', 0, 1))),
            box('stbl',
              full('stsd', 0, 0, u(4, 1), box('mp4a',
                new Uint8Array(6), u(2, 1), new Uint8Array(8), u(2, channels), u(2, 16), u(2, 0), u(2, 0), u(4, sampleRate * 65536),
                full('esds', 0, 0, descriptor(3, u(2, 1), u(1, 0),
                  descriptor(4, u(1, 0x40), u(1, 0x15), u(4, 0).subarray(1), u(4, bitrate), u(4, bitrate),
                    descriptor(5, asc || aacConfig(sampleRate, channels))),
                  descriptor(6, u(1, 2)))))),
              full('stts', 0, 0, ...(() => { const r = runs(durations); return [u(4, r.length), ...r.flatMap(([n, d]) => [u(4, n), u(4, d)])]; })()),
              full('stsc', 0, 0, u(4, stscRows.length), ...stscRows.flatMap(([first, n]) => [u(4, first), u(4, n), u(4, 1)])),
              full('stsz', 0, 0, u(4, 0), u(4, sizes.length), ...sizes.map((s) => u(4, s))),
              full('stco', 0, 0, u(4, offsets.length), ...offsets.map((o) => u(4, o))))))));
    const moovSize = moovWith(new Array(chunks).fill(0)).length;
    const mdatStart = ftyp.length + moovSize + 8;
    const offsets = [];
    let at = mdatStart;
    for (const n of chunkBytes) { offsets.push(at); at += n; }
    const media = concat(packets.map((p) => p.data));
    return concat([ftyp, moovWith(offsets), u(4, media.length + 8), ascii('mdat'), media]);
  }

  /* ---- MP4 tags (PLAYS-DESIGN §2.14 rule 11): moov/udta/meta/ilst, as music players read them ---- */

  const ITUNES = { title: '\u00a9nam', artist: '\u00a9ART', comment: '\u00a9cmt' };
  const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

  /** The boxes in `bytes` between `from` and `to`, with the size and header length of each (64-bit and to-the-end sizes too). */
  function boxes(bytes, from, to) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const out = [];
    for (let at = from; at + 8 <= to;) {
      let size = v.getUint32(at), head = 8;
      if (size === 1) { size = Number(v.getBigUint64(at + 8)); head = 16; }
      else if (size === 0) size = to - at;
      if (size < head || at + size > to) throw new Error('not an MP4 this writes tags into');
      out.push({ type: String.fromCharCode(...bytes.subarray(at + 4, at + 8)), at, size, head });
      at += size;
    }
    return out;
  }

  /** Moves every chunk offset at or past `from` by `delta`, in place, inside the moov at `bytes`. */
  function shiftOffsets(bytes, start, end, from, delta) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (const b of boxes(bytes, start, end)) {
      if (CONTAINERS.has(b.type)) shiftOffsets(bytes, b.at + b.head, b.at + b.size, from, delta);
      else if (b.type === 'stco' || b.type === 'co64') {
        const wide = b.type === 'co64';
        const count = v.getUint32(b.at + b.head + 4);
        for (let i = 0, at = b.at + b.head + 8; i < count; i++, at += wide ? 8 : 4) {
          const o = wide ? Number(v.getBigUint64(at)) : v.getUint32(at);
          if (o < from) continue;
          if (wide) v.setBigUint64(at, BigInt(o + delta)); else v.setUint32(at, o + delta);
        }
      }
    }
  }

  const tagValue = (name, text) => box(name, box('data', u(4, 1), u(4, 0), utf8(text)));

  /** `bytes` (an .m4a) with its title, artist and comment written, any tags it had replaced; empty fields are left out. */
  function tagMp4(bytes, tags) {
    const values = Object.entries(ITUNES).filter(([k]) => tags && tags[k]).map(([k, name]) => tagValue(name, tags[k]));
    if (!values.length) return bytes;
    const moov = boxes(bytes, 0, bytes.length).find((b) => b.type === 'moov');
    if (!moov) throw new Error('no moov to tag');
    const piece = (b) => bytes.subarray(b.at, b.at + b.size);
    const children = boxes(bytes, moov.at + moov.head, moov.at + moov.size);
    const udta = children.find((b) => b.type === 'udta');
    const inside = udta ? boxes(bytes, udta.at + udta.head, udta.at + udta.size) : [];
    const kept = inside.filter((b) => b.type !== 'meta').map(piece);
    // What the encoder wrote beside the names stays (Apple's gapless count is an ilst item).
    const written = Object.values(ITUNES);
    const others = inside.filter((b) => b.type === 'meta').flatMap((m) => boxes(bytes, m.at + m.head + 4, m.at + m.size))
      .filter((b) => b.type === 'ilst').flatMap((l) => boxes(bytes, l.at + l.head, l.at + l.size)).filter((b) => !written.includes(b.type)).map(piece);
    const meta = full('meta', 0, 0, full('hdlr', 0, 0, u(4, 0), ascii('mdir'), ascii('appl'), new Uint8Array(9)), box('ilst', ...others, ...values));
    const next = box('moov', ...children.filter((b) => b.type !== 'udta').map(piece), box('udta', ...kept, meta)).slice();
    shiftOffsets(next, 8, next.length, moov.at + moov.size, next.length - moov.size);
    return concat([bytes.subarray(0, moov.at), next, bytes.subarray(moov.at + moov.size)]);
  }

  /* ---- Ogg Opus (RFC 3533, RFC 7845) ---- */

  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let r = i << 24;
      for (let k = 0; k < 8; k++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
      t[i] = r >>> 0;
    }
    return t;
  })();
  function oggCrc(bytes) {
    let c = 0;
    for (let i = 0; i < bytes.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
    return c;
  }
  function page(packets, { granule, serial, sequence, flags }) {
    const lacing = [];
    for (const p of packets) {
      for (let n = p.length; ; n -= 255) { lacing.push(Math.min(n, 255)); if (n < 255) break; }
    }
    const head = concat([ascii('OggS'), u(1, 0), u(1, flags), u(8, granule, true), u(4, serial, true), u(4, sequence, true), u(4, 0), u(1, lacing.length), Uint8Array.from(lacing)]);
    const bytes = concat([head, ...packets]);
    new DataView(bytes.buffer).setUint32(22, oggCrc(bytes), true);
    return bytes;
  }
  const lacingCount = (n) => Math.floor(n / 255) + 1;

  /** Samples at 48 kHz in one Opus packet, from its TOC byte (RFC 6716 §3.1). */
  function opusSamples(data) {
    const config = data[0] >> 3;
    const tenths = config < 12 ? [100, 200, 400, 600][config & 3] : config < 16 ? [100, 200][config & 1] : [25, 50, 100, 200][config & 3];
    const code = data[0] & 3;
    const frames = code === 0 ? 1 : code < 3 ? 2 : (data[1] & 0x3f);
    return frames * tenths * 48 / 10;
  }

  /**
   * An .ogg from Opus packets (`{ data: Uint8Array }`): OpusHead, OpusTags, then about a second of packets a page.
   * `preSkip` is the encoder's lookahead at 48 kHz; `length` (48 kHz samples) trims the end on the last page.
   */
  function ogg(packets, { inputRate = 48000, preSkip = 312, length = null, title = '', artist = '', comment = '', serial = 0x45617244 } = {}) {
    if (!packets.length) throw new Error('no audio to write');
    const pages = [];
    let sequence = 0;
    const head = concat([ascii('OpusHead'), u(1, 1), u(1, 1), u(2, preSkip, true), u(4, inputRate, true), u(2, 0, true), u(1, 0)]);
    pages.push(page([head], { granule: 0, serial, sequence: sequence++, flags: 2 }));
    const vendor = utf8('Ear Drama');
    const comments = [['TITLE', title], ['ARTIST', artist], ['COMMENT', comment]].filter(([, v]) => v).map(([k, v]) => utf8(`${k}=${v}`));
    const tags = concat([ascii('OpusTags'), u(4, vendor.length, true), vendor, u(4, comments.length, true), ...comments.flatMap((c) => [u(4, c.length, true), c])]);
    pages.push(page([tags], { granule: 0, serial, sequence: sequence++, flags: 0 }));
    const total = packets.reduce((n, p) => n + opusSamples(p.data), 0);
    const end = length == null ? total : Math.min(total, preSkip + length);
    let granule = 0;
    let held = [];
    let segments = 0;
    let heldSamples = 0;
    const flush = (last) => {
      granule += heldSamples;
      pages.push(page(held.map((p) => p.data), { granule: last ? end : granule, serial, sequence: sequence++, flags: last ? 4 : 0 }));
      held = []; segments = 0; heldSamples = 0;
    };
    packets.forEach((p, i) => {
      const n = lacingCount(p.data.length);
      if (held.length && (segments + n > 255 || heldSamples >= 48000)) flush(false);
      held.push(p); segments += n; heldSamples += opusSamples(p.data);
      if (i === packets.length - 1) flush(true);
    });
    return concat(pages);
  }

  /* ---- the encoder ---- */

  /** The rung this browser takes: 'm4a', 'ogg' or 'wav'. */
  async function rung(rate = 48000) {
    return (await pick(rate)).kind;
  }
  async function pick(rate) {
    if (typeof AudioEncoder !== 'undefined' && typeof AudioEncoder.isConfigSupported === 'function') {
      for (const r of RUNGS) {
        try {
          const s = await AudioEncoder.isConfigSupported({ ...r.config, sampleRate: rate });
          if (s && s.supported) return { ...r, config: { ...r.config, sampleRate: rate } };
        } catch { /* this rung is absent here */ }
      }
    }
    return { kind: 'wav', mime: 'audio/wav' };
  }

  async function run(config, samples, rate, onProgress) {
    const packets = [];
    let description = null;
    let failed = null;
    const enc = new AudioEncoder({
      output: (chunk, meta) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        packets.push({ data, timestamp: chunk.timestamp, us: chunk.duration });
        const d = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (d && !description) description = (d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength)).slice();
      },
      error: (e) => { failed = e; },
    });
    enc.configure(config);
    const block = rate;
    for (let at = 0; at < samples.length && !failed; at += block) {
      const part = samples.subarray(at, Math.min(at + block, samples.length));
      const data = new AudioData({ format: 'f32', sampleRate: rate, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round(at * 1e6 / rate), data: part.slice() });
      enc.encode(data);
      data.close();
      while (enc.encodeQueueSize > 4 && !failed) await new Promise((r) => setTimeout(r, 0));
      if (onProgress) onProgress(Math.min(at + block, samples.length), samples.length);
    }
    if (!failed) await enc.flush();
    if (enc.state !== 'closed') enc.close();
    if (failed) throw failed;
    return { packets, description };
  }

  /**
   * The encoder's priming in samples, measured: a click at sample 0 is encoded and decoded by this browser, and
   * where it comes out is the delay the edit list cuts (2112 from Apple's encoder; others differ). Null when the
   * browser cannot decode it, and then nothing is cut.
   */
  const delays = new Map();
  async function aacDelay(config, rate) {
    if (delays.has(rate)) return delays.get(rate);
    let delay = null;
    try {
      if (typeof AudioDecoder === 'undefined') throw new Error('no AudioDecoder');
      const probe = new Float32Array(rate / 4);
      for (let i = 0; i < 48; i++) probe[i] = 0.9 * (1 - i / 48);
      const { packets, description } = await run(config, probe, rate, null);
      const out = [];
      let failed = null;
      const dec = new AudioDecoder({
        output: (a) => { const f = new Float32Array(a.numberOfFrames); a.copyTo(f, { planeIndex: 0, format: 'f32-planar' }); out.push(f); a.close(); },
        error: (e) => { failed = e; },
      });
      dec.configure({ codec: config.codec, sampleRate: rate, numberOfChannels: 1, description: description || aacConfig(rate, 1) });
      packets.forEach((p, i) => dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(i * 1024 * 1e6 / rate), data: p.data })));
      await dec.flush();
      dec.close();
      if (failed) throw failed;
      let at = 0, best = 0;
      for (const f of out) { for (let i = 0; i < f.length; i++) if (Math.abs(f[i]) > best) { best = Math.abs(f[i]); delay = at + i; } at += f.length; }
      if (best < 0.1) delay = null;
    } catch { delay = null; }
    delays.set(rate, delay);
    return delay;
  }

  /** `tags` is `{ title, artist, comment }` (PlaysCore.creditsOf); the WAV rung carries none. */
  async function encode(samples, rate, title, { onProgress = null, tags = null } = {}) {
    const r = await pick(rate);
    let bytes;
    if (r.kind === 'm4a') {
      const { packets, description } = await run(r.config, samples, rate, onProgress);
      const skip = packets.length && packets[0].timestamp < 0 ? Math.round(-packets[0].timestamp * rate / 1e6) : await aacDelay(r.config, rate);
      bytes = mp4(packets.map((p) => ({ data: p.data, duration: 1024 })), { sampleRate: rate, asc: description, bitrate: r.config.bitrate, skip: skip || 0, length: skip == null ? null : samples.length });
      bytes = tagMp4(bytes, tags || { title });
    } else if (r.kind === 'ogg') {
      const { packets, description } = await run(r.config, samples, rate, onProgress);
      const head = description && description.length >= 19 && String.fromCharCode(...description.subarray(0, 8)) === 'OpusHead' ? description : null;
      const preSkip = head ? new DataView(head.buffer, head.byteOffset).getUint16(10, true) : 312;
      bytes = ogg(packets, { inputRate: rate, preSkip, length: Math.round(samples.length * 48000 / rate), ...(tags || { title }) });
    } else {
      bytes = concat([PlaysCore.wavHeader(samples.length, rate, 16), PlaysCore.pcmBytes(samples, 16)]);
      if (onProgress) onProgress(1, 1);
    }
    return { blob: new Blob([bytes], { type: r.mime }), name: PlaysCore.mixFileName(title, r.kind), mime: r.mime, kind: r.kind };
  }

  return { encode, rung, mp4, tagMp4, ogg, oggCrc, opusSamples, aacConfig };
})();
