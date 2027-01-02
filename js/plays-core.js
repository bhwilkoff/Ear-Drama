/**
 * Plays phase 1, pass the phone (docs/PLAYS-DESIGN.md, binding): the script,
 * the production record, the relay, the mix timeline, and the audio math, as
 * plain functions of plain data. The web's mirror of apple/Core/Plays
 * (PlayScript, Production, Relay, MixTimeline, PlayAudioMath): no DOM, no
 * audio device, no storage, so js/plays.test.js runs this file as shipped.
 *
 * A production record has the shape of Apple's production.json, field for
 * field; `created` is seconds since 2001-01-01, Foundation's default date.
 * Nothing here rewrites, summarizes, or fills in a word of a script (§8 rule 2).
 */
const PlaysCore = (() => {
  'use strict';

  const DIRECTIONS = 'directions';
  const SOUND = 'sound';
  /** What a take's `heard` records for a cue the device voice read live. */
  const STANDIN = 'standin';
  const TAKE_RATE = 48000;
  const DEFAULT_GAP = 0.4;
  const TARGET_LUFS = -16;
  const PEAK_CEILING = -1;
  /** UNVERIFIED: the share of 20 ms frames above the speech floor, while the
   *  device voice reads, that flags bleed. To measure on devices (08a). */
  const BLEED_LOUD_FRACTION = 0.3;
  const REFERENCE_DATE_S = 978307200;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const now = () => Date.now() / 1000 - REFERENCE_DATE_S;
  const uuid = () => crypto.randomUUID().toUpperCase();

  /* ---- Parts ---- */

  const role = (name) => `role:${name}`;
  const roleName = (part) => (part.startsWith('role:') ? part.slice(5) : null);
  const isSpeaking = (part) => roleName(part) !== null;
  function partTitle(part) {
    const name = roleName(part);
    if (name !== null) return name;
    return part === DIRECTIONS ? 'Stage directions' : 'Sound';
  }

  /** The part a line belongs to: its role, or one of the two parts "like any other" (§2.2). */
  function linePart(line) {
    if (line.kind === 'speech') return role(line.role || '');
    if (line.kind === 'direction') return DIRECTIONS;
    return SOUND;
  }

  /**
   * What a distance or radio cue asks of the person reading it (PLAYS-DESIGN §2.7, §2.9 rule 6a): null when the
   * piece is not one, { act: null } for a cue drawn with no act. Display only; the script is never changed.
   */
  const MIC_ACTS = new Map();
  for (const [act, words] of [['Step back.', 'off,off mike,off mic,off stage,within'], ['Come in as you speak.', 'coming in,fading on,approaching'],
    ['Move off as you speak.', 'going off,fading,fading off'], [null, 'filter,on phone,telephone']]) {
    for (const w of words.split(',')) MIC_ACTS.set(w, act);
  }
  function micAct(piece) {
    const k = piece && Object.keys(piece)[0];
    if (k !== 'mic' && k !== 'direction') return null;
    const words = String(piece[k]).toLowerCase().replace(/[()[\]_.,;:!?]/g, '').replace(/-/g, ' ').trim().replace(/\s+/g, ' ');
    return MIC_ACTS.has(words) ? { act: MIC_ACTS.get(words) } : null;
  }
  /** The first act a speech asks for, or null. */
  const lineAct = (line) => {
    for (const p of (line && line.kind === 'speech' && line.parts) || []) { const m = micAct(p); if (m && m.act) return m.act; }
    return null;
  };

  /** A printed piece of a speech: { say } | { direction } | { mic } | { sound }. */
  function pieceKind(piece) {
    const k = Object.keys(piece)[0];
    return k === 'say' || k === 'mic' || k === 'sound' ? k : 'direction';
  }
  const pieceText = (piece) => piece[Object.keys(piece)[0]] || '';

  /** An aside that is a sound cue by its words (the reader's sound lane, WEB-DESIGN §4.16 item 3). */
  const CUE_WORDS = /^[\s(\[_]*(?:(?:sounds?|noises?) of\b|music\b)/i;
  /**
   * The script's cue rows, the Sound part's slots (B32 §3.1): a sound or music line (`piece` null), and
   * inside a speech each printed sound piece or aside beginning "sound of", "noise of" or "music"
   * (`piece` its index). Never filled in: a row is only where a person may put a sound.
   */
  function cueRows(script) {
    const out = [];
    for (const line of script.lines || []) {
      if (line.kind === 'sound' || line.kind === 'music') { out.push({ line: line.id, piece: null, text: line.source || '' }); continue; }
      if (line.kind !== 'speech' || !Array.isArray(line.parts)) continue;
      line.parts.forEach((pc, i) => {
        const k = pieceKind(pc);
        if (k === 'sound' || (k === 'direction' && CUE_WORDS.test(pieceText(pc)))) out.push({ line: line.id, piece: i, text: pieceText(pc) });
      });
    }
    return out;
  }

  /** The words a performer (or the device voice) says: a speech's said parts, or a printed block. */
  function spokenText(line) {
    if (line.kind === 'speech') {
      return (line.parts || []).filter(p => pieceKind(p) === 'say').map(pieceText).join(' ');
    }
    return line.source || '';
  }

  /** A printed line outside the reader (the shared screen, a cue in the studio): no italic marks, no transcriber's breaks. */
  const printed = (text) => String(text || '').replace(/_/g, '').replace(/\s+/g, ' ').trim();

  /** "Carlton, Henry Fisk" as Gutenberg files it reads "Henry Fisk Carlton". */
  function displayName(filed) {
    const i = filed.indexOf(',');
    if (i < 0) return filed;
    const last = filed.slice(0, i).trim();
    const first = filed.slice(i + 1).trim();
    if (!first || /^\d/.test(first)) return filed;
    return `${first} ${last}`;
  }
  /** An author as the record names them for reading: `display` ("George Melville Baker"), else the filed name turned. */
  const authorName = (a) => (typeof a === 'string' ? a : (a.display && a.display.trim()) || displayName(a.name));
  /** The authors for reading; an index row already carries display names. */
  const authorLine = (script) =>
    (script.authors || []).filter(a => typeof a === 'string' ? a.trim() : a.name || a.display).map(authorName).join(', ');

  /* ---- Browsing the library (WEB-DESIGN §4.15, Decision 075) ---- */

  /** Words a minute for a play's length: speech read aloud. A length is "About N min", never exact. */
  const WORDS_PER_MINUTE = 150;
  /*
   * Every browse surface takes either a full script or a row of the play library's index
   * (contract §4.1: `voices`, `minutes`, `cast`, display-name `authors`), so a list of 1,500
   * plays never fetches a script. The index's own numbers win; a full script computes the same.
   */
  /** The voices a reading needs: the index's `voices`, else every role with a spoken line (as the index counts them). */
  function voicesOf(script) {
    if (typeof script.voices === 'number') return script.voices;
    const roles = script.roles || [];
    if (roles.length && roles.every(r => typeof r.lines === 'number')) return roles.filter(r => r.lines >= 1).length;
    return roles.length ? roles.length : castParts(script).filter(x => isSpeaking(x.id)).length;
  }
  /** Minutes from the words its parts speak, at least 1 (the index's `minutes` when it has them). */
  function minutesOf(script) {
    if (typeof script.minutes === 'number') return Math.max(1, script.minutes);
    const words = (script.roles || []).reduce((n, r) => n + (r.words || 0), 0);
    return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  }
  /** Each speaking part's speeches, largest first: the index's `cast`, else counted from the lines. */
  function castOf(script) {
    if (Array.isArray(script.cast)) return script.cast;
    if (Array.isArray(script.lines)) return castParts(script).filter(x => isSpeaking(x.id)).map(x => x.lineCount);
    // An index row published before `cast` (roles is a count there) draws no cast, never throws.
    return Array.isArray(script.roles) ? script.roles.map(r => r.lines || 0).sort((a, b) => b - a) : [];
  }
  /** Named speaking parts, of any size. */
  const partCountOf = (script) => castOf(script).length || (typeof script.roles === 'number' ? script.roles : 0);
  const VOICE_BANDS = [['1-2', 1, 2], ['3-5', 3, 5], ['6-10', 6, 10], ['11+', 11, Infinity]];
  const LENGTH_BANDS = [['short', 0, 29], ['mid', 30, 60], ['long', 61, Infinity]];
  const bandOf = (bands, n) => (bands.find(([, lo, hi]) => n >= lo && n <= hi) || [null])[0];
  const voiceBand = (script) => bandOf(VOICE_BANDS, voicesOf(script));
  const lengthBand = (script) => bandOf(LENGTH_BANDS, minutesOf(script));

  /**
   * The plays as a pick list, by name (class page, WEB-DESIGN §4.19 item 5): `{ id, label }`. A title two plays
   * share is told apart by its author, then by its length.
   */
  function pickList(rows) {
    const list = (rows || []).slice().sort((a, b) =>
      (a.sort_name || a.title).localeCompare(b.sort_name || b.title, 'en', { sensitivity: 'base' }) || (a.id < b.id ? -1 : 1));
    const apart = (labels, more) => {
      const seen = new Map();
      for (const l of labels) seen.set(l, (seen.get(l) || 0) + 1);
      return labels.map((l, i) => (seen.get(l) > 1 && more(list[i]) ? `${l}, ${more(list[i])}` : l));
    };
    const labels = apart(apart(list.map(s => s.title), authorLine), s => `about ${minutesOf(s)} min`);
    return list.map((s, i) => ({ id: s.id, label: labels[i] }));
  }

  /** FNV-1a 64 over the UTF-8 bytes, as a BigInt (cross-platform-determinism: never a JS number). */
  function fnv1a64(str) {
    let h = 0xcbf29ce484222325n;
    for (const b of new TextEncoder().encode(str)) {
      h ^= BigInt(b);
      h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
    }
    return h;
  }
  /**
   * Today's play (WEB-DESIGN §4.2): the script whose FNV-1a 64 of "play:{YYYY-MM-DD}:{id}" is
   * smallest, ties by id, on the person's own calendar date. Order-independent, so every
   * platform with the same library and date picks the same play. Null for an empty library.
   */
  function todaysPlay(scripts, dateKey) {
    let best = null, bestH = null;
    for (const s of scripts || []) {
      const h = fnv1a64(`play:${dateKey}:${s.id}`);
      if (best === null || h < bestH || (h === bestH && s.id < best.id)) { best = s; bestH = h; }
    }
    return best;
  }

  /*
   * Today's scene (WEB-DESIGN §4.2, §4.15): today's play among the short ones for two voices, the
   * invitation a newcomer can finish (two voices, at most 20 minutes; else two or three voices, at
   * most 30; else every play). Same hash as todaysPlay over that pool, so it ports as a filter.
   */
  const SCENE_POOLS = [[2, 2, 20], [2, 3, 30]];
  function scenePool(scripts) {
    const all = scripts || [];
    for (const [lo, hi, most] of SCENE_POOLS) {
      const pool = all.filter(s => { const v = voicesOf(s); return v >= lo && v <= hi && minutesOf(s) <= most; });
      if (pool.length) return pool;
    }
    return all;
  }
  const todaysScene = (scripts, dateKey) => todaysPlay(scenePool(scripts), dateKey);

  /**
   * The opening speeches as { part, name, text, id, verse }: the play's own said words, from its lines, or
   * from the index row's `opening` (contract §4.1, already cut short) when no lines are loaded. `verse` is
   * the printed lines of a speech the reader sets as verse (`reader` is ReaderCore: the one detection), else
   * null: a transcriber's wrapping is prose and keeps no break.
   */
  function openingOf(script, n = 4, reader = null) {
    const tidy = (t) => (t || '').replace(/_/g, '').replace(/\s+/g, ' ').trim().replace(/--/g, '\u2014');
    const clean = (t) => tidy(t).replace(/^[.,:;\u2014-]+\s*/, '');
    const rowsOf = (rows) => {
      const kept = rows.map((r, i) => (i ? tidy(r) : clean(r))).filter(Boolean);
      return kept.length > 1 ? kept : null;
    };
    if (!Array.isArray(script.lines)) {
      return (Array.isArray(script.opening) ? script.opening : []).slice(0, n)
        .filter(o => o && clean(o.text)).map(o => ({ part: role(o.role || ''), name: o.role || '', text: clean(o.text), id: null,
          verse: reader && reader.isVerse([o.text]) ? rowsOf(o.text.split('\n')) : null }));
    }
    const out = [];
    for (const l of script.lines) {
      if (l.kind !== 'speech') continue;
      const text = clean(spokenText(l));
      if (!text) continue;
      const verse = reader ? reader.verseRows(l, (script.roles || []).map(r => r.name), { emphasis: script.kind !== 'own' }) : null;
      out.push({ part: role(l.role || ''), name: l.role || '', text, id: l.id, verse: verse && rowsOf(verse) });
      if (out.length >= n) break;
    }
    return out;
  }

  const linesFor = (script, part) => script.lines.filter(l => linePart(l) === part);
  const speechLineIDs = (script) => script.lines.filter(l => l.kind === 'speech').map(l => l.id);

  /**
   * Speaking parts largest first (by lines, then first appearance), then Sound on every script (its count the
   * cue rows, B32 §3.1 item 1), then directions when there are any.
   */
  function castParts(script, range = null) {
    if (range && !script.range) { const cut = cutTo(script, range); if (cut) script = cut; }
    const counts = new Map();
    const first = new Map();
    script.lines.forEach((line, i) => {
      const p = linePart(line);
      counts.set(p, (counts.get(p) || 0) + 1);
      if (!first.has(p)) first.set(p, i);
    });
    const speaking = [...counts.keys()].filter(isSpeaking)
      .sort((a, b) => (counts.get(b) - counts.get(a)) || (first.get(a) - first.get(b)));
    counts.set(SOUND, cueRows(script).length);
    const others = [SOUND, DIRECTIONS].filter(p => counts.has(p));
    // The register the catalog publishes for a role's stand-in voice (catalog DECISIONS 049): auto-cast only, never shown.
    const reg = new Map((script.roles || []).filter(r => r && (r.register === 'high' || r.register === 'low')).map(r => [role(r.name), r.register]));
    return [...speaking, ...others].map(id => ({ id, lineCount: counts.get(id), title: partTitle(id), ...(reg.has(id) ? { register: reg.get(id) } : {}) }));
  }

  /* ---- A scene's range (B31 §3.4; PLAYS-DESIGN §2.12) ----
     A production may carry `range: {from, to}`, two line ids of its script: it records, listens to and
     exports only those lines and the ones between. Every seam reads the range through `scoped`, the
     script cut to it; a production with no range is its whole script, as before. */

  /** The record's format: 2 since a range may stand in it (a record without `format` is 1, read as it is). */
  const PRODUCTION_FORMAT = 2;

  /** The indexes [a, z] a range spans in `script`, or null when either bound is gone or they are out of order. */
  function rangeSpan(script, range) {
    if (!range || !Array.isArray(script.lines)) return null;
    const a = script.lines.findIndex(l => l.id === range.from);
    const z = script.lines.findIndex(l => l.id === range.to);
    return a >= 0 && z >= a ? [a, z] : null;
  }

  const scopeCache = new WeakMap();
  /** `script` cut to `range`: its lines, its sections there, and each role speaking there with its lines and words
   *  there, so voices and minutes are the range's. `whole` (not enumerable) is the script it was cut from. */
  function cutTo(script, range) {
    const span = rangeSpan(script, range);
    if (!span) return null;
    const key = `${range.from}\u0000${range.to}`;
    let byKey = scopeCache.get(script);
    if (!byKey) { byKey = new Map(); scopeCache.set(script, byKey); }
    if (byKey.has(key)) return byKey.get(key);
    const lines = script.lines.slice(span[0], span[1] + 1);
    const ids = new Set(lines.map(l => l.id));
    const said = new Map();
    for (const l of lines) {
      if (l.kind !== 'speech' || !l.role) continue;
      const s = said.get(l.role) || { lines: 0, words: 0 };
      s.lines += 1;
      s.words += (Array.isArray(l.parts) ? l.parts : []).reduce((n, pc) => n + (typeof pc.say === 'string' ? pc.say.split(/\s+/).filter(Boolean).length : 0), 0);
      said.set(l.role, s);
    }
    const roles = (Array.isArray(script.roles) ? script.roles : []).filter(r => r && said.has(r.name))
      .map(r => ({ ...r, ...said.get(r.name) }));
    const out = { ...script, lines, roles, range: { from: range.from, to: range.to } };
    delete out.voices; delete out.minutes; delete out.cast;
    if (Array.isArray(script.sections)) out.sections = script.sections.filter(s => ids.has(s.line));
    Object.defineProperty(out, 'whole', { value: script, enumerable: false });
    byKey.set(key, out);
    return out;
  }

  /** The script a production records: cut to its range, else whole. A range whose bounds are gone reads whole (`rangeDrifted`). */
  function scoped(p, script) {
    if (!script || script.range || !p || !p.range) return script;
    return cutTo(script, p.range) || script;
  }
  /** The whole script behind a scoped one. */
  const wholeOf = (script) => (script && script.whole) || script;
  /** True when the production's range no longer resolves in this script (rule 4: a revision moved a bound). */
  const rangeDrifted = (p, script) => !!(p && p.range && script && !script.range && !rangeSpan(script, p.range));
  /** The production with its range dropped: the whole play, under the play's title, to be listened through again. */
  function dropRange(p, script) {
    const next = clone(p);
    delete next.range;
    next.title = wholeOf(script).title;
    for (const part of castParts(wholeOf(script))) if (!next.parts[part.id]) next.parts[part.id] = { status: 'open' };
    next.listenedThrough = false;
    delete next.mixedFrom;
    return next;
  }
  /** "Adelphi, Scene II": a range production's title, the play's with the scene's heading as printed. */
  const rangeTitle = (title, heading) => (heading ? `${title}, ${heading}` : title);
  const sameRange = (a, b) => (!a && !b) || (!!a && !!b && a.from === b.from && a.to === b.to);

  /** Reads an older record as the current format: nothing but `format` changes, so no fingerprint moves. */
  function migrateProduction(p) {
    if (!p || typeof p !== 'object' || p.format === PRODUCTION_FORMAT) return p;
    if (typeof p.format === 'number' && p.format > PRODUCTION_FORMAT) return p;
    return { ...p, format: PRODUCTION_FORMAT };
  }
  /** A record a newer version of the app wrote: kept, never listed or rewritten here. */
  const productionTooNew = (p) => !!p && typeof p.format === 'number' && p.format > PRODUCTION_FORMAT;

  /* ---- The production record ---- */

  /** `range` ({from, to}) and the scene's `heading` make a production of one scene (rule 1); a range that does not resolve makes none. */
  function newProduction(script, { id = uuid(), created = now(), range = null, heading = null } = {}) {
    const cut = range ? cutTo(script, range) : null;
    const parts = {};
    for (const p of castParts(cut || script)) parts[p.id] = { status: 'open' };
    return {
      id, scriptID: script.id, scriptRevision: script.revision, title: cut ? rangeTitle(script.title, heading) : script.title, created,
      parts, takes: [], chosen: {}, roomTone: [], listenedThrough: false, format: PRODUCTION_FORMAT,
      ...(cut ? { range: { from: range.from, to: range.to } } : {}),
    };
  }

  /* A first take needs no account; a second production does (Decision 079, PLAYS-DESIGN §2.3). A
     production with no take is never listed and does not count. */
  const isEmptyProduction = (p) => !(p.takes && p.takes.length);
  /** The productions that count toward the signed-out limit: one with a take that is not a class seat's, a reading's or shared (Decision 099). */
  const limitHolders = (productions, isLinked = null) => (productions || []).filter(p => !isEmptyProduction(p) && !p.room && !(isLinked && isLinked(p.id)));
  const secondNeedsAccount = (productions, signedIn, isLinked = null) => !signedIn && limitHolders(productions, isLinked).length > 0;
  /** Made here leads Home under the doors while there are one to five finished ear dramas (WEB-DESIGN §4.2 item 7a). */
  const madeHereLeads = (count, more) => !more && count > 0 && count < 6;

  const stateOf = (p, part) => p.parts[part] || { status: 'open' };
  const takeById = (p, id) => p.takes.find(t => t.id === id) || null;
  const chosenTake = (p, lineID) => (p.chosen[lineID] ? takeById(p, p.chosen[lineID]) : null);
  /** A line's takes; a performed cue (`cue`, a Sound part take on its slot's line, B32 §3.1 item 6) is the slot's, never the line's. */
  const takesFor = (p, lineID) => p.takes.filter(t => t.lineID === lineID && !t.cue);
  /** The chosen take when it counts: a take the bleed check flagged is kept on disk but never
   *  counts or reaches the mix (§5 rule 2, §8 rule 3). */
  const usableTake = (p, lineID) => { const t = chosenTake(p, lineID); return t && !t.bleed ? t : null; };

  /* ---- A crowd is several voices (PLAYS-DESIGN §2.9 rule 11a) ---- */

  const GROUP_FIRST = ['all', 'both'];
  const GROUP_WHOLE = ['everyone', 'everybody', 'omnes', 'crowd', 'mob', 'chorus', 'company', 'together'];
  const GROUP_LAST = ['attendants', 'boys', 'children', 'citizens', 'courtiers', 'girls', 'guards', 'guests', 'men', 'neighbors',
    'others', 'peasants', 'people', 'sailors', 'servants', 'soldiers', 'townspeople', 'villagers', 'voices', 'women'];
  /** Whether a part's name is several people ("ALL", "TWO SOLDIERS"), held to catalog/tests/golden/group_parts.json. */
  function groupPart(name) {
    const words = String(name || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ');
    if (words[0] === 'the') words.shift();
    if (!words.length || !words[0]) return false;
    if (GROUP_FIRST.includes(words[0])) return true;
    if (words.length === 1 && GROUP_WHOLE.includes(words[0])) return true;
    return !words.includes('of') && GROUP_LAST.includes(words[words.length - 1]);
  }
  const isGroupPart = (part) => isSpeaking(part) && groupPart(roleName(part));

  /** The first voice and six more. */
  const MAX_VOICES = 7;
  /** The voices of a take, each `{ file, bleed }`: a plain take is its own one voice. */
  const voicesIn = (take) => take.layers || [{ file: take.file, bleed: !!take.bleed }];

  /** The voices summed from their starts, scaled down only where the sum's peak passes the -1 dBFS ceiling. */
  function sumVoices(voices) {
    const out = new Float32Array(Math.max(0, ...voices.map(v => v.length)));
    for (const v of voices) for (let i = 0; i < v.length; i++) out[i] += v[i];
    let peak = 0;
    for (const x of out) if (Math.abs(x) > peak) peak = Math.abs(x);
    const ceiling = Math.pow(10, PEAK_CEILING / 20);
    if (peak > ceiling) for (let i = 0; i < out.length; i++) out[i] *= ceiling / peak;
    return out;
  }

  /** `take` in `oldID`'s place, as its line's chosen take: a line keeps one take however many voices are in it. */
  function replaceTake(p, oldID, take, script = null) {
    const next = clone(p);
    const at = next.takes.findIndex(t => t.id === oldID);
    if (at < 0) return addTake(p, take, script);
    next.takes[at] = clone(take);
    next.chosen[take.lineID] = take.id;
    next.listenedThrough = false;
    return settle(next, script);
  }

  /** The files a deleted take leaves behind: its own and each voice's. */
  const takeFiles = (take) => [...new Set([take.file, ...(take.layers || []).map(v => v.file)])];

  /** A new take becomes the line's chosen one; the older takes stay (§8 rule 5). */
  function addTake(p, take, script = null) {
    const next = clone(p);
    next.takes.push(clone(take));
    next.chosen[take.lineID] = take.id;
    next.listenedThrough = false;
    return settle(next, script);
  }

  function choose(p, takeID, script = null) {
    const take = takeById(p, takeID);
    if (!take) return p;
    const next = clone(p);
    if (next.chosen[take.lineID] !== takeID) next.listenedThrough = false;
    next.chosen[take.lineID] = takeID;
    return settle(next, script);
  }

  /** Takes a sound slot plays (a performed cue, B32 §3.1 item 6): kept like a chosen take, never in `chosen`. */
  function soundTakeIDs(p) {
    const out = new Set();
    for (const slot of (p.sound && Array.isArray(p.sound.slots) ? p.sound.slots : [])) {
      for (const s of slot.sounds || []) if (s.src && s.src.take) out.add(s.src.take);
    }
    return out;
  }

  function unusedTakes(p) {
    const keep = new Set([...Object.values(p.chosen), ...soundTakeIDs(p)]);
    return p.takes.filter(t => !keep.has(t.id));
  }

  /**
   * Every take that is not a line's chosen one is removed (only on `lineIDs` when given: the
   * studio's Delete unused takes is one part's, PLAYS-DESIGN §2.9 rule 4); returns them so the
   * store deletes their files.
   */
  function discardUnused(p, lineIDs = null, script = null) {
    const only = lineIDs ? new Set(lineIDs) : null;
    const gone = unusedTakes(p).filter(t => !only || only.has(t.lineID));
    const ids = new Set(gone.map(t => t.id));
    const next = clone(p);
    next.takes = next.takes.filter(t => !ids.has(t.id));
    return { production: settle(next, script), gone };
  }

  /** One take deleted by the person (§2.9 rule 4); never a line's chosen take, which the play uses. */
  function deleteTake(p, takeID, script = null) {
    const t = takeById(p, takeID);
    if (!t || p.chosen[t.lineID] === takeID || soundTakeIDs(p).has(takeID)) return { production: p, gone: [] };
    const next = clone(p);
    next.takes = next.takes.filter(x => x.id !== takeID);
    return { production: settle(next, script), gone: [t] };
  }

  /** The chosen takes, and the sound block when it places any sound (B32): a change to either makes the mix stale. */
  function fingerprint(p) {
    const takes = Object.keys(p.chosen).sort().map(k => `${k}=${p.chosen[k]}`).join(',');
    return hasSound(p) ? `${takes}|sound=${stableStringify(p.sound)}` : takes;
  }
  /**
   * The finished file's name (Decision 100, PLAYS-DESIGN 2.14 item 6): the title without \ / : * ? " < > | and control
   * characters, cut to 80 characters, `Ear Drama` when nothing is left, then a dot and the extension.
   */
  function mixFileName(title, ext) {
    const clean = String(title || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').slice(0, 80);
    return `${clean || 'Ear Drama'}.${ext}`;
  }

  /** JSON with sorted keys, as Apple's encoder writes production.json. */
  function stableStringify(value) {
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
    if (value && typeof value === 'object') {
      return `{${Object.keys(value).sort().filter(k => value[k] !== undefined)
        .map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
    }
    return JSON.stringify(value);
  }

  /* ---- Credits (PLAYS-DESIGN §2.14 rule 11, §11.5) ---- */

  /** A class's production, whose file names no seat: a class room's or one of unknown kind, a seat's, the Worker's class record. */
  const classPlay = (p, link = null, record = null) => !!((p.room && p.roomKind !== 'adult') || (link && link.seat) || (record && record.class_id));

  /** The script's authors for a credit: the line, and whether the record only attributes it. */
  function authorCredit(script) {
    return { author: authorLine(script), attributed: !!(script.attributed || (script.authors || []).some(a => a && a.attributed)) };
  }

  /** A finished play's credits from data alone, and the file's tags. A part with no usable human take is not listed. */
  function creditsOf(p, script, { classOnly = false } = {}) {
    const cut = scoped(p, script);
    const { author, attributed } = authorCredit(cut);
    const nameOf = (part) => (stateOf(p, part).performer || '').trim();
    const spoken = [], recorded = new Set(), makers = new Set();
    for (const line of classOnly ? [] : cut.lines) {
      const part = linePart(line);
      const heard = !!usableTake(p, line.id);
      if (part === SOUND) { if (heard) makers.add(nameOf(SOUND)); continue; }
      if (!spoken.includes(part)) spoken.push(part);
      if (heard) recorded.add(part);
    }
    const ids = new Set(classOnly ? [] : cut.lines.map(l => l.id));
    for (const slot of (p.sound && Array.isArray(p.sound.slots) ? p.sound.slots : [])) {
      if (slot.silent || !ids.has(slot.line)) continue;
      for (const s of slot.sounds || []) {
        const t = s.src && s.src.take ? takeById(p, s.src.take) : null;
        if (t) makers.add(nameOf(t.part));
      }
    }
    const parts = spoken.filter(id => recorded.has(id)).map(id => ({ part: id, name: nameOf(id) }));
    const sound = [...makers].filter(Boolean);
    const by = author && attributed ? `Attributed to ${author}` : author;
    const names = [...new Set([...parts.map(x => x.name), ...sound].filter(Boolean))];
    const comment = [by && (attributed ? by : `By ${by}`), ...parts.filter(x => x.name).map(x => `${partTitle(x.part)}: ${x.name}`),
      sound.length ? `Sound: ${sound.join(', ')}` : ''].filter(Boolean).join('; ');
    return { title: p.title, author, attributed, parts, sound, artist: names.join(', ') || by, comment };
  }

  /** A published drama's credits in the page's order: as listed (order of first speech), Sound last. */
  const pageCredits = (credits) => [...(credits || []).filter(c => c.part !== SOUND), ...(credits || []).filter(c => c.part === SOUND)];

  /* ---- The relay (PLAYS-DESIGN §2.13, Decision 098) ----
     Parts in any order, the largest open part suggested first (`next`), never forced (C7).
     Any number of parts are held at once; a part is done by `settle` alone, when its last
     line has a usable take. Sound and directions may be left silent; a speaking part may not (C6). */

  class Refusal extends Error {
    constructor(kind, detail) { super(kind); this.kind = kind; this.detail = detail; }
  }

  const order = (script, p = null) => castParts(scoped(p, script)).map(x => x.id);
  /** The suggested part: the largest open one, whatever else is held. */
  const next = (p, script) => order(script, p).find(id => stateOf(p, id).status === 'open') || null;

  function withState(p, part, state) {
    const n = clone(p);
    n.parts[part] = state;
    return n;
  }

  /** Lines of the part with no chosen take, or whose chosen take the bleed check flagged. */
  const missingLines = (p, script, part) => linesFor(scoped(p, script), part).map(l => l.id).filter(id => !usableTake(p, id));

  /**
   * The only writer of `done`: a held part with no line missing is done, a done part with a line
   * missing is held again by the same person. Open and silent parts are never touched. Returns `p`
   * itself when nothing moves, and when there is no script to count lines against.
   */
  function settle(p, script) {
    if (!script) return p;
    let out = p;
    for (const part of order(script, p)) {
      const st = stateOf(p, part);
      if (st.status !== 'recording' && st.status !== 'done') continue;
      const want = missingLines(p, script, part).length ? 'recording' : 'done';
      if (want !== st.status) out = withState(out, part, { ...st, status: want });
    }
    return out;
  }

  function take(p, script, part, performer) {
    if (!order(script, p).includes(part) || !['open', 'silent'].includes(stateOf(p, part).status)) throw new Refusal('notOpen', part);
    const name = (performer || '').trim();
    return settle(withState(p, part, name ? { status: 'recording', performer: name } : { status: 'recording' }), script);
  }

  /** The part is open again; every take and the chosen map stay, the name leaves. */
  function putDown(p, script, part) {
    if (stateOf(p, part).status !== 'recording') throw new Refusal('notOpen', part);
    return withState(p, part, { status: 'open' });
  }

  function leaveSilent(p, script, part) {
    if (isSpeaking(part)) throw new Refusal('speakingPartCannotBeSilent');
    if (!order(script, p).includes(part) || !['open', 'recording'].includes(stateOf(p, part).status)) throw new Refusal('notOpen', part);
    return withState(p, part, { status: 'silent' });
  }

  /** Speaking lines with no unflagged human take. */
  /* Record's Yours (WEB-DESIGN §4.15 item 1): rows come newest first; two, then "All N". */
  const yoursShown = (rows) => rows.slice(0, 2);
  const allLabel = (n) => (n > 2 ? `All ${n.toLocaleString('en-US')}` : null);
  /** A row's line (PLAYS-DESIGN §2.14 rule 2): "Mr. Roberts, 12 of 40 lines" for the speaking part of the newest take,
      so two of one play stay apart; with no such take, or once whole, the play's line. */
  function rowLine(p, script) {
    if (isComplete(p, script)) return 'Recorded';
    const count = (have, total) => `${have.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} ${total === 1 ? 'line' : 'lines'}`;
    const cut = scoped(p, script);
    const newest = cut.lines.filter(l => l.kind === 'speech').map(l => usableTake(p, l.id)).filter(Boolean)
      .sort((a, b) => b.created - a.created)[0];
    if (!newest) return `${count(speechLineIDs(cut).length - missingSpeech(p, script).length, speechLineIDs(cut).length)} recorded`;
    const total = linesFor(cut, newest.part).length;
    return `${partTitle(newest.part)}, ${count(total - missingLines(p, script, newest.part).length, total)}`;
  }

  const missingSpeech = (p, script) => speechLineIDs(scoped(p, script)).filter(id => !usableTake(p, id));
  /** Lines of any kind whose chosen take the bleed check flagged. */
  const needsRetake = (p, script) => scoped(p, script).lines.map(l => l.id).filter(id => chosenTake(p, id)?.bleed === true);
  /** Only when every speaking line has an unflagged take and no chosen take is flagged can the play be mixed. */
  const isComplete = (p, script) => missingSpeech(p, script).length === 0 && needsRetake(p, script).length === 0;

  /**
   * The listen-through any time (C5, owner 2026-10-23): every line in script order that
   * has a usable human take plays it; a speaking line without one is read live by the
   * device voice; unrecorded directions and sound are skipped. A voice entry holds the
   * words only, never audio, so nothing of it can be stored, mixed, or exported (§5).
   */
  function listenPlan(p, script, reads = null) {
    script = scoped(p, script);
    const plan = [];
    for (const line of script.lines) {
      const part = linePart(line);
      const t = usableTake(p, line.id);
      if (t) plan.push({ lineID: line.id, part, source: 'take', take: t });
      // `reads(part)`: directions and sound are read only when the cast gives them a voice (§2.8 rule 7).
      else if (line.kind === 'speech' || (reads && reads(part))) plan.push({ lineID: line.id, part, source: 'voice', text: spokenText(line) });
    }
    return plan;
  }

  /**
   * Run through (owner ruling 4, 2026-10-29): the play from the chosen line's cue to the
   * part's last line. The part's own lines are recorded as they come; every other line is a
   * usable human take where one exists, a speaking line without one is read live by the
   * device voice (words only, never audio, §5), and unrecorded directions and sound are
   * skipped, as in the listen plan.
   */
  function runPlan(p, script, part, fromLineID) {
    script = scoped(p, script);
    const at = script.lines.findIndex(l => l.id === fromLineID);
    if (at < 0) return [];
    const cue = cueLines(script, fromLineID)[0];
    const start = cue ? script.lines.findIndex(l => l.id === cue.id) : at;
    const plan = [];
    for (const line of script.lines.slice(start)) {
      const who = linePart(line);
      const t = who === part ? null : usableTake(p, line.id);
      if (who === part) plan.push({ lineID: line.id, part: who, source: 'mine' });
      else if (t) plan.push({ lineID: line.id, part: who, source: 'take', take: t });
      else if (line.kind === 'speech') plan.push({ lineID: line.id, part: who, source: 'voice', text: spokenText(line) });
    }
    let last = plan.length - 1;
    while (last >= 0 && plan[last].source !== 'mine') last -= 1;
    return plan.slice(0, last + 1);
  }

  /**
   * Discard the run: every take the run made is removed and each line goes back to the
   * take it had before (§8 rule 5 holds: only the person's own act removes a take).
   * `run` is [{ lineID, prior, takes }]; returns the takes so the store deletes their files.
   */
  function discardRun(p, run, script = null) {
    const ids = new Set(run.flatMap(e => e.takes));
    const gone = p.takes.filter(t => ids.has(t.id));
    const next = clone(p);
    next.takes = next.takes.filter(t => !ids.has(t.id));
    for (const e of run) {
      if (e.prior && next.takes.some(t => t.id === e.prior)) next.chosen[e.lineID] = e.prior;
      else delete next.chosen[e.lineID];
    }
    if (gone.length) next.listenedThrough = false;
    return { production: settle(next, script), gone };
  }

  /**
   * A part's face color (direction D): the first seven speaking parts, largest first, take
   * the seven marks in a fixed order; the rest, and directions and sound, stand on neutral.
   * Apple's PlayScript.partHue and Android's partHue return the same names.
   */
  const PART_HUES = ['mystery', 'scifi', 'western', 'serial', 'documentary', 'comedy', 'news'];
  function partHue(script, part) {
    if (!isSpeaking(part)) return '';
    const i = castParts(script).filter(x => isSpeaking(x.id)).findIndex(x => x.id === part);
    return i >= 0 && i < PART_HUES.length ? PART_HUES[i] : '';
  }

  /** The recording modes (owner ruling 4), in the order the control shows them. */
  const MODES = ['run', 'lines', 'step'];

  /** "12 parts · 840 lines": a play's length, from its own lines. */
  function lengthLine(script) {
    const parts = castParts(script).filter(x => isSpeaking(x.id)).length;
    const n = script.lines.length;
    return `${parts === 1 ? '1 part' : `${parts} parts`} · ${n === 1 ? '1 line' : `${n.toLocaleString('en-US')} lines`}`;
  }

  /** An author's years as the record has them, a year before the era as BCE (the label's rule, label-core lifeOf):
      "1856–1950", "450–388 BCE", "4 BCE–65", "b. 1901", "d. 388 BCE"; '' with neither. */
  function lifeYears(born, died) {
    const b = Number.isInteger(born) ? born : null, d = Number.isInteger(died) ? died : null;
    const year = (y) => (y < 0 ? `${-y} BCE` : String(y));
    if (b !== null && d !== null) return b < 0 && d < 0 ? `${-b}–${-d} BCE` : `${year(b)}–${year(d)}`;
    if (b !== null) return `b. ${year(b)}`;
    return d !== null ? `d. ${year(d)}` : '';
  }
  /** "Henry Fisk Carlton (1892–1973)": each author with the years their record carries. */
  function authorFacts(script) {
    return (script.authors || []).filter(a => a.name).map(a => {
      const years = lifeYears(a.born, a.died);
      return authorName(a) + (years ? ` (${years})` : '');
    }).join(', ');
  }

  /** The cue before a line: the previous speech when another part speaks it, or the two before it for a run-up. */
  function cueLines(script, lineID, runUp = false) {
    const index = script.lines.findIndex(l => l.id === lineID);
    if (index < 0) return [];
    const me = linePart(script.lines[index]);
    const before = script.lines.slice(0, index).filter(l => l.kind === 'speech');
    if (runUp) return before.slice(-2);
    const last = before[before.length - 1];
    return last && linePart(last) !== me ? [last] : [];
  }

  /* ---- Reading (Decision 076, S0 and S1): sections, contents, search, open parts ---- */

  /*
   * Acts and scenes are not lines: the parser sets a printed heading aside (a script's `sections`,
   * contract §4.1, each `{line, source}` at the line it opens), or keeps it as a stage direction
   * when it carries more. sectionLevel mirrors catalog/tools/script_parse.py section_level; both
   * run catalog/tests/golden/script_sections.json.
   */
  const SEC_NUM = '(?:[IVXLC]+|\\d+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|FIRST|SECOND|THIRD|FOURTH|'
    + 'FIFTH|SIXTH|SEVENTH|EIGHTH|NINTH|TENTH|LAST|PRIMUS|SECUNDUS|TERTIUS|QUARTUS|QUINTUS)';
  const SEC_ORD = '(?:FIRST|SECOND|THIRD|FOURTH|FIFTH|SIXTH|SEVENTH|EIGHTH|NINTH|TENTH|LAST)';
  const SECTION_ACT = new RegExp(`^[\\W_]*(?:ACT(?:US)?\\.?\\s+(${SEC_NUM})\\b|(?:THE\\s+)?(${SEC_ORD})\\s+ACT\\b)`, 'i');
  const SECTION_SCENE = new RegExp(`^[\\W_]*(?:SC(?:ENE|ENA|OENA)\\.?\\s+${SEC_NUM}\\b|(?:THE\\s+)?${SEC_ORD}\\s+SCENE\\b)`, 'i');
  const SECTION_PART = /^[\W_]*(?:PROLOGUE|EPILOGUE|INDUCTION)[\W_]*$/i;
  const firstLine = (text) => String(text || '').trim().split('\n')[0].trim();
  /** 'act', 'scene', 'part' (a prologue, epilogue or induction), or null. */
  function sectionLevel(text) {
    const f = firstLine(text);
    if (SECTION_ACT.test(f)) return 'act';
    if (SECTION_SCENE.test(f)) return 'scene';
    if (SECTION_PART.test(f)) return 'part';
    return null;
  }
  /** A heading as the reader names it: its first printed line, italic marks and runs of spaces dropped. */
  const sectionTitle = (text) => firstLine(text).replace(/_/g, '').replace(/\s+/g, ' ').trim();
  /** The act's number as printed, upper-cased ("ACT I. SCENE II." -> "I"), or null. */
  function actKey(text) {
    const m = SECTION_ACT.exec(firstLine(text));
    return m ? (m[1] || m[2]).toUpperCase() : null;
  }

  const sectionCache = new WeakMap();
  /**
   * Every section of a script in reading order: `{ line, index, level, title, act, isLine }`. An act
   * heading that repeats the act in hand is a scene; a heading with no speech under it is left out.
   * `isLine` is true when the heading is itself a stage-direction line (drawn as that line);
   * false when it is a printed heading the parser set aside (the reader draws it before `line`).
   */
  function sectionsOf(script) {
    if (sectionCache.has(script)) return sectionCache.get(script);
    const at = new Map((script.lines || []).map((l, i) => [l.id, i]));
    const out = [];
    let order = 0;
    for (const s of script.sections || []) {
      const level = sectionLevel(s.source);
      const index = at.get(s.line);
      if (level && index !== undefined) out.push({ line: s.line, index, level, title: sectionTitle(s.source), act: actKey(s.source), isLine: false, order: order++ });
    }
    (script.lines || []).forEach((l, index) => {
      if (l.kind === 'speech') return;
      const level = sectionLevel(l.source);
      if (level) out.push({ line: l.id, index, level, title: sectionTitle(l.source), act: actKey(l.source), isLine: true, order: order++ });
    });
    out.sort((a, b) => a.index - b.index || (a.isLine - b.isLine) || a.order - b.order);
    // An act heading repeating the act in hand ("ACT I. SCENE II." after "ACT I.") is a scene of it.
    let act = null;
    for (const s of out) {
      delete s.order;
      if (s.level === 'act' && act && s.act && s.act === act) s.level = 'scene';
      else if (s.level === 'act') act = s.act;
      else if (s.level === 'part') act = null;
    }
    // A section with no speech before the next one of its rank or higher is a printed list of the
    // acts (front matter), not a place in the play: it is left out of the contents.
    const speechBefore = [0];
    (script.lines || []).forEach((l, i) => { speechBefore[i + 1] = speechBefore[i] + (l.kind === 'speech' ? 1 : 0); });
    const rank = (s) => (s.level === 'scene' ? 1 : 0);
    const kept = out.filter((s, i) => {
      const next = out.slice(i + 1).find(t => rank(t) <= rank(s));
      const end = next ? next.index : (script.lines || []).length;
      return speechBefore[end] - speechBefore[s.index] > 0;
    });
    sectionCache.set(script, kept);
    return kept;
  }

  /* ---- Two parts, two voices (BIBLE C2; PLAYS-DESIGN §2.8 rule 4, §12.4) ---- */

  const SCENE_NUMBER = new RegExp(`(?:SC(?:ENE|ENA|OENA)\\.?\\s+(${SEC_NUM})\\b|(${SEC_ORD})\\s+SCENE\\b)`, 'i');
  const printedNumber = (n) => (/^([IVXLC]+|\d+)$/i.test(n) ? n.toUpperCase() : n[0].toUpperCase() + n.slice(1).toLowerCase());

  /** The scene a section names, from its own printed numbers: "Act II, Scene 1", "Scene 2", "the Prologue". -1: before the first. */
  function sceneName(script, unit) {
    const secs = sectionsOf(script);
    const s = secs[unit];
    if (!s) return 'the opening';
    if (s.level === 'part') {
      const word = /PROLOGUE|EPILOGUE|INDUCTION/i.exec(s.title)[0].toLowerCase();
      return `the ${word[0].toUpperCase()}${word.slice(1)}`;
    }
    let act = null;
    for (let k = unit; k >= 0 && secs[k].level !== 'part'; k--) {
      if (secs[k].level === 'act') { act = secs[k].act; break; }
    }
    const m = SCENE_NUMBER.exec(s.title);
    return [act && `Act ${printedNumber(act)}`, m && `Scene ${printedNumber(m[1] || m[2])}`].filter(Boolean).join(', ') || s.title;
  }

  const unitCache = new WeakMap();
  /** Which section each speech line falls in (-1 before the first), and the scenes each speaking part speaks in. */
  function sceneUse(script) {
    if (unitCache.has(script)) return unitCache.get(script);
    const secs = sectionsOf(script);
    const byLine = new Map(), byPart = new Map(), all = new Set();
    let u = -1;
    (script.lines || []).forEach((l, i) => {
      while (u + 1 < secs.length && secs[u + 1].index <= i) u += 1;
      if (l.kind !== 'speech') return;
      byLine.set(l.id, u);
      all.add(u);
      const p = linePart(l);
      if (!isSpeaking(p)) return;
      if (!byPart.has(p)) byPart.set(p, new Set());
      byPart.get(p).add(u);
    });
    const use = { byLine, byPart, all };
    unitCache.set(script, use);
    return use;
  }
  const partScenes = (script) => sceneUse(script).byPart;

  /** The scenes both speak in, in reading order. Each of `a`, `b` is a part id, or `{ part, lines }` for the lines held. */
  function sharedScenes(script, a, b) {
    const use = sceneUse(script);
    const unitsOf = (x) => (typeof x === 'string' ? use.byPart.get(x)
      : x.lines ? new Set(x.lines.map((id) => use.byLine.get(id)).filter((u) => u !== undefined))
        : use.byPart.get(x.part)) || new Set();
    const other = unitsOf(b);
    return [...unitsOf(a)].filter((u) => other.has(u)).sort((x, y) => x - y);
  }

  /**
   * The fact beside a second part that shares a scene with one its holder already has. `holds` in cast order:
   * `{ part, holder, lines? }`. Silent on a one-scene script and for a holder with every speaking part.
   */
  function doubledFacts(script, holds) {
    if (sceneUse(script).all.size < 2) return [];
    const speaking = castParts(script).map((p) => p.id).filter(isSpeaking);
    const held = holds.filter((h) => isSpeaking(h.part));
    const out = [];
    held.forEach((h, i) => {
      if (speaking.every((p) => held.some((x) => x.holder === h.holder && x.part === p))) return;
      for (const o of held.slice(0, i)) {
        if (o.holder !== h.holder || o.part === h.part) continue;
        const both = sharedScenes(script, o, h);
        if (!both.length) continue;
        const more = both.length > 1 ? `, and ${both.length - 1} more` : '';
        out.push({ part: h.part, holder: h.holder, line: `Both speak in ${sceneName(script, both[0])}${more}.` });
        break;
      }
    });
    return out;
  }

  /* ---- What a listener would miss (BIBLE C14; PLAYS-DESIGN §13 rule 3): counts, never advice ---- */

  const CROWD = 6;
  const UNNAMED = new Set(['announcer', 'narrator', 'voice']);
  const TITLE_WORDS = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'doctor', 'sir', 'lady', 'lord', 'the', 'a', 'an', 'old', 'young', 'little', 'first', 'second']);
  const nameWords = (s) => String(s).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  /** A part nobody is expected to call by name: an announcer, a narrator, a voice, or a numbered one. */
  const unnamed = (name) => UNNAMED.has(nameWords(name).join(' ')) || /\p{Nd}/u.test(name);

  /** The writer's facts, scenes first: a scene with more than six speaking parts, then a part no one names in a scene they share. */
  function writerFacts(script) {
    const use = sceneUse(script);
    const said = new Map(); // unit -> part -> the words it speaks there
    const secs = sectionsOf(script);
    let u = -1; // counted by place, as sceneUse does: a line not yet Done has no id
    for (const [i, l] of (script.lines || []).entries()) {
      while (u + 1 < secs.length && secs[u + 1].index <= i) u += 1;
      const p = l.kind === 'speech' ? linePart(l) : null;
      if (!p || !use.byPart.has(p)) continue;
      if (!said.has(u)) said.set(u, new Map());
      const unit = said.get(u);
      if (!unit.has(p)) unit.set(p, new Set());
      for (const x of l.parts || []) if (x.say !== undefined) for (const w of nameWords(x.say)) unit.get(p).add(w);
    }
    const out = [];
    const headed = secs.length > 0;
    for (const u of [...said.keys()].sort((a, b) => a - b)) {
      const n = said.get(u).size;
      if (n <= CROWD) continue;
      const where = headed ? sceneName(script, u) : 'the script';
      out.push(`${where[0].toUpperCase()}${where.slice(1)} has ${n} speaking parts.`);
    }
    for (const [p, units] of use.byPart) {
      const name = roleName(p);
      if (unnamed(name)) continue;
      const all = nameWords(name);
      const words = all.some(w => !TITLE_WORDS.has(w)) ? all.filter(w => !TITLE_WORDS.has(w)) : all;
      let shared = false, named = false;
      for (const u of units) {
        for (const [other, heard] of said.get(u)) {
          if (other === p) continue;
          shared = true;
          if (words.some(w => heard.has(w))) named = true;
        }
      }
      if (shared && !named) out.push(`No one says ${name}’s name.`);
    }
    return out;
  }

  /** The contents: acts (and prologues, epilogues) with their scenes; a scene before any act, or after an epilogue, stands alone. */
  function contentsOf(script) {
    const out = [];
    let act = null;
    for (const s of sectionsOf(script)) {
      if (s.level === 'act') {
        act = { ...s, scenes: [] };
        out.push(act);
      } else if (s.level === 'scene' && act) {
        act.scenes.push(s);
      } else {
        out.push({ ...s, scenes: [] });
        if (s.level === 'part') act = null;
      }
    }
    return out;
  }

  /** The act and the scene a line falls in: `{ act, scene }`, each a contents entry or null. */
  function placeOf(script, lineIndex) {
    let act = null, scene = null;
    for (const top of contentsOf(script)) {
      if (top.index > lineIndex) break;
      act = top; scene = null;
      for (const s of top.scenes) { if (s.index > lineIndex) break; scene = s; }
    }
    return { act, scene };
  }

  /** The printed words of a line, as one string: a speech's pieces joined, else its block. */
  const lineText = (line) => (line.kind === 'speech' && Array.isArray(line.parts)
    ? line.parts.map(pieceText).join(' ') : line.source || '');

  /** Folds case, accents, curly quotes and runs of space, keeping where each folded character came from. */
  function fold(text) {
    let out = '';
    const from = [];
    let space = false;
    for (let i = 0; i < text.length; i++) {
      let f = text[i];
      if (/\s/.test(f)) {
        if (space) continue;
        space = true; out += ' '; from.push(i); continue;
      }
      space = false;
      f = f.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
      for (const ch of f) { out += ch; from.push(i); }
    }
    return { out, from };
  }
  const foldCache = new WeakMap();
  /**
   * Search in a script (Decision 076): every line whose printed words hold the query, ignoring case,
   * accents, curly quotes and line breaks. `{ total, hits: [{ line, index, role, before, match, after }] }`,
   * the first `limit` hits in reading order, with up to `span` characters either side.
   */
  function searchScript(script, query, { limit = 100, span = 40 } = {}) {
    const q = fold(String(query || '').trim()).out;
    if (q.length < 2) return { total: 0, hits: [] };
    let folded = foldCache.get(script);
    if (!folded) { folded = (script.lines || []).map(l => { const t = lineText(l); return { t, ...fold(t) }; }); foldCache.set(script, folded); }
    const hits = [];
    let total = 0;
    folded.forEach((f, index) => {
      const at = f.out.indexOf(q);
      if (at < 0) return;
      total += 1;
      if (hits.length >= limit) return;
      const start = f.from[at];
      const end = f.from[at + q.length - 1] + 1;
      const line = script.lines[index];
      const b = Math.max(0, start - span);
      hits.push({ line: line.id, index, role: line.kind === 'speech' ? line.role : null,
        before: (b > 0 ? '…' : '') + f.t.slice(b, start).replace(/\s+/g, ' ').trimStart(),
        match: f.t.slice(start, end).replace(/\s+/g, ' '),
        after: f.t.slice(end, end + span).replace(/\s+/g, ' ').trimEnd() + (end + span < f.t.length ? '…' : '') });
    });
    return { total, hits };
  }

  /** A part's lines in reading order, as indexes into script.lines. */
  const lineIndexesOf = (script, part) => (script.lines || []).reduce((a, l, i) => (linePart(l) === part ? (a.push(i), a) : a), []);
  /** The first of `part`'s lines after `index` (direction 1) or before it (-1), or -1 when none. */
  function nextLineOf(script, part, index, direction = 1) {
    const mine = lineIndexesOf(script, part);
    if (direction > 0) { const n = mine.find(i => i > index); return n === undefined ? -1 : n; }
    for (let k = mine.length - 1; k >= 0; k--) if (mine[k] < index) return mine[k];
    return -1;
  }

  /** The speaking parts of a production still open (never sound effects or stage directions). */
  function openSpeakingParts(p, script) {
    const parts = script ? castParts(scoped(p, script)).map(x => x.id) : Object.keys(p.parts || {});
    return parts.filter(id => isSpeaking(id) && stateOf(p, id).status === 'open');
  }

  function refusalText(r) {
    switch (r.kind) {
      case 'notOpen': return 'This part is taken.';
      case 'speakingPartCannotBeSilent': return 'A speaking part needs a voice.';
      default: return String(r.message || r);
    }
  }

  /* ---- The mix as plain data (§4.2) ----
     Lines in script order, each a chosen human take with its in and out points, a gap,
     and a stored gain. Placement is relative, so a longer re-take ripples. A partial
     play has no timeline (§5 rule 3), and only a take can be placed. */

  class MixFailure extends Error {
    constructor(kind, detail) { super(kind); this.kind = kind; this.detail = detail; }
  }

  /** The gain to -16 LUFS (or `target`), held so the sample peak stays at or below -1 dBFS, within +-24 dB. */
  function gain(loudness, peak, target = TARGET_LUFS) {
    if (loudness === null || loudness === undefined || !isFinite(loudness)) return 1;
    let db = target - loudness;
    if (peak > 0) db = Math.min(db, PEAK_CEILING - 20 * Math.log10(peak));
    db = Math.min(Math.max(db, -24), 24);
    return Math.pow(10, db / 20);
  }

  /* ---- Sound in the mix (B32 §3.3, §4.2, §5.1) ----
     The production's `sound` block places cues against lines: Before and After sit in the gap and move later
     lines; Under and Bed move nothing. The duck is computed from where voice takes sit, never detected from
     audio, so every device and every export computes the same envelope (catalog/tests/golden/mix_sound.json). */

  const SOUND_VERSION = 1;
  /** UNVERIFIED depths and times (B32 §4.2 item 3): to set on a listening pass before the board ships. */
  const SOUND_DEFAULTS = Object.freeze({
    effectsDuckDb: -6, musicDuckDb: -12, attackMs: 120, releaseMs: 600, holdMs: 1000,
    effectsLufs: -19, musicLufs: -20, startMinMs: -2000, gainMinDb: -12, gainMaxDb: 6,
  });
  const PLACEMENTS = ['before', 'under', 'after', 'bed'];

  /** Frames for a time in ms, rounded half up the same way on every stack. */
  const msFrames = (ms, rate) => Math.floor((ms * rate) / 1000 + 0.5);
  const clampNum = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

  /** The sound block as the timeline reads it, or null when it places nothing. A newer version is refused, never guessed. */
  function readSound(block) {
    if (!block || typeof block !== 'object') return null;
    if (typeof block.v === 'number' && block.v > SOUND_VERSION) throw new MixFailure('soundVersion', block.v);
    const slots = (Array.isArray(block.slots) ? block.slots : []).filter(s => s && !s.silent && Array.isArray(s.sounds) && s.sounds.length);
    return slots.length ? { lanes: block.lanes || {}, slots } : null;
  }
  function hasSound(p) {
    try { return !!(p && readSound(p.sound)); } catch { return true; }
  }

  /**
   * A published ear drama with sound as a production the mix reads (§11.5a): the item's line files are the chosen
   * takes, its performed cues the Sound part's, and the published block the sound. A line taken back off the item
   * is read as a direction, so the rest still plays in place. `drama` is the Worker's finished record.
   */
  function dramaProduction(script, drama) {
    const take = (id, lineID, part, f) => ({ id, lineID, part, file: f.file, frames: f.frames, sampleRate: f.sample_rate,
      loudness: f.loudness, peak: f.peak || 0, bleed: false });
    const byLine = new Map((drama.lines || []).map(f => [f.line_id, f]));
    const lines = script.lines.map(l => (l.kind === 'speech' && !byLine.has(l.id) ? { ...l, kind: 'direction' } : l));
    const takes = [], chosen = {};
    for (const l of lines) {
      const f = byLine.get(l.id);
      if (!f) continue;
      takes.push(take(`l-${l.id}`, l.id, linePart(l), f));
      chosen[l.id] = `l-${l.id}`;
    }
    const slotLine = new Map();
    for (const s of (drama.sound && drama.sound.slots) || []) for (const x of s.sounds) if (x.src.take) slotLine.set(x.src.take, s.line);
    for (const f of drama.performed || []) takes.push(take(f.take, slotLine.get(f.take) || '', SOUND, f));
    return { script: { ...script, lines }, p: { id: `drama-${drama.id}`, parts: {}, takes, chosen, sound: drama.sound } };
  }

  function buildTimeline(script, p, { sampleRate = TAKE_RATE, gap = DEFAULT_GAP, resolveSound = null, withoutMissing = false } = {}) {
    script = scoped(p, script);
    const missing = missingSpeech(p, script);
    if (missing.length) throw new MixFailure('incomplete', missing);
    const flagged = needsRetake(p, script);
    if (flagged.length) throw new MixFailure('bleed', flagged);
    let sound = readSound(p.sound);
    // A range production's mix holds only the cues on its lines (Decision 091): the rest are out of it, never missing.
    if (sound && script.range) {
      const here = new Set(script.lines.map(l => l.id));
      const slots = sound.slots.filter(s => here.has(s.line));
      sound = slots.length ? { ...sound, slots } : null;
    }
    const D = SOUND_DEFAULTS;

    // Each sound with what it needs from its source; a source not on this device is named, never dropped silently.
    const entries = [];
    const left = [];
    if (sound) {
      sound.slots.forEach((slot) => slot.sounds.forEach((s) => {
        if (!PLACEMENTS.includes(s.at)) return;
        let info = null;
        if (s.src && s.src.take) {
          const t = takeById(p, s.src.take);
          if (t && t.bleed) throw new MixFailure('bleed', [slot.line]);
          if (t && t.sampleRate !== sampleRate) throw new MixFailure('sampleRate', t.id);
          if (t) info = { file: t.file, frames: t.frames, kind: 'effect', loudness: t.loudness, peak: t.peak };
        } else if (resolveSound && s.src) {
          info = resolveSound(s.src, s) || null;
        }
        if (!info || !(info.frames > 0)) { left.push(s.id); return; }
        entries.push({ slot, s, info, order: entries.length + left.length });
      }));
      if (left.length && !withoutMissing) throw new MixFailure('missingSounds', left);
    }
    const byLine = new Map();
    for (const e of entries) {
      if (!byLine.has(e.slot.line)) byLine.set(e.slot.line, []);
      byLine.get(e.slot.line).push(e);
    }

    const placements = [];
    const voice = [];
    const out = new Map();
    const anchors = new Map();
    const endAt = new Map();
    let cursor = 0;
    let placed = false;
    let lastVoiceEnd = 0;
    const gapFrames = Math.floor(gap * sampleRate);
    const nominal = () => (placed ? cursor + gapFrames : 0);
    // Establish (PLAYS-DESIGN §4.2): a bed is heard alone before the next spoken line, which waits.
    const establishOf = (e) => (e.s.at === 'bed' ? msFrames(clampNum(e.s.establishMs, 0, 4000, 0), sampleRate) : 0);
    const bedStarts = new Map();
    let waiting = 0;
    const startOf = (e) => msFrames(clampNum(e.s.startMs, D.startMinMs, 600000, 0), sampleRate);
    const lane = (e) => (e.s.at === 'bed' || e.info.kind === 'music' ? 'music' : 'effects');
    const place = (e, start, frames) => {
      const ln = lane(e);
      const laneDb = ((sound.lanes || {})[ln] || {}).duckDb;
      const duck = typeof e.s.duckDb === 'number' ? e.s.duckDb : (typeof laneDb === 'number' ? laneDb : (ln === 'music' ? D.musicDuckDb : D.effectsDuckDb));
      const level = gain(e.info.loudness, e.info.peak || 0, ln === 'music' ? D.musicLufs : D.effectsLufs)
        * Math.pow(10, clampNum(e.s.gainDb, D.gainMinDb, D.gainMaxDb, 0) / 20);
      const loop = (e.s.at === 'under' || e.s.at === 'bed') && !!e.s.loop;
      out.set(e.order, { slotID: e.slot.id, soundID: e.s.id, lineID: e.slot.line, at: e.s.at, src: e.s.src, file: e.info.file || null,
        lane: ln, start, frames, inFrame: 0, outFrame: e.info.frames, loop, gain: level,
        fadeIn: msFrames(clampNum(e.s.fadeInMs, 0, 600000, 0), sampleRate), fadeOut: msFrames(clampNum(e.s.fadeOutMs, 0, 600000, 0), sampleRate),
        duck: Math.min(0, Math.max(-60, duck)) });
    };

    for (const line of script.lines) {
      const mine = byLine.get(line.id) || [];
      for (const e of mine.filter(x => x.s.at === 'before')) {
        const s = Math.max(0, nominal() + startOf(e));
        place(e, s, e.info.frames);
        cursor = Math.max(cursor, s + e.info.frames);
        placed = true;
      }
      const beds = mine.filter(x => establishOf(x) > 0);
      // Where an establishing bed starts: where its line would have, before any wait.
      beds.forEach(e => bedStarts.set(e.order, nominal()));
      waiting = Math.max(waiting, ...beds.map(establishOf));
      const t = chosenTake(p, line.id);
      let anchor;
      if (t) {
        if (t.sampleRate !== sampleRate) throw new MixFailure('sampleRate', t.id);
        const start = nominal() + waiting;
        waiting = 0;
        placements.push({ lineID: line.id, takeID: t.id, file: t.file, start, inFrame: 0, outFrame: t.frames,
                          frames: t.frames, gain: gain(t.loudness, t.peak), bleed: !!t.bleed });
        cursor = start + t.frames;
        placed = true;
        lastVoiceEnd = cursor;
        if (linePart(line) !== SOUND) voice.push([start, cursor]);
        anchor = [start, cursor];
      } else {
        const at = nominal();
        anchor = [at, at];
      }
      anchors.set(line.id, anchor);
      endAt.set(line.id, lastVoiceEnd);
      for (const e of mine.filter(x => x.s.at === 'after')) {
        const s = Math.max(0, nominal() + startOf(e));
        place(e, s, e.info.frames);
        cursor = Math.max(cursor, s + e.info.frames);
        placed = true;
      }
    }
    // Under and Bed move nothing, so they are placed once every line has its place.
    for (const e of entries) {
      if (e.s.at !== 'under' && e.s.at !== 'bed') continue;
      const anchor = anchors.get(e.slot.line);
      if (!anchor) continue;
      const s = Math.max(0, (bedStarts.has(e.order) ? bedStarts.get(e.order) : anchor[0]) + startOf(e));
      let frames;
      if (e.s.at === 'under') {
        frames = e.s.loop ? anchor[1] - s : e.info.frames;
      } else {
        const until = endAt.has(e.s.until) ? endAt.get(e.s.until) : anchor[1];
        frames = until + msFrames(clampNum(e.s.fadeOutMs, 0, 600000, 0), sampleRate) - s;
        if (!e.s.loop) frames = Math.min(frames, e.info.frames);
      }
      if (frames <= 0) frames = e.info.frames;
      place(e, s, frames);
    }
    if (!sound) return { sampleRate, placements, totalFrames: cursor };
    const sounds = [...out.keys()].sort((a, b) => a - b).map(k => out.get(k));
    const merged = [];
    const hold = msFrames(D.holdMs, sampleRate);
    for (const v of voice) {
      const last = merged[merged.length - 1];
      if (last && v[0] - last[1] < hold) last[1] = Math.max(last[1], v[1]);
      else merged.push([v[0], v[1]]);
    }
    const totalFrames = sounds.reduce((m, x) => Math.max(m, x.start + x.frames), cursor);
    return { sampleRate, placements, totalFrames, sounds, voice: merged, left };
  }

  /**
   * The duck as breakpoints [frame, dB] for one depth: full level outside voice, `depthDb` inside, ramping
   * linearly in dB over the attack before each voice interval and the release after it. Empty for Off (0 dB).
   */
  function duckEnvelope(voice, depthDb, sampleRate = TAKE_RATE) {
    if (!(depthDb < 0)) return [];
    const a = msFrames(SOUND_DEFAULTS.attackMs, sampleRate), r = msFrames(SOUND_DEFAULTS.releaseMs, sampleRate);
    const out = [];
    for (const [s, e] of voice) out.push([s - a, 0], [s, depthDb], [e, depthDb], [e + r, 0]);
    return out;
  }

  /** The envelope's linear gain for each of `count` frames from `from`. */
  function duckGains(points, from, count) {
    const g = new Float64Array(count).fill(1);
    if (!points.length) return g;
    let j = 0;
    let lastDb = 0, lastLin = 1;
    for (let i = 0; i < count; i++) {
      const f = from + i;
      while (j < points.length && points[j][0] <= f) j++;
      let db;
      if (j === 0 || j === points.length) db = 0;
      else {
        const [f0, d0] = points[j - 1], [f1, d1] = points[j];
        db = f1 === f0 ? d1 : d0 + ((d1 - d0) * (f - f0)) / (f1 - f0);
      }
      if (db !== lastDb) { lastDb = db; lastLin = Math.pow(10, db / 20); }
      g[i] = lastLin;
    }
    return g;
  }

  /**
   * One sound placement's samples over timeline frames [from, from + count), added into `into`: the source (looped
   * when the placement loops), times its gain, the duck, and its fades (linear in amplitude).
   */
  function renderSound(x, samples, points, from, count, into) {
    const a = Math.max(from, x.start), b = Math.min(from + count, x.start + x.frames);
    if (a >= b) return into;
    const end = Math.min(x.outFrame, samples.length);
    const span = end - x.inFrame;
    if (span <= 0) return into;
    const duck = duckGains(points, a, b - a);
    for (let f = a; f < b; f++) {
      const k = f - x.start;
      if (!x.loop && k >= span) break;
      const src = x.inFrame + (x.loop ? k % span : k);
      let g = x.gain * duck[f - a];
      if (x.fadeIn > 0 && k < x.fadeIn) g *= k / x.fadeIn;
      if (x.fadeOut > 0 && x.frames - k < x.fadeOut) g *= (x.frames - k) / x.fadeOut;
      into[f - from] += samples[src] * g;
    }
    return into;
  }

  /** The one scalar that holds a mix with sound at or below -1 dBFS sample peak (no limiter, B32 §4.3). */
  const mixScalar = (peak) => { const ceiling = Math.pow(10, PEAK_CEILING / 20); return peak > ceiling ? ceiling / peak : 1; };

  /**
   * Renders a timeline into a 16-bit mono WAV Blob, in chunks of `chunkSeconds`
   * so a long play never holds its whole mix in memory. `makeContext(channels,
   * frames, rate)` is an OfflineAudioContext in the browser; `loadTake(placement)`
   * returns the samples of a take or, for a sound placement, its cue. It reads only
   * what the timeline names, and a timeline holds only human takes and evidenced
   * cues, so a device voice cannot reach the mix. A take the bleed check flagged is
   * refused, never mixed (§8 rule 3). With sound, the mix renders twice: the first
   * pass measures the sum's peak, the second writes it with one scalar (B32 §4.3).
   */
  async function renderMix(timeline, loadTake, makeContext, { chunkSeconds = 30, onProgress = null } = {}) {
    const flagged = timeline.placements.find(x => x.bleed);
    if (flagged) throw new MixFailure('bleed', [flagged.lineID]);
    const rate = timeline.sampleRate;
    const chunk = Math.max(1, Math.round(chunkSeconds * rate));
    const sounds = timeline.sounds || [];
    const points = new Map();
    const pointsFor = (depth) => { if (!points.has(depth)) points.set(depth, duckEnvelope(timeline.voice || [], depth, rate)); return points.get(depth); };
    const keyOf = (x) => (x.takeID ? `t:${x.takeID}` : `s:${x.soundID}`);
    const chunks = Math.max(1, Math.ceil(timeline.totalFrames / chunk));
    const passes = sounds.length ? 2 : 1;
    let passNo = 0;
    const pass = async (write) => {
      const loaded = new Map();
      const base = passNo++ * chunks;
      const load = async (x) => { const k = keyOf(x); if (!loaded.has(k)) loaded.set(k, await loadTake(x)); return loaded.get(k); };
      for (let c0 = 0; c0 < timeline.totalFrames; c0 += chunk) {
        const c1 = Math.min(timeline.totalFrames, c0 + chunk);
        const ctx = makeContext(1, c1 - c0, rate);
        const add = (data, at, offset) => {
          const buffer = ctx.createBuffer(1, data.length, rate);
          buffer.getChannelData(0).set(data);
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          return { src, start: () => src.start(at, offset) };
        };
        for (const p of timeline.placements) {
          if (p.start + p.frames <= c0 || p.start >= c1) continue;
          const samples = await load(p);
          const win = samples.subarray(Math.min(p.inFrame, samples.length), Math.min(p.outFrame, samples.length));
          if (!win.length) continue;
          const { src, start } = add(win, Math.max(0, p.start - c0) / rate, Math.max(0, c0 - p.start) / rate);
          const g = ctx.createGain();
          g.gain.value = p.gain;
          src.connect(g);
          g.connect(ctx.destination);
          start();
        }
        if (sounds.length) {
          const bed = new Float32Array(c1 - c0);
          for (const x of sounds) {
            if (x.start + x.frames <= c0 || x.start >= c1) continue;
            renderSound(x, await load(x), pointsFor(x.duck), c0, c1 - c0, bed);
          }
          const { src, start } = add(bed, 0, 0);
          const g = ctx.createGain();
          g.gain.value = 1;
          src.connect(g);
          g.connect(ctx.destination);
          start();
        }
        const rendered = await ctx.startRendering();
        write(rendered.getChannelData(0));
        if (onProgress) onProgress(base + Math.round(c0 / chunk) + 1, chunks * passes);
        for (const k of [...loaded.keys()]) {
          const done = [...timeline.placements, ...sounds].filter(x => keyOf(x) === k).every(x => x.start + x.frames <= c1);
          if (done) loaded.delete(k);
        }
      }
    };
    let scalar = 1;
    if (sounds.length) {
      let peak = 0;
      await pass((d) => { for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; } });
      scalar = mixScalar(peak);
    }
    const parts = [wavHeader(timeline.totalFrames, rate, 16)];
    await pass((d) => {
      if (scalar !== 1) { const s = new Float32Array(d.length); for (let i = 0; i < d.length; i++) s[i] = d[i] * scalar; d = s; }
      parts.push(pcmBytes(d, 16));
    });
    return new Blob(parts, { type: 'audio/wav' });
  }

  /* ---- Loudness (ITU-R BS.1770, mono) ---- */

  function biquad(x, b, a) {
    const y = new Float64Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const out = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = out;
      y[i] = out;
    }
    return y;
  }

  /** K-weighting with the libebur128 filter design, valid at any sample rate. */
  function kWeighted(x, fs) {
    let k = Math.tan(Math.PI * 1681.974450955533 / fs);
    const vh = Math.pow(10, 3.999843853973347 / 20), vb = Math.pow(vh, 0.4996667741545416);
    let q = 0.7071752369554196;
    let a0 = 1 + k / q + k * k;
    const s1b = [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0];
    const s1a = [2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0];
    k = Math.tan(Math.PI * 38.13547087602444 / fs);
    q = 0.5003270373238773;
    a0 = 1 + k / q + k * k;
    const s2a = [2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0];
    return biquad(biquad(Float64Array.from(x), s1b, s1a), [1, -2, 1], s2a);
  }

  /** Integrated loudness: 400 ms blocks every 100 ms, the -70 LUFS and -10 LU gates. Null when silent. */
  function integratedLoudness(samples, sampleRate) {
    const w = kWeighted(samples, sampleRate);
    const block = Math.floor(sampleRate * 0.4), hop = Math.floor(sampleRate * 0.1);
    if (w.length < block || block <= 0) return null;
    const powers = [];
    for (let start = 0; start + block <= w.length; start += hop) {
      let sum = 0;
      for (let i = start; i < start + block; i++) sum += w[i] * w[i];
      powers.push(sum / block);
    }
    const loud = (z) => -0.691 + 10 * Math.log10(z);
    const absolute = powers.filter(z => z > 0 && loud(z) > -70);
    if (!absolute.length) return null;
    const relative = loud(absolute.reduce((a, b) => a + b, 0) / absolute.length) - 10;
    const gated = absolute.filter(z => loud(z) > relative);
    if (!gated.length) return null;
    return loud(gated.reduce((a, b) => a + b, 0) / gated.length);
  }

  /* ---- A take that is too loud or too quiet (§4.7 rule 8). -40 has not been measured on devices. ---- */

  const CLIP_LEVEL = 0.999;
  const QUIET_LUFS = -40;

  /** Runs of three or more samples in a row at full scale. */
  function clippedRuns(samples) {
    let runs = 0, n = 0;
    for (let i = 0; i < samples.length; i++) {
      if (Math.abs(samples[i]) >= CLIP_LEVEL) { if (++n === 3) runs += 1; } else n = 0;
    }
    return runs;
  }

  /** 'loud', 'quiet' or null; a take with no measured loudness is not judged. */
  function takeFault(loudness, runs) {
    if (loudness === null || loudness === undefined || !isFinite(loudness)) return null;
    if (runs >= 2) return 'loud';
    return loudness < QUIET_LUFS ? 'quiet' : null;
  }

  const isTakeFault = (reason) => reason === 'loud' || reason === 'quiet';

  function samplePeak(samples) {
    let m = 0;
    for (let i = 0; i < samples.length; i++) { const v = Math.abs(samples[i]); if (v > m) m = v; }
    return m;
  }

  function rms(samples) {
    if (!samples.length) return 0;
    let s = 0;
    for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
    return Math.sqrt(s / samples.length);
  }

  /* ---- The end of a line (§2.4): an energy detector on 20 ms frames, its floor from the room tone ---- */

  const MIN_THRESHOLD = 0.003;   // about -50 dBFS RMS
  /**
   * The room's floor from a microphone check (§4.3 rule 5): the mean of the quietest fifth of its 20 ms
   * frames' RMS, the last five seconds at most, so speaking to see the meter move does not raise it.
   */
  const ROOM_FLOOR_FRAMES = 250;
  function roomFloor(frames) {
    const last = Array.from(frames).slice(-ROOM_FLOOR_FRAMES).sort((a, b) => a - b);
    if (!last.length) return 0;
    const n = Math.max(1, Math.floor(last.length / 5));
    let sum = 0;
    for (let i = 0; i < n; i++) sum += last[i];
    return sum / n;
  }
  const thresholdFor = (roomToneRMS) => Math.max(MIN_THRESHOLD, roomToneRMS * 4);

  class LineEndDetector {
    constructor(sampleRate, roomToneRMS, trailingSilence = 1.0) {
      this.sampleRate = sampleRate;
      this.threshold = thresholdFor(roomToneRMS);
      this.trailingSilence = trailingSilence;
      this.frameLength = Math.floor(sampleRate * 0.02);
      this.onset = null;
      this.end = null;
      this.position = 0;
      this.loudRun = 0;
      this.lastLoud = 0;
      this.pending = [];
    }

    /** Feeds microphone samples; returns { type: 'onset' | 'end', frame } when one happens. */
    feed(samples) {
      for (let i = 0; i < samples.length; i++) this.pending.push(samples[i]);
      let event = null;
      let at = 0;
      while (this.pending.length - at >= this.frameLength && this.end === null) {
        const frame = this.pending.slice(at, at + this.frameLength);
        at += this.frameLength;
        if (rms(frame) >= this.threshold) {
          this.loudRun += 1;
          this.lastLoud = this.position + this.frameLength;
          if (this.onset === null && this.loudRun >= 3) {
            this.onset = this.position - 2 * this.frameLength;
            event = { type: 'onset', frame: this.onset };
          }
        } else {
          this.loudRun = 0;
        }
        this.position += this.frameLength;
        if (this.onset !== null && this.position - this.lastLoud >= this.trailingSilence * this.sampleRate) {
          this.end = this.lastLoud;
          event = { type: 'end', frame: this.lastLoud };
        }
      }
      this.pending = this.pending.slice(at);
      return event;
    }
  }

  /** The kept window, [from, to): onset less 250 ms to the end plus 250 ms (§4.2); no onset keeps it all. */
  function lineWindow(onset, end, total, sampleRate) {
    if (onset === null || onset === undefined) return [0, total];
    const handle = Math.floor(sampleRate * 0.25);
    const lower = Math.max(0, onset - handle);
    const upper = Math.min(total, (end === null || end === undefined ? total : end) + handle);
    return [lower, Math.max(lower, upper)];
  }

  /** A take's longest length (§4.7 rule 6): the microphone closes here and the take is kept. */
  const TAKE_MAX_SECONDS = 180;
  /** Under this RMS (-60 dBFS) a whole capture is a dead input (§4.7 rule 2). */
  const DEAD_INPUT_RMS = 0.001;
  /** Seconds after a line's onset by which it should have ended: twice its words at 2.5 a second, and 3 (§4.7 rule 6). */
  function lineOverrunSeconds(line) {
    const words = line ? spokenText(line).split(/\s+/).filter(Boolean).length : 0;
    return 2 * (words / 2.5) + 3;
  }

  /**
   * The one sentence for a microphone that did not start, stopped, or heard nothing (§4.7 rules 1 to 4), on every
   * recording surface. `denied` is the surface's own sentence for a refused permission.
   */
  function micRefusal(reason, denied = 'Ear Drama needs the microphone to record your part. Allow it for this site in the browser\'s settings.', part = '') {
    if (!reason) return null;
    if (reason === 'loud') return 'Too loud. Move back.';
    if (reason === 'quiet') return 'Too quiet. Move closer.';
    if (reason === 'busy') return part ? `${partTitle(part)} is still recording.` : 'Another part is still recording.';
    if (reason === 'NotAllowedError' || reason === 'SecurityError') return denied;
    if (reason === 'NotFoundError' || reason === 'OverconstrainedError') return 'No microphone found.';
    if (reason === 'NotReadableError' || reason === 'AbortError') return 'Another app or tab is using the microphone.';
    if (reason === 'silent') return 'The microphone heard nothing.';
    if (reason === 'stopped') return 'The microphone stopped.';
    if (reason === 'hidden') return 'The take stopped when you left this page.';
    if (reason === 'save') return 'This take was not saved.';
    return 'Recording did not start.';
  }

  /** The web's bleed check (PLAYS-DESIGN §4.1, "level only"): how much of the time the
   *  device voice read, the microphone heard more than the room. Holds counts, never samples. */
  class CueMeter {
    constructor(sampleRate, threshold) {
      this.frameLength = Math.max(1, Math.floor(sampleRate * 0.02));
      this.threshold = threshold;
      this.frames = 0;
      this.loud = 0;
      this.sum = 0;
      this.n = 0;
    }
    feed(samples) {
      for (let i = 0; i < samples.length; i++) {
        this.sum += samples[i] * samples[i];
        if (++this.n === this.frameLength) {
          this.frames += 1;
          if (Math.sqrt(this.sum / this.n) >= this.threshold) this.loud += 1;
          this.sum = 0;
          this.n = 0;
        }
      }
    }
    fraction() { return this.frames ? this.loud / this.frames : 0; }
  }

  /* ---- WAV (PCM, mono) ---- */

  function wavHeader(frames, rate, bits) {
    const bytes = bits / 8;
    const h = new DataView(new ArrayBuffer(44));
    const tag = (o, s) => { for (let i = 0; i < 4; i++) h.setUint8(o + i, s.charCodeAt(i)); };
    tag(0, 'RIFF'); h.setUint32(4, 36 + frames * bytes, true); tag(8, 'WAVE');
    tag(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
    h.setUint32(24, rate, true); h.setUint32(28, rate * bytes, true); h.setUint16(32, bytes, true);
    h.setUint16(34, bits, true);
    tag(36, 'data'); h.setUint32(40, frames * bytes, true);
    return new Uint8Array(h.buffer);
  }

  function pcmBytes(samples, bits) {
    const bytes = bits / 8;
    const out = new Uint8Array(samples.length * bytes);
    const max = bits === 24 ? 8388607 : 32767;
    for (let i = 0; i < samples.length; i++) {
      const v = Math.round(Math.max(-1, Math.min(1, samples[i])) * max);
      const o = i * bytes;
      out[o] = v & 0xff;
      out[o + 1] = (v >> 8) & 0xff;
      if (bytes === 3) out[o + 2] = (v >> 16) & 0xff;
    }
    return out;
  }

  /** Mono PCM samples as a WAV file's bytes (24-bit for takes, §4.2). */
  function encodeWav(samples, rate, bits = 24) {
    const head = wavHeader(samples.length, rate, bits);
    const body = pcmBytes(samples, bits);
    const out = new Uint8Array(head.length + body.length);
    out.set(head, 0);
    out.set(body, head.length);
    return out;
  }

  /** A PCM WAV's samples (channel 0) at its own rate. */
  function decodeWav(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV file');
    let o = 12, rate = 0, bits = 16, channels = 1;
    while (o + 8 <= bytes.length) {
      const id = tag(o), size = v.getUint32(o + 4, true);
      if (id === 'fmt ') {
        channels = v.getUint16(o + 10, true);
        rate = v.getUint32(o + 12, true);
        bits = v.getUint16(o + 22, true);
      } else if (id === 'data') {
        const width = bits / 8;
        const frames = Math.floor(Math.min(size, bytes.length - o - 8) / (width * channels));
        const samples = new Float32Array(frames);
        for (let i = 0; i < frames; i++) {
          const p = o + 8 + i * width * channels;
          let s;
          if (width === 3) {
            s = bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16);
            if (s & 0x800000) s |= ~0xffffff;
            s /= 8388608;
          } else {
            s = v.getInt16(p, true) / 32768;
          }
          samples[i] = s;
        }
        return { samples, sampleRate: rate };
      }
      o += 8 + size + (size % 2);
    }
    throw new Error('WAV file has no data');
  }

  return {
    DIRECTIONS, SOUND, STANDIN, TAKE_RATE, DEFAULT_GAP, TARGET_LUFS, PEAK_CEILING,
    BLEED_LOUD_FRACTION, MIN_THRESHOLD, roomFloor, ROOM_FLOOR_FRAMES, now, uuid, clone,
    role, roleName, isSpeaking, GROUP_FIRST, GROUP_WHOLE, GROUP_LAST, groupPart, isGroupPart, MAX_VOICES, voicesIn, sumVoices, replaceTake, takeFiles, partTitle, linePart, pieceKind, pieceText, CUE_WORDS, cueRows, spokenText, printed, displayName, authorName, authorLine,
    WORDS_PER_MINUTE, voicesOf, minutesOf, castOf, partCountOf, VOICE_BANDS, LENGTH_BANDS, voiceBand, lengthBand, pickList, fnv1a64, todaysPlay, scenePool, todaysScene, openingOf,
    linesFor, speechLineIDs, castParts, partScenes, sharedScenes, sceneName, doubledFacts, writerFacts,
    PRODUCTION_FORMAT, now, rangeSpan, scoped, wholeOf, rangeDrifted, dropRange, rangeTitle, sameRange, migrateProduction, productionTooNew,
    newProduction, isEmptyProduction, limitHolders, secondNeedsAccount, madeHereLeads, stateOf, takeById, chosenTake, usableTake, takesFor, addTake, choose, unusedTakes, soundTakeIDs, discardUnused, deleteTake,
    fingerprint, mixFileName, stableStringify, classPlay, authorCredit, creditsOf, pageCredits,
    Refusal, order, next, settle, take, putDown, leaveSilent, missingLines, missingSpeech, needsRetake, isComplete, yoursShown, allLabel, rowLine,
    cueLines, sectionLevel, sectionTitle, actKey, sectionsOf, contentsOf, placeOf, lineText, fold, searchScript,
    lineIndexesOf, nextLineOf, openSpeakingParts, refusalText, listenPlan, runPlan, discardRun, PART_HUES, partHue, MODES, lengthLine, authorFacts, lifeYears,
    MixFailure, gain, buildTimeline, renderMix, micAct, lineAct,
    SOUND_VERSION, SOUND_DEFAULTS, dramaProduction, hasSound, readSound, msFrames, duckEnvelope, duckGains, renderSound, mixScalar,
    integratedLoudness, clippedRuns, takeFault, isTakeFault, samplePeak, rms, thresholdFor, LineEndDetector, lineWindow, CueMeter, TAKE_MAX_SECONDS, DEAD_INPUT_RMS, lineOverrunSeconds, micRefusal,
    wavHeader, pcmBytes, encodeWav, decodeWav,
  };
})();
