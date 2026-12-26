/**
 * The one data client. Views never call fetch(); everything they read comes
 * through API, from the catalog's web projection (docs/CATALOG-CONTRACT.md §4),
 * built by catalog/tools/build_web_projection.py.
 *
 * The data base is the <meta name="ed-data"> on the page (default "data/"),
 * resolved against the page. Every fetch is bounded; a failed one is reported
 * as `offline` when the browser says it is, `missing` on a 404, `error` else.
 *
 * Nothing here judges rights, ranks copies, or matches identity: the
 * projection decided all of it (the contract's one rule). The few functions
 * that must agree with the builder (fnv1a, tokens, termFile) mirror it word
 * for word and are tested against it.
 */
const API = (() => {
  'use strict';

  // A packaged TV app (webOS .ipk, Tizen .wgt) runs its page from file://,
  // where a relative base names a folder that is not in the package; it reads
  // the site's projection instead (tools/test_packaged_origin.mjs).
  const CANONICAL_ROOT = new URL('https://eardrama.org/');
  const PAGES_ROOT = typeof location === 'undefined' ? new URL('http://localhost/')
    : /^https?:$/.test(location.protocol) ? new URL('.', location.href) : CANONICAL_ROOT;

  function dataBase() {
    const meta = typeof document !== 'undefined' && document.querySelector('meta[name="ed-data"]');
    return new URL((meta && meta.content) || 'data/', PAGES_ROOT);
  }

  // The ?offline=1 door (tools/app_config.py HOOK_FORCE_OFFLINE) is read once, at load, so it
  // outlives navigation: it fakes the offline state for a screenshot, never the network.
  const forcedOffline = (() => {
    if (typeof location === 'undefined' || !location.search) return false;
    const params = new URLSearchParams(location.search);
    return params.get('offline') === '1';
  })();

  /** Offline is the browser's word (WEB-DESIGN §7.3), or the door's. */
  function isOffline() {
    return forcedOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
  }

  /** The status line while offline, else null. */
  function offlineLine() { return isOffline() ? 'You are offline.' : null; }

  const cache = new Map();

  /** A page left open for hours: the next read of any published file goes to the network again (WL-19). */
  function dropCatalog() { cache.clear(); }

  class DataError extends Error {
    constructor(kind, message) { super(message); this.kind = kind; }
  }

  async function getJSON(path, timeout = 15000) {
    if (cache.has(path)) return cache.get(path);
    const p = (async () => {
      let resp;
      // One retry after a refused connection: a burst of shard fetches can
      // overflow a small server's accept queue (python's http.server, measured),
      // and a phone's network drops single requests the same way.
      for (let attempt = 0; ; attempt++) {
        try {
          resp = await fetch(new URL(path, dataBase()), { signal: AbortSignal.timeout(timeout) });
          break;
        } catch (e) {
          const off = isOffline();
          if (off || attempt >= 1 || e.name === 'TimeoutError') {
            throw new DataError(off ? 'offline' : 'error', `${e.message} ${path}`);
          }
          await new Promise(r => setTimeout(r, 300 + Math.random() * 300));
        }
      }
      if (resp.status === 404) throw new DataError('missing', path);
      if (!resp.ok) throw new DataError('error', `${resp.status} ${path}`);
      return resp.json();
    })();
    cache.set(path, p);
    p.catch(() => cache.delete(path));   // a failure is never cached; Retry refetches
    return p;
  }

  /* ---- Mirrors of the builder (catalog/tools/build_web_projection.py) ---- */

  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (const b of new TextEncoder().encode(str)) {
      h ^= b;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function shardOf(id, mask = 0xfff) {
    return (fnv1a(id) & mask).toString(16).padStart(3, '0');
  }

  /** FTS5 unicode61's words: diacritics and case folded, split on anything not a letter or digit. */
  function tokens(text) {
    if (!text) return [];
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }

  function termFile(word) {
    const p = Array.from(word).slice(0, 2).join('');
    return /^[a-z0-9]{2}$/.test(p) ? p : 'x' + Array.from(p).map(c => c.codePointAt(0).toString(16)).join('');
  }

  /* ---- Positional rows to objects ---- */

  function rowsOf(fields, rows) {
    return rows.map(r => {
      const o = {};
      fields.forEach((f, i) => { o[f] = r[i] === undefined ? null : r[i]; });
      return o;
    });
  }

  /** Browse's "Popular" (contract §3.3 `downloads`): counted rows first, most downloaded
      first; a row with no count (a play, a series never read, an older catalog) after,
      in `then`'s order, so a catalog without the field is A to Z. */
  function byDownloads(then) {
    return (a, b) => {
      const x = a.downloads > 0 ? a.downloads : null, y = b.downloads > 0 ? b.downloads : null;
      if (x !== y) {
        if (x === null) return 1;
        if (y === null) return -1;
        return y - x;
      }
      return then(a, b);
    };
  }

  /* ---- Art (contract §3.3a, Decision 069) ---- */

  const ART_FIELDS = ['url', 'width', 'height', 'credit', 'evidence', 'face', 'grade'];
  /** A published art array as an object, or null. */
  function artOf(a) {
    if (!Array.isArray(a) || !a[0]) return null;
    return rowsOf(ART_FIELDS, [a])[0];
  }
  /** An art row as the projection may carry it (an array, or an object with a url), else null. */
  function artRow(a) {
    if (Array.isArray(a)) return artOf(a);
    return a && typeof a === 'object' && typeof a.url === 'string' && a.url ? a : null;
  }
  /** A series' further pictures (contract §3.3a `gallery`), each with its own evidence, without the one
      the page already leads with; a strip is drawn only from two (WEB-DESIGN §6.4g). */
  function galleryOf(series, lead) {
    const seen = new Set(lead && lead.url ? [lead.url] : []);
    const out = [];
    for (const g of (series && Array.isArray(series.gallery) ? series.gallery : [])) {
      const a = artRow(g);
      if (!a || !a.evidence || !(a.width > 0 && a.height > 0) || seen.has(a.url)) continue;
      seen.add(a.url);
      out.push(a);
    }
    return out.length >= 2 ? out : [];
  }
  /** The picture that leads a series page: its landscape hero (contract `series.hero`) when it is wide,
      else its picture; null for the label. */
  function seriesLead(series) {
    const s = series || {};
    const hero = artRow(s.hero);
    if (hero && artShape(hero) === 'wide') return hero;
    return artRow(s.picture);
  }
  /** The picture that leads a play's page: its title page, else a photograph of its production, else its author's portrait, else null (its page as the label). */
  function playLead(script) {
    const s = script || {};
    return artRow(s.picture) || artRow(s.titlePage) || artRow(s.production) || artRow(s.authorArt) || null;
  }
  /** What a play's window may lead with outside its own page (B31 §1.4, contract §4.1 `picture.kind`): a picture of
      the play itself (`play_art.WINDOW_KINDS`), never its title page or its author's face; else null and the label. */
  const PLAY_WINDOW_KINDS = ['work', 'production', 'book'];
  function playWindowPicture(row) {
    const p = row && row.picture;
    return p && PLAY_WINDOW_KINDS.includes(p.kind) ? artRow(p) : null;
  }
  /** Commons' standard thumbnail steps; any other width is refused upstream. */
  const ART_STEPS = [120, 330, 500, 960];
  /** The one image helper: the served file at the smallest standard width at least `px` wide. */
  function artURL(art, px) {
    if (!art || !art.url) return null;
    const w = ART_STEPS.find(x => x >= px) || ART_STEPS[ART_STEPS.length - 1];
    return `${art.url}?width=${w}`;
  }

  /** A picture's shape (WEB-DESIGN §6.4a): wide past this width over height, else upright. The
      same number on every platform (iOS-DESIGN and ANDROID-DESIGN R11a). */
  const wideAspect = 1.15;
  /** Width over height from the projection, or null when the size was never read. */
  function artAspect(art) {
    return art && art.width > 0 && art.height > 0 ? art.width / art.height : null;
  }
  function artShape(art) {
    const a = artAspect(art);
    return a !== null && a > wideAspect ? 'wide' : 'upright';
  }
  /** The app's query for a path link (DEEP_LINKS.md): /series/{key} is ?series=, /episode/{id} is ?item=,
      the id percent-decoded once; null for any other path or a malformed escape. The router tries this
      first and falls back to the address's own query, so old ?series= links keep working. */
  function pathQuery(pathname) {
    const m = /^\/(series|episode)\/(.+?)\/?$/.exec(pathname || '');
    if (!m) return null;
    let id;
    try { id = decodeURIComponent(m[2]); } catch { return null; }
    return new URLSearchParams({ [m[1] === 'series' ? 'series' : 'item']: id });
  }

  /** The one link people share for a series or an episode: the path the apps share and the static page serves. */
  function shareLink(kind, id) {
    return `/${kind === 'series' ? 'series' : 'episode'}/${encodeURIComponent(id)}`;
  }

  /** The square a small slot (a tile, a cast face) shows, as {x, y, w, h} normalized to the
      image (contract §3.3a, WEB-DESIGN §6.4): around the published face box, the face about half
      the square and at most 4x zoom; without a face the largest square at 50% across and 20%
      down; null when the picture is wide with no face (not cropped) or its size is unknown (the
      caller keeps the plain fill crop). `least` is the smallest square a window can take, as a
      fraction of the height: the face stays centered and the square opens out to it, up to the
      largest. The same formula and golden cases on Apple and Android. */
  function cropRect(art, least = 0) {
    const a = artAspect(art);
    if (a === null) return null;
    const f = Array.isArray(art.face) && art.face.length === 4 ? art.face : null;
    if (!f && a > wideAspect) return null;
    const full = Math.min(a, 1);
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    let s = full, left = 0.5 * (a - full), top = 0.2 * (1 - full);
    if (f) {
      s = clamp(Math.max(2 * Math.max(f[2] * a, f[3]), least), full / 4, full);
      left = clamp((f[0] + f[2] / 2) * a - s / 2, 0, a - s);
      top = clamp(f[1] + f[3] / 2 - s / 2, 0, 1 - s);
    }
    return { x: left / a, y: top, w: s / a, h: s };
  }

  /** A portrait that fills a phone's page head (§6.4g): where the square sits down an upright picture with a
      face, 0 at the top to 1 at the bottom; null when the picture is not cropped. */
  function headCrop(art) {
    const a = artAspect(art);
    const f = art && Array.isArray(art.face) && art.face.length === 4 ? art.face : null;
    if (a === null || a >= 1 || !f) return null;
    return Math.min(1, Math.max(0, (f[1] + f[3] / 2 - a / 2) / (1 - a)));
  }

  /* ---- The grammar's decisions (WEB-DESIGN §6.4b, catalog-experience-design rule 11) ----
     The same rules and golden cases on Apple (Grammar.swift) and Android (Grammar.kt). */

  const MONO_STOP = new Set(['the', 'a', 'an', 'of', 'and', '&', 'in', 'on', 'to', 'for', 'el', 'la', 'le', 'de', 'der', 'die']);
  /** The title block's monogram: the initials of the first two words that start with a letter
      (articles and short joining words skipped), else the first letter or number. */
  function monogram(name) {
    const words = String(name || '').split(/[\s\-\u2013/]+/).map(w => w.replace(/^[^\p{L}\p{N}]+/u, '')).filter(Boolean);
    const lettered = words.filter(w => /^\p{L}/u.test(w) && !MONO_STOP.has(w.toLowerCase()));
    const m = lettered.slice(0, 2).map(w => w.charAt(0).toUpperCase()).join('');
    if (m) return m;
    const first = String(name || '').match(/[\p{L}\p{N}]/u);
    return first ? first[0].toUpperCase() : '';
  }
  /** The monogram's size in hundredths of the window, so it stands inside it: Big Shoulders
      capitals are at most 0.50 em wide, M 0.76, W 0.78, J 0.45, I and 1 0.27 (the bundled Bold, the widest cut we ship, measured 2026-10-30); at most 104. */
  function blockSize(m) {
    const w = [...String(m || '')].reduce((a, c) => a + (c === 'M' ? 0.76 : c === 'W' ? 0.78 : c === 'J' ? 0.45 : /[I1]/.test(c) ? 0.27 : 0.5) + 0.02, 0);
    return w ? Math.min(104, Math.floor(86 / w)) : 104;
  }
  /** A name's type step: 0 as set, 1 one level down (a word past 10 letters), 2 two (past 14). */
  function nameStep(name) {
    const L = Math.max(0, ...String(name || '').split(/[\s\-\u2013]+/).map(w => [...w].length));
    return L > 14 ? 2 : L > 10 ? 1 : 0;
  }
  /** A head board's name step: nameStep, and one more down for a long title (past 28 characters), two past 48. */
  function headNameStep(name) {
    const n = [...String(name || '')].length;
    return Math.max(nameStep(name), n > 48 ? 2 : n > 28 ? 1 : 0);
  }
  /** What a window of `slot` CSS px holds: {kind: 'crop', rect} around the face, {kind: 'whole'}
      for a wide picture with no face, or {kind: 'block'} (the title block) for no picture or one
      under the size floor (uniform-imagery-design §4: the crop's pixel height at least the slot,
      a face crop opening out to it before the floor refuses; a whole picture's short side at
      least half of it). An unknown size is a block. */
  function windowFill(art, slot) {
    if (!art || !art.url || !(art.width > 0 && art.height > 0)) return { kind: 'block' };
    const rect = cropRect(art, slot / art.height);
    if (!rect) return Math.min(art.width, art.height) >= slot / 2 ? { kind: 'whole' } : { kind: 'block' };
    return rect.h * art.height >= slot - 0.001 ? { kind: 'crop', rect } : { kind: 'block' };
  }
  /** An event line's pieces: each fact with the separator kept at its end, so a line may end on a
      dot and never opens with one. Empty facts drop out. */
  function eventParts(facts) {
    const v = (facts || []).filter(x => x !== null && x !== undefined && String(x).trim() !== '').map(String);
    return v.map((x, i) => (i < v.length - 1 ? `${x} \u00b7` : x));
  }
  /** The run strip's fixed axis (WEB-DESIGN §6.4b): every show's strip is the same object. */
  const RUN_AXIS = [1930, 1962];
  /** The strip's bar, as fractions of the axis, from the first to the last broadcast year; null
      when undated (the baseline alone). */
  function runSpan(first, last) {
    const y = (d) => (d && /^\d{4}/.test(d) ? +d.slice(0, 4) : null);
    const a = y(first), b = y(last) ?? a;
    if (a === null) return null;
    const [lo, hi] = RUN_AXIS, n = hi - lo + 1;
    const c = (v) => Math.min(hi, Math.max(lo, v));
    return { from: (c(a) - lo) / n, to: (c(Math.max(a, b)) - lo + 1) / n };
  }
  /** The strip's bars from the run histogram ([first year, count, count, ...], contract §3.3): one per
      year on the fixed axis, each bar's height its count over the show's busiest year; a year with no
      episode draws nothing; a year off the axis is held at the nearest edge. Null when the show has
      no histogram (the caller falls back to the first-to-last span). */
  function runBars(years) {
    if (!Array.isArray(years) || years.length < 2 || !Number.isFinite(+years[0])) return null;
    const [lo, hi] = RUN_AXIS, n = hi - lo + 1, counts = years.slice(1).map(Number);
    const peak = Math.max(...counts);
    if (!(peak > 0)) return null;
    const by = new Map();
    counts.forEach((c, i) => {
      if (!(c > 0)) return;
      const slot = Math.min(hi, Math.max(lo, +years[0] + i)) - lo;
      by.set(slot, (by.get(slot) || 0) + c);
    });
    const top = Math.max(...by.values());
    return [...by].sort((a, b) => a[0] - b[0]).map(([slot, c]) => ({ from: slot / n, to: (slot + 1) / n, h: c / top }));
  }
  /** An episode with neither a date nor a number: its row's leading slot shows the series' window. */
  const undatedBare = (ep) => !(ep.date && /^\d{4}/.test(ep.date)) && (ep.num === null || ep.num === undefined);
  /** Browse's A to Z letter: the sort key's first letter without accents, A to Z, else "#". */
  function azLetter(key) {
    const c = String(key || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().charAt(0).toUpperCase();
    return c >= 'A' && c <= 'Z' ? c : '#';
  }
  /** The letters that have shows, "#" first (the sort puts numbers and symbols before A). */
  function azLetters(keys) {
    const have = new Set(keys.map(azLetter));
    return ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l => have.has(l));
  }
  /* ---- Series and episode pages (WEB-DESIGN §6.4d): the rules every platform mirrors ---- */

  /** The picture that leads an episode's head board: the show's own image when the series picture is
      of the show, else the episode's star (the credit the row names, else the first cast with a
      picture), else the series' picture, else none (the title block). */
  function leadPicture(series, credits, star) {
    const s = series || {};
    if (s.picture && s.pictureKind === 'show') return s.picture;
    const cast = (credits || []).filter(c => c && c.art && (c.role || 'cast') === 'cast');
    const pick = (star && cast.find(c => c.person === star)) || cast[0];
    return pick ? pick.art : (s.picture || null);
  }
  /** Who is "On the air": the cast in billing order, each person once, at most `limit`. */
  function onAirOf(credits, limit = 6) {
    const seen = new Set(), out = [];
    for (const c of credits || []) {
      if ((c.role || 'cast') !== 'cast') continue;
      const k = c.person || c.name;
      if (seen.has(k)) continue;
      seen.add(k); out.push(c);
      if (out.length >= limit) break;
    }
    return out;
  }
  /** An air date as a person reads it (owner, 2026-10-31: spelled or abbreviated, never ISO), at the
      precision the catalog has (R1): "Sep 17, 1949", "Sep 1949", "1949". Anything else is returned as given. */
  const MON_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function mediumDate(iso) {
    const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(iso || '');
    if (!m) return iso || '';
    const mo = m[2] ? +m[2] : 0, day = m[3] ? +m[3] : 0;
    if (!mo) return m[1];
    if (mo > 12 || mo < 1) return iso;
    if (!day) return `${MON_ABBR[mo - 1]} ${m[1]}`;
    if (new Date(Date.UTC(+m[1], mo - 1, day)).getUTCMonth() !== mo - 1) return `${MON_ABBR[mo - 1]} ${m[1]}`;
    return `${MON_ABBR[mo - 1]} ${day}, ${m[1]}`;
  }

  /** A title the upload spelled with an ISO date ("Show (1947-04-14)") shows that date as a person reads it. */
  function titleDates(title) {
    return String(title).replace(/\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b/g, (d) => mediumDate(d));
  }

  /** An archive.org identifier, or something shaped like one: underscores, or a long run-together
      word of letters and numerals. Raw upload text never shows (AGENTS.md). */
  function looksLikeIdentifier(text) {
    return String(text || '').split(/\s+/).some(w => w.includes('_')
      || (w.length >= 10 && /[A-Za-z]/.test(w) && /\d/.test(w))
      || (w.length >= 24 && /[A-Za-z]/.test(w) && (w.match(/[A-Z]/g) || []).length >= 4));
  }
  /** The catalog's clean `label` for a copy, or '' (none published, or identifier-shaped). */
  function recordingNamed(rec) {
    const label = rec && typeof rec.label === 'string' ? rec.label.trim() : '';
    return label && !looksLikeIdentifier(label) ? label : '';
  }
  /** What names a copy in the Recordings list: the catalog's clean `label`, else the facts that tell
      the copies apart ("128 kbps · 29 min"; `length` arrives formatted), else "Best copy" / "Another
      copy". Never "Recording 2" and never the identifier. */
  function recordingLabel(rec, index, length = '') {
    const named = recordingNamed(rec);
    if (named) return named;
    const facts = [rec && rec.kbps ? `${rec.kbps} kbps` : null, length || null].filter(Boolean).join(' · ');
    return facts || (index === 0 ? 'Best copy' : 'Another copy');
  }
  /** The line under the name: "Best copy · 128 kbps · 29 min". `length` arrives formatted. A copy whose
      name already is its kbps and length (`named` false) does not say them twice. */
  function recordingFacts(rec, isBest, length, variantLines, partialLine, named = true, kind = null) {
    return [isBest ? 'Best copy' : null, named && rec.kbps ? `${rec.kbps} kbps` : null, named ? length : null,
            kindLine(kind), (variantLines && variantLines[rec.variant]) || rec.variant || null, rec.partial ? partialLine : null]
      .filter(Boolean).join(' · ');
  }

  /** An http(s) address, or null: what the catalog gave is a link only when it is one. */
  function safeLink(u) {
    try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
  }
  /** A show page's About: the paragraphs of `about.text` (split on blank lines), or none. */
  function aboutParagraphs(about) {
    return about && typeof about.text === 'string' ? about.text.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean) : [];
  }
  /** The address "From Wikipedia" links to; no link, no About (attribution is the price of the text). */
  function aboutLink(about) {
    return aboutParagraphs(about).length ? safeLink(about && about.url) : null;
  }
  /** A show's facts line, the entry point for a reader who does not know it: years, its one primary
      network (`series.network`, never the `networks` list: V8), the star, the episode count. `dates` and
      `count` arrive formatted. */
  function showFacts(s, dates, count) {
    return [dates || 'Undated', s.network, s.star ? `with ${s.star}` : null, count].filter(x => x && String(x).trim());
  }

  /** A run's or an episode's published hour ("20:00", always Eastern: contract §3.1a) as "8:00 PM ET", or null. */
  function hourET(t) {
    const m = /^(\d\d):(\d\d)$/.exec(t || '');
    return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? 'AM' : 'PM'} ET` : null;
  }
  /** The facts of an episode's event line: its date (or Undated), hour, network, sponsor or "Sustaining",
      length, season, and its number when the title does not already say it. `date` and `length` arrive
      formatted. A catalog older than the hour and `sustaining` names neither. */
  function episodeFacts(d, date, length) {
    return [date || 'Undated', date ? hourET(d.airTime) : null, d.network, d.sponsor || (d.sustaining ? 'Sustaining' : null),
            length, d.season ? `Season ${d.season}` : null,
            d.title && d.num !== null && d.num !== undefined ? `No. ${d.num}` : null]
      .filter(x => x !== null && x !== undefined && String(x).trim() !== '');
  }
  const RUN_DAYS = ['M', 'Tu', 'W', 'Th', 'F', 'Sa', 'Su'];
  const DAY_NAMES = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
  function dayPhrase(days) {
    const at = RUN_DAYS.map((d, i) => ((days || []).includes(d) ? i : -1)).filter(i => i >= 0);
    const names = at.map(i => DAY_NAMES[i]);
    if (names.length < 3) return names.join(' and ');
    if (at[at.length - 1] - at[0] === at.length - 1) return `${names[0]} to ${names[names.length - 1]}`;
    return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
  }
  /** One row of a show's Broadcast history (`series.runs`): years, network, day and hour, who paid. */
  function runLine(r) {
    const from = String(r.start || '').slice(0, 4), to = String(r.end || '').slice(0, 4);
    return [to && to !== from ? `${from} to ${to}` : from, r.network,
            [dayPhrase(r.days), hourET(r.time)].filter(Boolean).join(', '),
            r.sponsor || (r.sustaining ? 'Sustaining' : null)].filter(Boolean).join(' \u00b7 ');
  }
  /** The episodes of one history row (contract §3.1a): a full air date from start through end (a run with
      no end covers its first day) on one of its days. A row the catalog gave no count opens nothing. */
  const RUN_WEEK = ['Su', 'M', 'Tu', 'W', 'Th', 'F', 'Sa'];   // getUTCDay order
  function runEpisodes(run, episodes) {
    if (!(run.count > 0)) return [];
    const end = run.end || run.start;
    const unaired = new Set(run.unaired || []);   // auditions and rehearsals the pipeline found inside the run
    return episodes.filter(e => {
      const d = e.date || '';
      return !unaired.has(e.id) && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= run.start && d <= end
        && (run.days || []).includes(RUN_WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]);
    });
  }
  /** "Audition" or "Rehearsal" (`recordingKind`), a label beside the copy's others, or null. */
  const kindLine = (kind) => ({ audition: 'Audition', rehearsal: 'Rehearsal' })[kind] || null;

  /* ---- Home and Browse (WEB-DESIGN §6.4c): the rules every platform mirrors ---- */

  /** A show is a series of at least this many episodes (owner, 2026-10-29); the rest are single recordings, counted. */
  const SHOW_MIN = 5;
  const isShow = (episodes) => (episodes || 0) >= SHOW_MIN;
  /** Search's order of series rows: the shows, then the single recordings, each in the order it came (H3). A play
      is neither: it stays among the shows. */
  function partitionShows(rows) {
    const shows = [], singles = [];
    for (const r of rows) (r.kind === 'plays' || isShow(r.episodes) ? shows : singles).push(r);
    return { shows, singles };
  }

  /* ---- Search's filters (Decision 092, WEB-DESIGN §4.3, §4.6): one rule for the empty field and for a query ---- */

  /** The decades a series ran in, first through last (no last date: the first's alone), as every platform counts
      them (Apple `SearchFilters.decades(of:)`, Android `decadesSpanning`): "1950" lists Gunsmoke, 1949 to 1961. */
  function decadesOf(s) {
    const y0 = s.first && /^\d{4}/.test(s.first) ? Math.floor(+s.first.slice(0, 4) / 10) * 10 : null;
    if (y0 === null) return [];
    const y1 = s.last && /^\d{4}/.test(s.last) ? Math.max(y0, Math.floor(+s.last.slice(0, 4) / 10) * 10) : y0;
    const out = [];
    for (let d = y0; d <= y1; d += 10) out.push(String(d));
    return out;
  }
  const networksOf = (s) => (s.networks ? s.networks.split(', ') : []);
  /** Is any of the four narrowing filters set? (Sort and singles do not narrow what a query finds.) */
  const filterActive = (f) => !!(f.script || f.genre || f.decade || f.network);
  /** The rows a filter set keeps; `skips` leaves one facet out, so its own counts ignore its own choice
      (no offered choice yields zero rows). `f.singles` null skips the shows/singles split, as a query does. A
      play's record carries no genre, decade or network, so those narrow to series. */
  function browseFilter(rows, f, ...skips) {
    const on = (k) => !skips.includes(k);
    return rows.filter(s => (on('kind') ? !f.kind || s.kind === f.kind : true)
      && (s.kind === 'plays' || f.singles == null || !!f.singles === !isShow(s.episodes))
      && (on('script') ? !f.script || s.hasScript : true)
      && (on('genre') ? !f.genre || s.genre === f.genre : true)
      && (on('decade') ? !f.decade || decadesOf(s).includes(f.decade) : true)
      && (on('network') ? !f.network || networksOf(s).includes(f.network) : true));
  }
  /** Does a matched episode survive the filters? Its series answers genre, network and script; its own air
      date answers the decade. With no filter every episode stays. `series` is the index row (null when unknown). */
  function episodeKept(series, ep, f) {
    if (!filterActive(f)) return true;
    if (!series) return false;
    if (!browseFilter([series], { ...f, decade: '', singles: null }).length) return false;
    return !f.decade || (ep.date ? `${ep.date.slice(0, 3)}0` === f.decade : false);
  }
  /** The Sort choices over series rows (the popular order is the published downloads, contract §3.3). */
  function sortSeries(list, sort) {
    const key = s => s.sortName || s.name;
    const byName = (a, b) => key(a).localeCompare(key(b), 'en', { sensitivity: 'base' });
    const sorters = {
      popular: byDownloads(byName),
      name: byName,
      count: (a, b) => b.episodes - a.episodes || byName(a, b),
      first: (a, b) => (a.first || '9999').localeCompare(b.first || '9999') || byName(a, b),
    };
    return list.sort(sorters[sort] || sorters.popular);
  }
  /** The genre order of every stacked mark and legend. A series with no genre stacks last, in no hue. */
  const genreOrder = ['drama', 'mystery', 'comedy', 'serial', 'western', 'scifi', 'documentary', 'news'];
  /** One day's broadcasts by year: [{ year, total, genres: {genre: n} }] oldest first, the year with the
      most (the earlier on a tie) as `peak`, the count and the genres seen in genreOrder. `genreOf(row)` is
      a genre or ''. Rows without a four-digit year are not on the strip. */
  function dayYears(rows, genreOf) {
    const by = new Map();
    for (const r of rows) {
      const y = r.date && /^\d{4}/.test(r.date) ? +r.date.slice(0, 4) : null;
      if (y === null) continue;
      const g = genreOf(r) || '';
      const o = by.get(y) || { year: y, total: 0, genres: {} };
      o.total++; o.genres[g] = (o.genres[g] || 0) + 1;
      by.set(y, o);
    }
    const years = [...by.values()].sort((a, b) => a.year - b.year);
    let peak = null;
    for (const y of years) if (peak === null || y.total > peak.total) peak = y;
    const seen = new Set(years.flatMap(y => Object.keys(y.genres)));
    return { years, peak: peak && peak.year, count: years.reduce((a, y) => a + y.total, 0),
             genres: genreOrder.filter(g => seen.has(g)) };
  }
  /** One night's rows as shows: a show's first row of the night only (the same title the same night folded
      once), singles counted and left out. `seriesOf(row)` gives { episodes } or null. */
  function nightShows(rows, seriesOf) {
    const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const seen = new Set(), shows = [];
    let singles = 0;
    for (const r of rows) {
      const s = seriesOf(r);
      if (!s || !isShow(s.episodes)) { singles++; continue; }
      const k = norm(r.title);
      if (seen.has(k)) continue;
      seen.add(k); shows.push(r);
    }
    return { shows, singles };
  }
  /** Browse's decade by genre field: the shows on the air per cell (a show counts in every decade it ran,
      `decadesOf`), decades in order. A show with no genre or no first year is counted in `none` and left off. */
  function decadeField(shows) {
    const cell = new Map(), decades = new Set();
    let none = 0;
    for (const s of shows) {
      if (!s.genre || !s.first || !/^\d{4}/.test(s.first)) { none++; continue; }
      for (const d of decadesOf(s).map(Number)) {
        decades.add(d);
        const k = `${s.genre}|${d}`;
        cell.set(k, (cell.get(k) || 0) + 1);
      }
    }
    const ds = [...decades].sort((a, b) => a - b);
    const genres = genreOrder.filter(g => ds.some(d => cell.has(`${g}|${d}`)));
    const max = Math.max(0, ...cell.values());
    return { decades: ds, genres, count: (g, d) => cell.get(`${g}|${d}`) || 0, max, none };
  }
  /** A cell's mark side: the square root of its share of the biggest cell (so area carries the
      count), 6 to 32 units, 0 for an empty cell. */
  const fieldSide = (n, max) => (n > 0 && max > 0 ? Math.max(6, Math.round(32 * Math.sqrt(n / max))) : 0);

  /** The grade a picture takes (uniform-imagery-design §2): monochrome, then `k * v + o`. The
      projection publishes art.grade as [k, o] for a picture whose range was measured; any other
      picture, and a catalog without the column, takes the identity. */
  const DEFAULT_GRADE = { k: 1, o: 0 };
  function gradeOf(art) {
    const g = art && Array.isArray(art.grade) && art.grade.length === 2 ? art.grade : null;
    return g ? { k: +g[0], o: +g[1] } : DEFAULT_GRADE;
  }

  /** The face-cropped square for the lock screen (Media Session), as an object URL, or null
      to keep the uncropped file. A canvas can only be read back from a CORS fetch; the final
      Commons host sends access-control-allow-origin: * but its Special:FilePath redirect hops
      may not, so a refused fetch (or no crop, no canvas) returns null and the caller keeps the
      plain URL. `env` is for tests. */
  async function cropBlobURL(art, size, env = {}) {
    const r = cropRect(art);
    const url = artURL(art, size / (r ? r.w : 1));
    if (!r || !url) return null;
    try {
      const doFetch = env.fetch || fetch;
      const resp = await doFetch(url, { mode: 'cors' });
      if (!resp.ok) return null;
      const bmp = await (env.createImageBitmap || createImageBitmap)(await resp.blob());
      const c = env.canvas ? env.canvas() : Object.assign(document.createElement('canvas'), { width: size, height: size });
      const g = c.getContext('2d');
      g.drawImage(bmp, r.x * bmp.width, r.y * bmp.height, r.w * bmp.width, r.h * bmp.height, 0, 0, size, size);
      const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
      return blob ? (env.createObjectURL || URL.createObjectURL)(blob) : null;
    } catch { return null; }
  }

  /* ---- The verbs (contract §5) ---- */

  const manifest = () => getJSON('manifest.json');

  let indexP = null;
  /** The gatekeeper: every served series. Loaded only when a view needs it. */
  function seriesIndex() {
    if (!indexP) {
      indexP = getJSON('index/series.json').then(d => {
        const rows = rowsOf(d.fields, d.rows).map(r => ({ ...r, art: artOf(r.art), picture: artOf(r.picture) }));
        return { rows, byKey: new Map(rows.map(r => [r.key, r])) };
      });
      indexP.catch(() => { indexP = null; });
    }
    return indexP;
  }

  /** The pre-listenShelves Listen index: genre shelves of series. Read only for an older catalog. */
  async function listen(get = getJSON) {
    // A missing index means the data plane is not there (not yet published, or
    // a packaged TV app before the site is live), never "not in the catalog":
    // reported as an error, so Listen offers Try again.
    const d = await get('index/listen.json').catch(e => {
      throw e.kind === 'missing' ? new DataError('error', e.message) : e;
    });
    return { shelves: d.shelves.map(s => ({ ...s, series: rowsOf(d.fields, s.series).map(r => ({ ...r, art: artOf(r.art), picture: artOf(r.picture) })) })) };
  }

  const SHELF_LIMIT = 20;
  const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/;
  const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  /** Contract §5.1 `onThisDay`: a full date on this month and day, any year, recommendAnd,
      oldest first, ties by id. Held to catalog/tests/golden/on_this_day.json. */
  function onThisDay(rows, month, day, limit = SHELF_LIMIT) {
    const md = `-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return rows.filter(e => !e.noRecommend && typeof e.date === 'string' && FULL_DATE.test(e.date) && e.date.endsWith(md))
      .sort((a, b) => byCodePoint(a.date, b.date) || byCodePoint(a.id, b.id))
      .slice(0, limit);
  }

  /** This Day in Radio: the day file for the person's own month and day, through the contract's query. */
  async function thisDay(date = new Date(), get = getJSON, limit = SHELF_LIMIT) {
    const month = date.getMonth() + 1, day = date.getDate();
    const md = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    try {
      const d = await get(`index/days/${md}.json`);
      return onThisDay(rowsOf(d.fields, d.rows), month, day, limit);
    } catch (e) {
      if (e.kind === 'missing') return [];
      throw e;
    }
  }

  /** Episode rows for published ids, in the given order; an id not served is dropped. */
  /**
   * The one episode a show's Play starts (WL-13): the show's most recently started one that is not finished (Resume),
   * else the one after the last played (Next), else the first dated one with a recording (First).
   * `history` is newest first; `resumeAt(id, length)` is the player's own resume rule.
   */
  function showPlayTarget(episodes, history, resumeAt) {
    const playable = episodes.filter(e => e.url).slice().sort((a, b) => (a.date ? 0 : 1) - (b.date ? 0 : 1) || String(a.date).localeCompare(String(b.date)));
    if (!playable.length) return null;
    const ids = new Set(playable.map(e => e.id));
    const mine = history.filter(h => ids.has(h.id));
    for (const h of mine) {
      const e = playable.find(x => x.id === h.id);
      if (resumeAt(e.id, e.length) > 0) return { ep: e, kind: 'resume' };
    }
    if (mine.length) {
      const at = playable.findIndex(x => x.id === mine[0].id);
      if (at + 1 < playable.length) return { ep: playable[at + 1], kind: 'next' };
    }
    return { ep: playable[0], kind: 'first' };
  }

  async function episodesByIds(ids, get = getJSON) {
    const [m, index] = await Promise.all([get('manifest.json'), get('index/series.json')]);
    const names = new Map(rowsOf(index.fields, index.rows).map(r => [r.key, r.name]));
    const recs = await Promise.all(ids.map(async id => {
      const shard = await get(`episodes/${shardOf(id, m.shard.mask)}.json`).catch(e => {
        if (e.kind === 'missing') return {};
        throw e;
      });
      const rec = shard[id];
      if (!rec) return null;
      const d = rowsOf(m.fields.detail, [rec])[0];
      const first = rowsOf(m.fields.recording, d.recordings || [])[0];
      return { id, date: d.date, title: d.title, series: d.series, seriesName: names.get(d.series) || null,
        network: d.network || null, length: d.length, url: first ? first.url : null, li: d.li, ltp: d.ltp };
    }));
    return recs.filter(Boolean);
  }

  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  /** A missing value goes last. */
  const lastIfNone = (a, b) => (a === b ? 0 : !a ? 1 : !b ? -1 : byText(a, b));

  /**
   * "That night on the radio" (contract §3.3b): every surviving broadcast of an air date, this episode
   * among them, by hour, then network, then show name; a broadcast with no hour follows. Read from the
   * year's `search/dates` rows. Only a full YYYY-MM-DD has a day, and a night of one is no schedule.
   */
  async function sameDay(date, id, get = getJSON) {
    if (typeof date !== 'string' || date.length !== 10) return [];
    let file;
    try {
      file = await get(`search/dates/${date.slice(0, 4)}.json`);
    } catch (e) {
      if (e.kind === 'missing') return [];
      throw e;
    }
    const index = await get('index/series.json');
    const names = new Map(rowsOf(index.fields, index.rows).map(r => [r.key, r.name]));
    const rows = rowsOf(file.fields, file.rows).filter(r => r.date === date)
      .map(r => ({ id: r.id, series: r.series, seriesName: names.get(r.series) || r.series, title: r.title,
        date: r.date, network: r.network || null, airTime: r.airTime || null }))
      .sort((a, b) => lastIfNone(a.airTime, b.airTime) || lastIfNone(a.network, b.network)
        || byText(a.seriesName, b.seriesName) || byText(a.id, b.id));
    return rows.length > 1 && rows.some(r => r.id === id) ? rows : [];
  }
  const NIGHT_CAP = 12;
  /** The first view of a long night: 12 rows in order, moved down only as far as this episode needs. */
  function nightWindow(rows, id, cap = NIGHT_CAP) {
    const at = rows.findIndex(r => r.id === id);
    const from = at < cap ? 0 : at - cap + 1;
    return { from, shown: rows.slice(from, from + cap), more: rows.length > cap };
  }

  /**
   * Listen's shelves (contract §5.1): the manifest's `listenShelves`, in order. onThisDay runs
   * on the person's own date; genreFirsts draws its published ids. An unknown rule is ignored and
   * an empty shelf dropped. A catalog without the key falls back to index/listen.json's genre
   * shelves of series (`rule: 'genre'`).
   */
  /** Decision 075's length bands (contract §5.1 `byLength`), in their published order. */
  const LENGTH_BANDS = ['under15', 'about30', 'hour'];
  /**
   * Home's rows (WEB-DESIGN §4.2): the manifest's episode shelves as rules with ids, not yet
   * read, so each row fetches only the chip on screen. Unknown rules and empty lists are dropped.
   */
  async function homeShelves(get = getJSON) {
    const m = await get('manifest.json');
    const list = Array.isArray(m.listenShelves) ? m.listenShelves : [];
    const ids = (s) => Array.isArray(s.episodes) && s.episodes.length > 0;
    return {
      start: list.filter(s => s && ((s.rule === 'mostDownloaded' && ids(s)) || (s.rule === 'genreFirsts' && ids(s) && s.genre)))
        .map(s => ({ key: s.rule === 'mostDownloaded' ? 'popular' : s.genre, rule: s.rule, genre: s.genre || null, episodes: s.episodes })),
      length: LENGTH_BANDS.map(b => list.find(s => s && s.rule === 'byLength' && s.band === b && ids(s)))
        .filter(Boolean).map(s => ({ key: s.band, rule: s.rule, episodes: s.episodes })),
    };
  }

  /**
   * A show at most once per Home (WEB-DESIGN §4.2r rule 5, contract §5.1): Home draws its rows in order,
   * and a row keeps an episode only when neither of its show keys is in `seen` (the shows drawn higher up
   * or already kept in this row). A show has two keys: its series, and the show part of its id, which
   * the hero adds and which the catalog does not always keep equal (lightsout|1945-09-01 is series
   * lightsout1945). Returns the kept episodes, in the shelf's own order, and adds both keys to `seen`.
   */
  function homeShows(episodes, seen) {
    const out = [];
    for (const ep of episodes || []) {
      const k = ep && ep.series;
      if (!k) continue;
      const keys = [k, String(ep.id || '').split('|')[0]].filter(Boolean);
      if (keys.some(x => seen.has(x))) continue;
      keys.forEach(x => seen.add(x));
      out.push(ep);
    }
    return out;
  }
  /**
   * Home's Resume card (December 2026 audit WK-10; the rule is Apple's `ResumeCard`): the first of the listening
   * history (most recent first) that is half heard: started (30 s in), not finished, and more than 45 s from the
   * end. `left` is the seconds remaining, null when no length is known. A place saved past the end is finished.
   */
  const RESUME_STARTED = 30, RESUME_SLACK = 45;
  function resumeCard(history, positions) {
    for (const ep of history || []) {
      const p = ep && positions && positions[ep.id];
      if (!p || p.f || !(p.t >= RESUME_STARTED)) continue;
      const length = p.d > 0 ? p.d : ep.length > 0 ? ep.length : 0;
      if (length && p.t >= length - RESUME_SLACK) continue;
      return { episode: ep, left: length ? length - p.t : null };
    }
    return null;
  }
  /**
   * What Home's Resume row holds (WEB-DESIGN §4.2 item 3; catalog/tests/golden/home_started.json): the most recently
   * heard episodes still half heard, from different shows, at most `count`. `count` is 1 under 700 wide, else 2.
   */
  function homeStarted(history, positions, count) {
    const out = [], shows = new Set();
    for (const ep of history || []) {
      if (out.length >= count) break;
      const card = resumeCard([ep], positions);
      const show = ep && (ep.series || String(ep.id || '').split('|')[0]);
      if (!card || shows.has(show)) continue;
      shows.add(show);
      out.push(card);
    }
    return out;
  }
  /** Where a box `box` (width over height) sits down a picture taller than it, 0 (top) to 1, to keep its face. */
  function faceFocus(art, box) {
    const f = art && art.face;
    if (!f || !(art.width > 0 && art.height > 0)) return 0.5;
    const seen = art.width / art.height / box;
    if (seen >= 1) return 0.5;
    return Math.min(1, Math.max(0, (f.y + f.h / 2 - seen / 2) / (1 - seen)));
  }
  /** "42 min left", "1 hr 5 min left", "Under a minute left". */
  function resumeLeft(seconds) {
    if (seconds < 60) return 'Under a minute left';
    const minutes = Math.ceil(seconds / 60);
    if (minutes < 60) return `${minutes} min left`;
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return m === 0 ? `${h} hr left` : `${h} hr ${m} min left`;
  }
  /** A log's or an uploader's stand-in for a title it did not have ("?? Title Unknown ??", "Ceiling Unlimited Title
      Unknown", "No Title Given", "Untitled"): never a title (owner 2026-11-27). The same rule as display_text.py. */
  const PLACEHOLDER_TITLE = /^(?:.*\s)?[?*\s.\-–]*(?:title\s+(?:unknown|not\s+known)|unknown\s+title|no\s+title(?:\s+given)?)[?*\s.\-–]*$|^[?*\s.\-–]*(?:untitled(?:\s+episode)?|unknown|n\/a|tba|tbd)[?*\s.\-–]*$/i;
  function placeholderTitle(title) {
    return PLACEHOLDER_TITLE.test(String(title || '').trim());
  }
  /** A title that still carries an upload's catalog number ("AbyM #026 ...") or an identifier, or is a placeholder:
      raw upload text, which never shows (AGENTS.md; owner 2026-10-31). The caller composes from the record's data instead. */
  function uploadTagged(title) {
    const t = String(title || '');
    return /(^|\s)#\s?\d+\b/.test(t) || looksLikeIdentifier(t) || placeholderTitle(t);
  }

  async function listenShelves(date = new Date(), get = getJSON) {
    const m = await get('manifest.json');
    if (!Array.isArray(m.listenShelves)) {
      const [day, legacy] = await Promise.all([thisDay(date, get), listen(get)]);
      return [{ rule: 'onThisDay', rows: day }, ...legacy.shelves.map(s => ({ rule: 'genre', genre: s.genre, series: s.series }))]
        .filter(s => (s.rows || s.series).length);
    }
    const out = await Promise.all(m.listenShelves.map(async s => {
      if (s && s.rule === 'onThisDay') return { rule: 'onThisDay', rows: await thisDay(date, get) };
      if (s && s.rule === 'mostDownloaded' && Array.isArray(s.episodes)) {
        return { rule: 'mostDownloaded', rows: await episodesByIds(s.episodes, get) };
      }
      if (s && s.rule === 'genreFirsts' && Array.isArray(s.episodes)) {
        return { rule: 'genreFirsts', genre: s.genre, rows: await episodesByIds(s.episodes, get) };
      }
      if (s && s.rule === 'byLength' && LENGTH_BANDS.includes(s.band) && Array.isArray(s.episodes)) {
        return { rule: 'byLength', band: s.band, rows: await episodesByIds(s.episodes, get) };
      }
      return null;
    }));
    return out.filter(s => s && s.rows.length);
  }

  /** One series page; a key the catalog moved opens the series it now is, under its new key (§3.5). */
  async function seriesPage(key) {
    const page = (k) => getJSON(`series/${encodeURIComponent(k)}.json`);
    let d;
    try {
      d = await page(key);
    } catch (e) {
      const to = e && e.kind === 'missing' ? (await forwarding().catch(() => forwardingOf())).resolveSeries(key) : key;
      if (to === key) throw e;
      d = await page(to);
    }
    const episodes = rowsOf(d.fields, d.episodes).map(e => ({ ...e, series: d.key, seriesName: d.name }));
    return { ...d, art: artOf(d.art), picture: artOf(d.picture), hero: artRow(d.hero), gallery: Array.isArray(d.gallery) ? d.gallery.map(artRow).filter(Boolean) : [], episodes };
  }

  /**
   * Forwarding ids (contract §3.5), the one place the web resolves an episode id or a series key:
   * `resolve(id)` / `resolveSeries(key)` is what it now is (itself when it never moved), and
   * `gone(id)` / `seriesGone(key)` is true when it left with no successor. Any other id or key this
   * catalog does not serve may come from a newer one, and is kept.
   */
  function forwardingOf(aliases, tombstones, seriesAliases, seriesTombstones) {
    const mapOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const via = (map) => (k) => (Object.prototype.hasOwnProperty.call(map, k) && typeof map[k] === 'string' ? map[k] : k);
    const dead = new Set(Array.isArray(tombstones) ? tombstones : []);
    const deadSeries = new Set(Array.isArray(seriesTombstones) ? seriesTombstones : []);
    return {
      resolve: via(mapOf(aliases)),
      gone: (id) => dead.has(id),
      resolveSeries: via(mapOf(seriesAliases)),
      seriesGone: (key) => deadSeries.has(key),
    };
  }
  let forwardingP = null;
  /** Read once a page; a catalog older than tombstones or series forwarding has none of them, and a failed read is tried again next time. */
  function forwarding(get = getJSON) {
    if (!forwardingP) {
      const missingOk = (fallback) => (e) => { if (e && e.kind === 'missing') return fallback; throw e; };
      forwardingP = Promise.all([get('index/aliases.json').catch(missingOk({})),
                                 get('index/tombstones.json').catch(missingOk([])),
                                 get('index/series-aliases.json').catch(missingOk({})),
                                 get('index/series-tombstones.json').catch(missingOk([]))])
        .then(([a, t, sa, st]) => forwardingOf(a, t, sa, st))
        .catch((e) => { forwardingP = null; throw e; });
    }
    return forwardingP;
  }

  /** Detail for one episode, its id forwarded (§3.5). Null when the catalog does not serve it. */
  async function episodeDetail(id) {
    const m = await manifest();
    // A shard with no served id is not published; the id may still forward to one that is.
    const look = async (eid) => (await getJSON(`episodes/${shardOf(eid, m.shard.mask)}.json`).catch(e => {
      if (e && e.kind === 'missing') return {};
      throw e;
    }))[eid];
    let rec = await look(id);
    let resolved = id;
    if (!rec) {
      const fwd = (await forwarding().catch(() => forwardingOf())).resolve(id);
      if (fwd !== id) { rec = await look(fwd); resolved = fwd; }
    }
    if (!rec) return null;
    const f = m.fields;
    const o = rowsOf(f.detail, [rec])[0];
    o.id = resolved;
    o.recordings = rowsOf(f.recording, o.recordings || []);
    o.credits = rowsOf(f.credit, o.credits || []).map(c => ({ ...c, art: artOf(c.art) }));
    return o;
  }

  /**
   * The story arc an episode is a part of (contract §3.3, Decision 067): { id, part, parts, next, nextStory },
   * the next part's card (null on the last part) and, on the last part only, the series' next story's
   * first part, offered and never started. Null outside an arc, or for a catalog that predates arcs.
   */
  async function arcOf(id, get = getJSON) {
    const m = await get('manifest.json');
    if (!m.fields || !m.fields.arc || !m.fields.detail.includes('arc')) return null;
    const shard = await get(`episodes/${shardOf(id, m.shard.mask)}.json`).catch(e => {
      if (e.kind === 'missing') return {};
      throw e;
    });
    const rec = shard[id];
    const raw = rec && rowsOf(m.fields.detail, [rec])[0].arc;
    if (!raw) return null;
    const a = rowsOf(m.fields.arc, [raw])[0];
    const want = [a.next, a.nextStory].filter(Boolean);
    const cards = new Map((want.length ? await episodesByIds(want, get) : []).map(c => [c.id, c]));
    return { id: a.id, part: a.part, parts: a.parts, next: cards.get(a.next) || null,
             nextStory: cards.get(a.nextStory) || null };
  }

  /** Phase 1 of search: series names from the index. */
  async function searchSeries(q, limit = 8) {
    const words = tokens(q).filter(w => w.length >= 2);
    if (!words.length) return { total: 0, rows: [] };
    const { rows } = await seriesIndex();
    const hits = rows.filter(r => {
      const t = tokens(r.name);
      return words.every(w => t.some(x => x.startsWith(w)));
    }).sort((a, b) => b.episodes - a.episodes);
    return { total: hits.length, rows: hits.slice(0, limit) };
  }

  /** Phase 2: episodes, word-prefix on every word, never substring. Doc numbers come back ranked. */
  async function searchEpisodeNumbers(q, get = getJSON) {
    const words = [...new Set(tokens(q).filter(w => w.length >= 2))];
    if (!words.length) return [];
    let hits = null;
    for (const w of words) {
      let terms;
      try {
        terms = await get(`search/terms/${termFile(w)}.json`);
      } catch (e) {
        if (e.kind === 'missing') return [];
        throw e;
      }
      const ns = new Set();
      for (const t in terms) {
        if (!t.startsWith(w)) continue;
        let n = 0;
        for (const d of terms[t]) { n += d; ns.add(n); }
      }
      hits = hits === null ? ns : new Set([...hits].filter(n => ns.has(n)));
      if (!hits.size) return [];
    }
    return [...hits].sort((a, b) => a - b);
  }

  async function searchDocs(numbers) {
    const m = await manifest();
    const chunk = m.search.docChunk;
    const files = await Promise.all([...new Set(numbers.map(n => Math.floor(n / chunk)))]
      .map(async k => [k, await getJSON(`search/docs/${k}.json`)]));
    const byChunk = new Map(files);
    return numbers.map(n => rowsOf(m.fields.doc, [byChunk.get(Math.floor(n / chunk))[n % chunk]])[0]);
  }

  /* ---- People (contract §4, §5 withPerson and searchPeople) ---- */

  /** A person's page: facts from the people row and every served credit, oldest first. Null when
      the catalog serves no credit of theirs, or predates people pages. */
  async function personPage(id) {
    const m = await manifest();
    if (!m.fields.person) return null;
    let rec;
    try {
      rec = (await getJSON(`people/${shardOf(id, m.shard.mask)}.json`))[id];
    } catch (e) {
      if (e.kind === 'missing') return null;
      throw e;
    }
    if (!rec) return null;
    const o = rowsOf(m.fields.person, [rec])[0];
    return { ...o, id, art: artOf(o.art), credits: rowsOf(m.fields.personCredit, o.credits) };
  }

  /** The years from the people row, as every platform writes them; null when neither is known. */
  function lifeYears(birth, death) {
    const b = birth && String(birth).slice(0, 4);
    const d = death && String(death).slice(0, 4);
    if (b && d) return `${b}–${d}`;
    if (b) return `Born ${b}`;
    return d ? `Died ${d}` : null;
  }

  /**
   * A person's credits as the page draws them: one row per episode with every role it credits them
   * in, grouped by series. Oldest first (R1) or newest first, undated last either way; a series sits
   * where its first episode in that order does.
   */
  function personGroups(credits, newestFirst = false) {
    const byId = new Map();
    for (const c of credits) {
      let ep = byId.get(c.id);
      if (!ep) byId.set(c.id, ep = { id: c.id, date: c.date, title: c.title, num: c.num, series: c.series, roles: [] });
      ep.roles.push({ role: c.role, character: c.character });
    }
    const eps = [...byId.values()];
    if (newestFirst) {
      const dated = eps.filter(e => e.date).reverse();
      eps.splice(0, eps.length, ...dated, ...eps.filter(e => !e.date));
    }
    const groups = new Map();
    for (const e of eps) {
      if (!groups.has(e.series)) groups.set(e.series, []);
      groups.get(e.series).push(e);
    }
    return [...groups].map(([series, episodes]) => ({ series, episodes }));
  }

  /** People whose name has every query word as a word prefix, most served episodes first. */
  async function searchPeople(q, limit = 8) {
    const words = [...new Set(tokens(q).filter(w => w.length >= 2))];
    if (!words.length) return { total: 0, rows: [] };
    const m = await manifest();
    if (!m.fields.people) return { total: 0, rows: [] };
    let d;
    try {
      d = await getJSON(`search/people/${termFile(words[0])}.json`);
    } catch (e) {
      if (e.kind === 'missing') return { total: 0, rows: [] };
      throw e;
    }
    const hits = rowsOf(d.fields, d.rows).filter(r => {
      const t = tokens(r.name);
      return words.every(w => t.some(x => x.startsWith(w)));
    }).map(r => ({ ...r, art: artOf(r.art) }));
    return { total: hits.length, rows: hits.slice(0, limit) };
  }

  /** The most heard voices (contract §3.3 `voices`), most served episodes first; none for a catalog
      published before them. */
  async function voices(limit = 300) {
    let d;
    try {
      d = await getJSON('index/voices.json');
    } catch (e) {
      if (e.kind === 'missing') return [];
      throw e;
    }
    return rowsOf(d.fields, d.rows).slice(0, limit).map(r => ({ ...r, art: artOf(r.art) }));
  }

  /* ---- Transcripts (DECISIONS 058, contract §3.1) ---- */

  /** The one label on every platform: what it is, and that no person wrote it. */
  const transcriptLabel = 'Automatic transcript';
  const transcripts = new Map();

  /**
   * archive.org's automatic transcript, fetched from its own URL (the Detail
   * row's `transcript`) when opened, never bundled. archive.org answers it with
   * `access-control-allow-origin: *`, so the browser reads it directly.
   */
  function transcript(url, timeout = 20000) {
    if (transcripts.has(url)) return transcripts.get(url);
    const p = (async () => {
      let resp;
      try {
        resp = await fetch(url, { signal: AbortSignal.timeout(timeout) });
      } catch (e) {
        const off = isOffline();
        throw new DataError(off ? 'offline' : 'error', `${e.message} ${url}`);
      }
      if (resp.status === 404) throw new DataError('missing', url);
      if (!resp.ok) throw new DataError('error', `${resp.status} ${url}`);
      return resp.text();
    })();
    transcripts.set(url, p);
    p.catch(() => transcripts.delete(url));   // a failure is never cached; Try again refetches
    return p;
  }

  /**
   * The sound pack (B32 §5.2; WEB-DESIGN §4.16 item 14a): its manifest and its files, read from where the pack is
   * served, never bundled. `sounds.manifestURL()` is null while no pack is configured (its hosting waits on the
   * owner), and then the board's library shows nothing. A page served from this machine may name a manifest on
   * the same server with `?sounds=PATH` (the fit tool's fixture); a deployed page never can.
   */
  const sounds = {
    manifestURL() {
      const conf = typeof CONFIG !== 'undefined' && CONFIG.sounds ? CONFIG.sounds.manifest : null;
      if (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
        // The page's own links drop the parameter, so this tab keeps it (sessionStorage) once it is seen.
        let local = new URLSearchParams(location.search).get('sounds') || '';
        try { if (local) sessionStorage.setItem('ed.sounds.local', local); else local = sessionStorage.getItem('ed.sounds.local') || ''; } catch { /* a blocked store */ }
        if (local === 'none') return null;
        if (/^[\w./-]+\.json$/.test(local) && !local.includes('..')) return new URL(local, location.href).href;
      }
      return conf || null;
    },
    async manifest(url, timeout = 15000) {
      let resp;
      try { resp = await fetch(url, { signal: AbortSignal.timeout(timeout), cache: 'no-cache' }); } catch (e) {
        throw new DataError(isOffline() ? 'offline' : 'error', `${e.message} ${url}`);
      }
      if (resp.status === 404) throw new DataError('missing', url);
      if (!resp.ok) throw new DataError('error', `${resp.status} ${url}`);
      return resp.json();
    },
    /** One pack file's bytes, from its path beside the manifest. */
    async file(manifestURL, path, timeout = 60000) {
      const url = new URL(path, manifestURL).href;
      let resp;
      try { resp = await fetch(url, { signal: AbortSignal.timeout(timeout) }); } catch (e) {
        throw new DataError(isOffline() ? 'offline' : 'error', `${e.message} ${url}`);
      }
      if (!resp.ok) throw new DataError(resp.status === 404 ? 'missing' : 'error', `${resp.status} ${url}`);
      return { url, bytes: await resp.arrayBuffer(), type: resp.headers.get('content-type') || '' };
    },
  };
  // A local ?sounds= is read at load, so the tab keeps it after the page's own links drop it.
  if (typeof location !== 'undefined') { try { sounds.manifestURL(); } catch { /* no page */ } }

  /**
   * Where the same transcript's times are read (R4 §1.3): the `.vtt` beside the `.txt`, at `/cors/`,
   * the only path archive.org lets a browser read it by. Null for any other address.
   */
  function cuesURL(url) {
    const m = /^https:\/\/archive\.org\/download\/([^/]+\/.+)\.autogenerated\.txt$/.exec(url || '');
    return m ? `https://archive.org/cors/${m[1]}.autogenerated.vtt` : null;
  }
  const cueReads = new Map();
  /** A shown transcript's cues with their times (`url` is the Detail row's `transcript`), or a `missing` DataError: no times, nothing to cast by ear. */
  function transcriptCues(url, timeout = 20000) {
    const at = cuesURL(url);
    if (!at || typeof OwnCore === 'undefined') return Promise.reject(new DataError('missing', url));
    if (cueReads.has(at)) return cueReads.get(at);
    const p = (async () => {
      let resp;
      try {
        resp = await fetch(at, { signal: AbortSignal.timeout(timeout) });
      } catch (e) {
        throw new DataError(isOffline() ? 'offline' : 'error', `${e.message} ${at}`);
      }
      if (resp.status === 404 || resp.status === 403) throw new DataError('missing', at);
      if (!resp.ok) throw new DataError('error', `${resp.status} ${at}`);
      const cues = OwnCore.parseCues(await resp.text()).filter(c => c.at);
      if (!cues.length) throw new DataError('missing', at);
      return cues;
    })();
    cueReads.set(at, p);
    p.catch(() => cueReads.delete(at));
    return p;
  }

  /** The text as archive.org serves it (a sentence a line), blank lines and stray spaces dropped. */
  function transcriptLines(text) {
    return (text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  }

  /* ---- What is said, and when it aired (contract §4: search/said, search/dates) ---- */

  /** The transcript words a query searches: its words of saidMinWord letters or more. */
  function saidWords(q, minWord = 3) {
    return [...new Set(tokens(q).filter(w => w.length >= minWord))];
  }

  /** Doc numbers whose shown transcript has every query word as a word prefix, ascending. */
  async function searchSaidNumbers(q, get = getJSON) {
    const m = await get('manifest.json');
    const words = saidWords(q, (m.search && m.search.saidMinWord) || 3);
    if (!words.length) return [];
    let hits = null;
    for (const w of words) {
      let terms;
      try {
        terms = await get(`search/said/${termFile(w)}.json`);
      } catch (e) {
        if (e.kind === 'missing') return [];
        throw e;
      }
      const ns = new Set();
      for (const t in terms) {
        if (!t.startsWith(w)) continue;
        let n = 0;
        for (const d of terms[t]) { n += d; ns.add(n); }
      }
      hits = hits === null ? ns : new Set([...hits].filter(n => ns.has(n)));
      if (!hits.size) return [];
    }
    return [...hits].sort((a, b) => a - b);
  }

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
                  'October', 'November', 'December'];

  function monthOf(t) {
    const s = t.replace(/\.$/, '');
    if (s === 'sept') return 9;
    const i = MONTHS.findIndex(m => m.toLowerCase() === s || (s.length === 3 && m.toLowerCase().startsWith(s)));
    return i < 0 ? 0 : i + 1;
  }

  /**
   * The air date a query names, the same rule on every platform: "1954", "August 1954", "Aug 2, 1954",
   * "2 August 1954", "1954-08", "1954-08-02", or "8/2/1954". { prefix, rest } where prefix is YYYY,
   * YYYY-MM, or YYYY-MM-DD and rest is the query's other words; null when no date is named.
   */
  function dateQuery(q) {
    const t = String(q || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
    const isYear = (s) => /^\d{4}$/.test(s || '') && +s >= 1900 && +s <= 2099;
    const isDay = (s) => /^\d{1,2}$/.test(s || '') && +s >= 1 && +s <= 31;
    const pad = (n) => String(n).padStart(2, '0');
    for (let i = 0; i < t.length; i++) {
      let y = null, m = 0, d = 0, used = 1;
      let x;
      if ((x = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(t[i]))) {
        y = x[1]; m = +x[2]; d = x[3] ? +x[3] : 0;
        if (x[3] && !isDay(x[3])) continue;
      } else if ((x = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t[i])) && isDay(x[2])) {
        y = x[3]; m = +x[1]; d = +x[2];
      } else if (monthOf(t[i]) && isDay(t[i + 1]) && isYear(t[i + 2])) {
        m = monthOf(t[i]); d = +t[i + 1]; y = t[i + 2]; used = 3;
      } else if (monthOf(t[i]) && isYear(t[i + 1])) {
        m = monthOf(t[i]); y = t[i + 1]; used = 2;
      } else if (isDay(t[i]) && monthOf(t[i + 1] || '') && isYear(t[i + 2])) {
        d = +t[i]; m = monthOf(t[i + 1]); y = t[i + 2]; used = 3;
      } else if (isYear(t[i])) {
        y = t[i];
      }
      if (!isYear(y) || m < 0 || m > 12 || (d && !m)) continue;
      const prefix = [y, m ? pad(m) : null, d ? pad(d) : null].filter(Boolean).join('-');
      return { prefix, rest: [...t.slice(0, i), ...t.slice(i + used)].join(' ') };
    }
    return null;
  }

  /** A date prefix as a person reads it: "1954", "August 1954", "August 2, 1954". */
  function dateLabel(prefix) {
    const [y, m, d] = prefix.split('-');
    if (!m) return y;
    return d ? `${MONTHS[+m - 1]} ${+d}, ${y}` : `${MONTHS[+m - 1]} ${y}`;
  }

  /**
   * The episodes that aired on the date the query names, oldest first, narrowed by its other words
   * (titles, series, people, as Episodes). { prefix, rows } or null when the query names no date.
   */
  async function searchAired(q, get = getJSON) {
    const dq = dateQuery(q);
    if (!dq) return null;
    let file;
    try {
      file = await get(`search/dates/${dq.prefix.slice(0, 4)}.json`);
    } catch (e) {
      if (e.kind === 'missing') return { prefix: dq.prefix, rows: [] };
      throw e;
    }
    let rows = rowsOf(file.fields, file.rows).filter(r => r.date.startsWith(dq.prefix));
    if (tokens(dq.rest).some(w => w.length >= 2)) {
      const ns = new Set(await searchEpisodeNumbers(dq.rest, get));
      rows = rows.filter(r => ns.has(r.doc));
    }
    return { prefix: dq.prefix, rows };
  }

  /**
   * The line of an automatic transcript where a query word is first said, verbatim, cut to about
   * `max` characters around it with an ellipsis at a cut; null when no line says one. The same rule
   * on every platform (Transcript.snippet).
   */
  function transcriptSnippet(text, words, max = 120) {
    if (!words.length) return null;
    const line = transcriptLines(text).find(l => tokens(l).some(t => words.some(w => t.startsWith(w))));
    if (!line) return null;
    if (line.length <= max) return line;
    const lower = line.toLowerCase();
    let at = line.length;
    for (const w of words) {
      for (let i = lower.indexOf(w); i >= 0; i = lower.indexOf(w, i + 1)) {
        if (i === 0 || !/[\p{L}\p{N}]/u.test(lower[i - 1])) { at = Math.min(at, i); break; }
      }
    }
    if (at === line.length) at = 0;
    let start = Math.max(0, at - 40);
    if (start > 0) {
      const sp = line.indexOf(' ', start);
      start = sp >= 0 && sp < at ? sp + 1 : at;
    }
    let end = Math.min(line.length, start + max);
    if (end < line.length) {
      const sp = line.lastIndexOf(' ', end);
      if (sp > at) end = sp;
    }
    return `${start > 0 ? '…' : ''}${line.slice(start, end).trim()}${end < line.length ? '…' : ''}`;
  }

  /* ---- Tonight in 19xx (contract §8): the evenings are published; the client only reads the clock ---- */

  /** The person's own calendar date, YYYY-MM-DD, in this device's time zone. */
  function localDate(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /** The evening published for `date` (the person's own), or null when none is. */
  async function tonight(date = localDate()) {
    let d;
    try {
      d = await getJSON('tonight.json');
    } catch (e) {
      if (e.kind === 'missing') return null;
      throw e;
    }
    const day = d.days && d.days[date];
    return day ? { ...day, zone: d.zone } : null;
  }

  /** The whole published file, for Surprise's random evening (WEB-DESIGN §4.13); null when none is. */
  async function tonightFile() {
    try {
      return await getJSON('tonight.json');
    } catch (e) {
      if (e.kind === 'missing') return null;
      throw e;
    }
  }

  /**
   * Where the one clock stands in an evening at `now` (ms): the index of the slot on the air,
   * and whether the evening is before, during, or after. Every instant is the file's own
   * (utc_start, utc_end); nothing is computed from a time zone here.
   */
  function onAir(slots, now) {
    if (!slots || !slots.length) return { phase: 'after', index: -1 };
    if (now < Date.parse(slots[0].utc_start)) return { phase: 'before', index: -1 };
    const end = Math.max(...slots.map(s => Date.parse(s.utc_end)));
    if (now >= end) return { phase: 'after', index: -1 };
    const index = slots.findIndex(s => Date.parse(s.utc_start) <= now && now < Date.parse(s.utc_end));
    return { phase: 'during', index };
  }

  /* ---- Genre stations (contract §8, R10): published back to back on the one clock ---- */

  /** The published stations, [{ genre, name, slots }], or [] when none is published. */
  async function stations(now = Date.now()) {
    try {
      let d = await getJSON('stations.json');
      let list = Array.isArray(d.stations) ? d.stations : [];
      if (list.length && !list.some(s => (s.slots || []).some(x => Date.parse(x.utc_end) > now))) {
        cache.delete('stations.json'); cache.delete('tonight.json');
        d = await getJSON('stations.json');
        list = Array.isArray(d.stations) ? d.stations : [];
      }
      return list;
    } catch (e) {
      if (e.kind === 'missing') return [];
      throw e;
    }
  }

  /**
   * What a station has on at `now` (ms): { index, slot, offset } with `offset` in seconds since the
   * slot started, or null before its first slot or after its last. The slots are back to back and in
   * order, so the search halves; a boundary belongs to the slot that starts.
   */
  function onNow(slots, now) {
    let lo = 0;
    let hi = (slots || []).length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const s = slots[mid];
      if (now < Date.parse(s.utc_start)) hi = mid - 1;
      else if (now >= Date.parse(s.utc_end)) lo = mid + 1;
      else return { index: mid, slot: s, offset: (now - Date.parse(s.utc_start)) / 1000 };
    }
    return null;
  }

  /** The slot on now and every slot starting within `spanMs` of now: what one tune-in may play. */
  function ahead(slots, now, spanMs = 12 * 3600 * 1000) {
    const on = onNow(slots, now);
    if (!on) return [];
    const out = [];
    for (let i = on.index; i < slots.length && Date.parse(slots[i].utc_start) < now + spanMs; i++) out.push(slots[i]);
    return out;
  }

  /**
   * The period radios' art (Decision 093, RADIOS-DESIGN §2): design-radios.json at the site's root, beside the
   * shell, fetched only once Radio is first turned on and kept by the service worker after that.
   */
  let radiosOnce = null;
  function radios() {
    if (!radiosOnce) {
      radiosOnce = fetch(new URL('design-radios.json', document.baseURI), { signal: AbortSignal.timeout(15000) })
        .then(r => { if (!r.ok) throw new DataError('error', `${r.status} design-radios.json`); return r.json(); })
        .catch(e => { radiosOnce = null; throw e; });
    }
    return radiosOnce;
  }

  /**
   * The rendered radios (Decision 094, RADIOS-DESIGN §2.9): art/radios/render/index.json names each radio whose
   * layered sprites are published, with its layout inline. A radio it does not name stays on the drawn path.
   * Fetched with design-radios.json, only once Radio is on; a missing index is no rendered radios, never an error.
   */
  let radioArtOnce = null;
  function radioArt() {
    if (!radioArtOnce) {
      radioArtOnce = fetch(new URL('art/radios/render/index.json', document.baseURI), { signal: AbortSignal.timeout(15000) })
        .then(r => (r.ok ? r.json() : { v: 1, radios: {} }))
        .catch(() => { radioArtOnce = null; return { v: 1, radios: {} }; });
    }
    return radioArtOnce;
  }

  /**
   * The castable plays (PLAYS-DESIGN §3): catalog/plays/castable-scripts.json,
   * served at data/plays/. Only scripts the rights test calls castable and
   * whose parse is clean are in it; the client adds no filter of its own.
   */
  async function castableScripts() {
    const d = await getJSON('plays/castable-scripts.json', 30000);
    return Array.isArray(d.scripts) ? d.scripts : [];
  }

  /** The quoted craft passages and words (bible B7, B8), shipped beside the castable plays; none when the file is not there. */
  async function craftWords(get = getJSON) {
    try { return await get('plays/craft-words.json', 30000); } catch (e) {
      if (e.kind !== 'missing') console.warn('craft words:', e.message);
      return null;
    }
  }

  /**
   * The play library (contract §4.1, Decision 075): the published index's rows, every
   * rights-cleared play that parses clean, read without fetching a script. When the library is not
   * there (not yet published, or it fails), the bundled castable scripts stand in: whole scripts,
   * which every browse helper in PlaysCore reads the same way (WEB-DESIGN §4.15).
   */
  async function playLibrary(get = getJSON) {
    try {
      const d = await get('plays/library/index.json', 30000);
      if (Array.isArray(d.plays) && d.plays.length) return d.plays;
    } catch (e) {
      if (e.kind !== 'missing') console.warn('play library:', e.message);
    }
    const d = await get('plays/castable-scripts.json', 30000);
    return Array.isArray(d.scripts) ? d.scripts : [];
  }

  /** The library's index itself (its `facets` and `pictures` beside the rows), or null when only the bundle answers. */
  async function playIndex(get = getJSON) {
    try {
      const d = await get('plays/library/index.json', 30000);
      return Array.isArray(d.plays) && d.plays.length ? d : null;
    } catch (e) {
      if (e.kind === 'missing') return null;
      throw e;
    }
  }
  /** The library's files beside the index (contract §4.1 "Finding a play"): `collections.json`, `characters.json`
      and the spoken-word shards, each absent (null) in a library built before them. */
  async function playSide(file, get = getJSON) {
    try { return await get(`plays/library/${file}`, 30000); } catch (e) { if (e.kind === 'missing') return null; throw e; }
  }
  const playCollections = (get = getJSON) => playSide('collections.json', get);
  const playCharacters = (get = getJSON) => playSide('characters.json', get);
  const playSaid = (shard, get = getJSON) => playSide(`search/said/${shard}.json`, get);
  const playLines = (shard, get = getJSON) => playSide(`search/lines/${shard}.json`, get);
  /** A library script read once and not kept (a line search reads many and opens few): the entry, or null. */
  async function playScriptOnce(row, timeout = 30000) {
    if (!row || !row.path) return null;
    let resp;
    try { resp = await fetch(new URL(`plays/library/${row.path}`, dataBase()), { signal: AbortSignal.timeout(timeout) }); } catch (e) {
      throw new DataError(isOffline() ? 'offline' : 'error', `${e.message} ${row.path}`);
    }
    if (resp.status === 404) return null;
    if (!resp.ok) throw new DataError('error', `${resp.status} ${row.path}`);
    const d = await resp.json();
    return (Array.isArray(d.scripts) ? d.scripts : []).find(x => x.id === row.id) || null;
  }
  // What a play's page reads from its index row beside the script (B31 §3.5).
  const ROW_FIELDS = ['picture', 'form', 'hue', 'era', 'life', 'oneAct', 'balance', 'scenes', 'attributed', 'translated', 'minutes', 'voices'];

  /** One play's whole script: the library's `scripts/<id>.json` when the index lists it, else the bundle's; null when neither has it. */
  async function playScript(id, get = getJSON) {
    // A person's own script is this device's (PLAYS-DESIGN §13): the one seam the reader, the studio and the pages go through.
    if (typeof id === 'string' && id.startsWith('own-')) return typeof OwnScripts === 'undefined' ? null : OwnScripts.shared().script(id);
    let row = null;
    try { row = (await playLibrary(get)).find(p => p.id === id) || null; } catch { row = null; }
    if (row && Array.isArray(row.lines)) return row;
    let failure = null;
    if (row && row.path) {
      try {
        const d = await get(`plays/library/${row.path}`, 30000);
        const s = Array.isArray(d.scripts) ? d.scripts.find(x => x.id === id) : null;
        if (s) {
          const extra = {};
          for (const k of ROW_FIELDS) if (row[k] !== undefined && s[k] === undefined) extra[k] = row[k];
          return { ...s, ...extra, titlePage: s.titlePage || row.titlePage || null, production: s.production || row.production || null, authorArt: s.authorArt || row.authorArt || null };
        }
      } catch (e) { failure = e; }
    }
    try {
      const d = await get('plays/castable-scripts.json', 30000);
      const s = (Array.isArray(d.scripts) ? d.scripts : []).find(x => x.id === id);
      if (s) return s;
    } catch (e) { if (!failure) failure = e; }
    if (failure) throw failure;
    return null;
  }

  /** The rights line, worded by the projection (contract §5.5); never "public domain". Unclaimed is
      every recording's default, so it has no line (owner 2026-11-09); the other bases keep theirs. */
  async function rightsLine(rights, basis) {
    if (rights === 'unclaimed') return null;
    const m = await manifest();
    return m.rightsLines[basis] || null;
  }

  /* ---- The Worker: optional sign-in and sync (Decisions 057, 063; docs/WORKER.md) ---- */

  const realValue = (v) => typeof v === 'string' && v.length > 0 && !v.startsWith('REPLACE_WITH');
  /** The Worker's base URL from a config, or null while it is a placeholder (not available, never an error). */
  function workerBase(cfg) {
    const w = cfg && cfg.worker;
    if (!realValue(w)) return null;
    try {
      const u = new URL(w);
      const local = ['localhost', '127.0.0.1'].includes(u.hostname);
      return u.protocol === 'https:' || (local && u.protocol === 'http:') ? w.replace(/\/+$/, '') : null;
    } catch { return null; }
  }

  /**
   * Every Worker call goes through `account`. The access token lives only in this
   * closure's memory. The refresh token is kept in IndexedDB encrypted with an
   * AES-GCM key made non-extractable by WebCrypto: script on this page can use the
   * key but never read it, so a copy of the browser's storage taken off the machine
   * (a backup, a synced profile, a disk image) cannot be decrypted. It is not
   * protection from script running on the page itself; nothing a page holds is.
   * An HttpOnly cookie would be, but the Worker answers tokens in JSON to every
   * platform alike (docs/WORKER.md). Without IndexedDB the token stays in memory
   * and the sign-in lasts as long as the page. Never in a URL or localStorage.
   */
  const account = (() => {
    const STATE_KEY = 'ed.account';
    const REFRESH_EARLY_MS = 5 * 60 * 1000;
    const TIMEOUT_MS = 20000;
    const DEVICE = 'web';
    const listeners = new Set();
    let config = typeof CONFIG !== 'undefined' ? CONFIG : {};
    let now = () => Date.now();
    let vault = null;
    let access = null;          // { token, exp }
    let refreshing = null;

    const real = realValue;
    const base = () => workerBase(config);
    /** Which sign-ins this build can offer; a placeholder means not available, never an error. */
    function available() {
      const b = !!base();
      return {
        apple: b && real(config.apple && config.apple.servicesId) && real(config.apple.redirectURI),
        google: b && real(config.google && config.google.clientId),
      };
    }

    function readState() {
      try { return JSON.parse(localStorage.getItem(STATE_KEY)) || null; } catch { return null; }
    }
    function writeState(s) {
      try {
        if (s) localStorage.setItem(STATE_KEY, JSON.stringify(s)); else localStorage.removeItem(STATE_KEY);
      } catch { /* storage unavailable: the sign-in lasts as long as the page */ }
      memState = s;
      listeners.forEach(fn => { try { fn(s); } catch (e) { console.error(e); } });
    }
    let memState;
    function state() {
      if (memState === undefined) memState = readState();
      return memState;
    }
    function update(patch) {
      const s = state();
      if (s) writeState({ ...s, ...patch });
    }

    function memoryVault() {
      let t = null;
      return { async get() { return t; }, async set(v) { t = v; }, async clear() { t = null; } };
    }
    function idbVault() {
      let dbP = null;
      let keyP = null;
      const open = () => dbP || (dbP = new Promise((res, rej) => {
        const r = indexedDB.open('ed-auth', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }));
      const tx = async (mode, fn) => {
        const db = await open();
        return new Promise((res, rej) => {
          const t = db.transaction('kv', mode);
          const req = fn(t.objectStore('kv'));
          t.oncomplete = () => res(req && req.result);
          t.onerror = t.onabort = () => rej(t.error);
        });
      };
      const key = () => keyP || (keyP = (async () => {
        const k = await tx('readonly', s => s.get('key'));
        if (k) return k;
        const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        await tx('readwrite', s => s.put(made, 'key'));
        return made;
      })());
      return {
        async get() {
          const rec = await tx('readonly', s => s.get('refresh'));
          if (!rec) return null;
          try {
            const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, await key(), rec.ct);
            return new TextDecoder().decode(pt);
          } catch { return null; }
        },
        async set(token) {
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(token));
          await tx('readwrite', s => s.put({ iv, ct }, 'refresh'));
        },
        async clear() { await tx('readwrite', s => s.delete('refresh')); },
      };
    }
    function theVault() {
      if (!vault) {
        vault = typeof indexedDB !== 'undefined' && typeof crypto !== 'undefined' && crypto.subtle ? idbVault() : memoryVault();
        const v = vault;
        const fallback = memoryVault();
        let broken = false;
        // A browser that refuses IndexedDB (some private windows) keeps the token in memory.
        vault = {
          get: () => broken ? fallback.get() : v.get().catch(() => { broken = true; return fallback.get(); }),
          set: (t) => broken ? fallback.set(t) : v.set(t).catch(() => { broken = true; return fallback.set(t); }),
          clear: () => Promise.all([fallback.clear(), v.clear().catch(() => {})]),
        };
      }
      return vault;
    }

    /** One refresh at a time in this page, and across this browser's tabs where Web Locks exist. */
    function withLock(fn) {
      if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
        return navigator.locks.request('ed-auth-refresh', fn);
      }
      return fn();
    }

    function netError(e, path) {
      const off = isOffline();
      return new DataError(off ? 'offline' : 'error', `${e.message} ${path}`);
    }
    async function problemOf(resp, path) {
      let code = '';
      let detail;
      try { const j = await resp.json(); code = j.error || ''; detail = j.detail; } catch { /* not JSON */ }
      const kind = resp.status === 401 ? 'unauthorized' : resp.status === 429 ? 'rate_limited'
        : resp.status === 503 ? 'not_configured' : 'error';
      const err = new DataError(kind, `${resp.status} ${code} ${path}`);
      err.status = resp.status;
      err.code = code;
      err.detail = detail;
      return err;
    }
    async function post(path, body, headers = {}) {
      const b = base();
      if (!b) throw new DataError('not_configured', path);
      try {
        return await fetch(b + path, {
          method: 'POST', headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (e) { throw netError(e, path); }
    }

    async function keepSession(s, extra) {
      access = { token: s.access_token, exp: s.access_expires_at };
      await theVault().set(s.refresh_token);
      return { refresh_expires_at: s.refresh_expires_at, ...extra };
    }

    /* The account this device's listening was last synced to, and when it left (Decision 099; js/sync.js reads them). */
    const LAST_KEY = 'ed.lastAccount';
    const OUT_KEY = 'ed.signedOutAt';
    function leftBy(userId) {
      try {
        // A record of another account is still here only while this one's merge is owed: the device then holds two
        // people's rows, so the record names nobody and the next sign-in, whoever it is, sends nothing older.
        const last = localStorage.getItem(LAST_KEY);
        localStorage.setItem(LAST_KEY, last && last !== userId ? '-' : userId);
        localStorage.setItem(OUT_KEY, String(Date.now()));
      } catch { /* a blocked store: everything merges once */ }
    }

    /** The session ended at the Worker (signed out elsewhere, deleted, replayed): forget it here. */
    async function ended(notice) {
      // A session that ends by itself leaves the same record a sign-out does, so the next account gets no older rows.
      if (notice && signedIn()) leftBy(state().user_id);
      access = null;
      await theVault().clear();
      writeState(notice ? { ended: notice } : null);
    }

    async function doRefresh() {
      const rt = await theVault().get();
      if (!rt) { await ended('session_ended'); throw new DataError('unauthorized', 'no refresh token'); }
      const resp = await post('/v1/auth/refresh', { refresh_token: rt });
      if (resp.status === 401) {
        await ended('session_ended');
        throw await problemOf(resp, '/v1/auth/refresh');
      }
      if (!resp.ok) throw await problemOf(resp, '/v1/auth/refresh');
      update(await keepSession(await resp.json()));
    }
    function refresh() {
      if (!refreshing) refreshing = withLock(doRefresh).finally(() => { refreshing = null; });
      return refreshing;
    }

    /** The bearer for the next call, refreshed first when under five minutes remain. */
    async function accessToken() {
      if (!signedIn()) throw new DataError('unauthorized', 'signed out');
      if (!access || access.exp - now() < REFRESH_EARLY_MS) await refresh();
      return access.token;
    }

    /**
     * Every signed-in call. A 401 refreshes once and retries; a second 401 is surfaced.
     * `opts.raw` sends bytes as the body (a take's audio) with `opts.headers`;
     * `opts.bytes` answers the body as an ArrayBuffer.
     */
    async function call(method, path, body, opts = {}) {
      const b = base();
      if (!b) throw new DataError('not_configured', path);
      for (let attempt = 0; ; attempt++) {
        const token = await accessToken();
        let resp;
        try {
          resp = await fetch(b + path, {
            method,
            headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}),
                       ...(opts.headers || {}) },
            body: opts.raw !== undefined ? opts.raw : body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(opts.timeout || TIMEOUT_MS),
          });
        } catch (e) { throw netError(e, path); }
        if (resp.status === 401 && attempt === 0) { access = null; continue; }
        if (!resp.ok) throw await problemOf(resp, path);
        if (opts.response) return resp.status === 204 ? null : resp;
        if (opts.bytes) return resp.arrayBuffer();
        return resp.status === 204 ? null : resp.json();
      }
    }

    /**
     * A read that needs no account: no bearer, so nothing is refreshed and a 401 is
     * never retried. `opts.headers` carries an invite's `x-invite`; a 410 is kind
     * 'gone' (a revoked or expired invite); `opts.bytes` answers an ArrayBuffer.
     */
    async function open(path, opts = {}) {
      const b = base();
      if (!b) throw new DataError('not_configured', path);
      let resp;
      try {
        resp = await fetch(b + path, { method: 'GET', headers: opts.headers || {}, signal: AbortSignal.timeout(opts.timeout || TIMEOUT_MS) });
      } catch (e) { throw netError(e, path); }
      if (!resp.ok) {
        const err = await problemOf(resp, path);
        if (resp.status === 410) err.kind = 'gone';
        throw err;
      }
      return opts.bytes ? resp.arrayBuffer() : resp.json();
    }

    /**
     * A call that needs no account (a seat, a read room): no bearer; `opts.headers` carries its own key.
     * `opts.raw` sends bytes (a take) instead of JSON; `opts.response` answers the Response itself.
     */
    async function anon(method, path, opts = {}) {
      const b = base();
      if (!b) throw new DataError('not_configured', path);
      let resp;
      try {
        resp = await fetch(b + path, {
          method,
          headers: { ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(opts.headers || {}) },
          body: opts.raw !== undefined ? opts.raw : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: AbortSignal.timeout(opts.timeout || TIMEOUT_MS),
        });
      } catch (e) { throw netError(e, path); }
      if (!resp.ok) throw await problemOf(resp, path);
      if (opts.response) return resp.status === 204 ? null : resp;
      return resp.status === 204 ? null : resp.json();
    }

    function signedIn() { const s = state(); return !!(s && s.user_id); }

    /** A fresh raw nonce for one sign-in; the provider puts it (or its SHA-256) in the identity token. */
    function newNonce() {
      const b = crypto.getRandomValues(new Uint8Array(32));
      return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    /** Trade a provider's identity token for the Worker's session. The signed-out history merges once next. */
    async function signIn(provider, idToken, nonce) {
      if (!['apple', 'google'].includes(provider)) throw new DataError('error', provider);
      const path = `/v1/auth/${provider}`;
      const resp = await post(path, { id_token: idToken, nonce, device: DEVICE });
      if (!resp.ok) throw await problemOf(resp, path);
      const s = await resp.json();
      access = null;
      const kept = await keepSession(s, {
        user_id: s.user_id, provider: s.provider || provider, signed_in_at: now(),
        merge_pending: true, since: 0, last_sync_at: null, last_error: null,
      });
      writeState(kept);
      return state();
    }

    async function signOut() {
      try { if (signedIn()) await call('POST', '/v1/auth/signout'); } catch { /* signed out here regardless */ }
      await ended(null);
    }

    /** Deletes the account at the Worker; only then are the tokens and account state forgotten here. */
    async function deleteAccount(opts = {}) {
      const body = {};
      if (opts.appleAuthorizationCode) {
        body.apple_authorization_code = opts.appleAuthorizationCode;
        if (opts.appleClientId) body.apple_client_id = opts.appleClientId;
        if (opts.appleRedirectURI) body.apple_redirect_uri = opts.appleRedirectURI;
      }
      const r = await call('DELETE', '/v1/account', body);
      await ended(null);
      return r;
    }

    return {
      available, state, signedIn, update, leftBy, LAST_KEY, OUT_KEY, newNonce, signIn, signOut, deleteAccount, device: DEVICE, call, open, anon, base,
      /** The Worker's URL is real (not a placeholder): signed-in features may be offered. */
      reachable: () => !!base(),
      onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      info: () => call('GET', '/v1/account'),
      syncRead: (since) => call('GET', `/v1/sync?since=${encodeURIComponent(Math.max(0, Math.floor(since || 0)))}`),
      syncPut: (upload) => call('PUT', '/v1/sync', upload),
      syncMerge: (upload) => call('POST', '/v1/sync/merge', upload),
      /** Tests only: a config, a clock, and a vault in place of IndexedDB. */
      _test: {
        configure(c) { config = c; },
        clock(fn) { now = fn; },
        vault(v) { vault = v; },
        reset() { access = null; refreshing = null; memState = undefined; },
        access: () => access,
      },
    };
  })();

  /* ---- Shared plays (M8, Decisions 057, 059, 066; docs/WORKER.md "Shared plays") ---- */

  /**
   * Every route is signed in and goes through `account.call`, so the token is
   * refreshed first. A refusal carries the Worker's own `code` and `detail`.
   */
  /** An own script as the Worker sends it: its bytes as they were hashed, and what `x-script` says of them. */
  async function scriptBody(r) {
    let meta = null;
    try { meta = JSON.parse(r.headers.get('x-script') || 'null'); } catch { meta = null; }
    return { bytes: await r.arrayBuffer(), meta };
  }
  /** A take as a pickup answers it. One whose fields cannot be read is an error, never "no take": the Worker has told its sender it arrived. */
  async function takeBody(r) {
    let take = null;
    try { take = JSON.parse(r.headers.get('x-take') || 'null'); } catch { take = null; }
    if (!take) throw new DataError('error', 'a take arrived without its x-take');
    return { take, bytes: await r.arrayBuffer() };
  }

  const plays = (() => {
    const P = '/v1/plays';
    const at = (pid) => `${P}/productions/${encodeURIComponent(pid)}`;
    const c = (method, path, body, opts) => account.call(method, path, body, opts);
    return {
      available: () => account.reachable(),
      consent: () => c('GET', `${P}/consent`),
      create: (body) => c('POST', `${P}/productions`, body),
      list: () => c('GET', `${P}/productions`),
      get: (pid) => c('GET', at(pid)),
      invite: (pid) => c('POST', `${at(pid)}/invites`, {}),
      viewInvite: (token) => c('POST', `${P}/invites/view`, { token }),
      joinByInvite: (token, part, displayName) =>
        c('POST', `${P}/invites/claim`, { token, part, ...(displayName ? { display_name: displayName } : {}) }),
      claim: (pid, part) => c('POST', `${at(pid)}/claim`, { part }),
      partAction: (pid, part, action) => c('POST', `${at(pid)}/parts/${encodeURIComponent(part)}/${action}`, {}),
      agree: (pid, version) => c('POST', `${at(pid)}/consent`, { version }),
      upload: (pid, takeId, bytes, meta) => c('PUT', `${at(pid)}/takes/${encodeURIComponent(takeId)}`, null,
        { raw: bytes, headers: { 'content-type': 'audio/wav', 'x-take': JSON.stringify(meta) }, timeout: 180000 }),
      /**
       * The director's pickup (Decision 082, pass-through): a long poll answered with the next take,
       * `{ take, bytes }` (`take` from its `x-take` header), or null after 25 s with none.
       */
      inbox: async (pid) => {
        const r = await c('GET', `${at(pid)}/takes/inbox`, null, { response: true, timeout: 40000 });
        return r ? takeBody(r) : null;
      },
      /* An own script's text (Decision 088.4): its director sends it once; its people read it, each by their own door. */
      putScript: (pid, text) => c('PUT', `${at(pid)}/script`, null, { raw: new TextEncoder().encode(text), headers: { 'content-type': 'application/json' }, timeout: 60000 }),
      script: async (pid) => scriptBody(await c('GET', `${at(pid)}/script`, null, { response: true, timeout: 60000 })),
      inviteScript: async (token) => scriptBody(await account.anon('GET', `${P}/open/invite/script`, { headers: { 'x-invite': token }, response: true, timeout: 60000 })),
      seatScript: async (key, pid) => scriptBody(await account.anon('GET', `${P}/seat/productions/${encodeURIComponent(pid)}/script`, { headers: { 'x-seat-key': key }, response: true, timeout: 60000 })),
      choose: (pid, takeId) => c('POST', `${at(pid)}/chosen`, { take_id: takeId }),
      publish: (pid, body = {}) => c('POST', `${at(pid)}/publish`, body),
      /** The director's device sends one line's chosen take to archive.org through the Worker (Decision 073). */
      sendFile: (pid, lineId, bytes) => c('PUT', `${at(pid)}/archive/files/${encodeURIComponent(lineId)}`, null,
        { raw: bytes, headers: { 'content-type': 'audio/wav' }, timeout: 180000 }),
      removeLine: (pid, lineId, reason) => c('POST', `${at(pid)}/archive/lines/${encodeURIComponent(lineId)}/remove`, { reason }),
      report: (body) => c('POST', `${P}/reports`, body),
      block: (userId) => c('POST', `${P}/blocks`, { user_id: userId }),
      /**
       * No account (owner 2026-10-29). An invite link shows everything signed out: the play, its parts
       * and states, who is in by chosen name, and the chosen takes. Only a read; claiming and recording
       * still need `joinByInvite`. A revoked or expired invite is a DataError of kind 'gone'.
       */
      openInvite: (token) => account.open(`${P}/open/invite`, { headers: { 'x-invite': token } }),
      /** Finished ear dramas, newest published first: { productions, next_cursor }. */
      finished: ({ limit, cursor } = {}) => {
        const q = new URLSearchParams();
        if (limit) q.set('limit', String(limit));
        if (cursor) q.set('cursor', cursor);
        const qs = q.toString();
        return account.open(`${P}/finished${qs ? `?${qs}` : ''}`);
      },
      finishedOne: (pid) => account.open(`${P}/finished/${encodeURIComponent(pid)}`),
      classes: () => c('GET', `${P}/classes`),
      createClass: (name, under13, access = 'card') => c('POST', `${P}/classes`, { name, under13: !!under13, access: under13 ? 'card' : access }),
      joinClass: (code, displayName) =>
        c('POST', `${P}/classes/join`, { code, ...(displayName ? { display_name: displayName } : {}) }),
      /* The teacher's class page (Decision 082, docs/WORKER.md "Shared plays"). */
      klass: (id) => c('GET', `${P}/classes/${encodeURIComponent(id)}`),
      addSeats: (id, text) => c('POST', `${P}/classes/${encodeURIComponent(id)}/seats`, { text }),
      removeSeat: (id, seat) => c('DELETE', `${P}/classes/${encodeURIComponent(id)}/seats/${encodeURIComponent(seat)}`),
      releaseSeat: (id, seat) => c('POST', `${P}/classes/${encodeURIComponent(id)}/seats/${encodeURIComponent(seat)}/release`, {}),
      /* Seat cards (PLAYS-DESIGN §12.4): a PIN comes back once, from these and from addSeats. */
      newPin: (id, seat) => c('POST', `${P}/classes/${encodeURIComponent(id)}/seats/${encodeURIComponent(seat)}/pin`, {}),
      seatCards: (id) => c('POST', `${P}/classes/${encodeURIComponent(id)}/cards`, {}),
      unlockCards: (id) => c('POST', `${P}/classes/${encodeURIComponent(id)}/unlock`, {}),
      setClassAccess: (id, access) => c('PATCH', `${P}/classes/${encodeURIComponent(id)}`, { access }),
      rotateCode: (id) => c('POST', `${P}/classes/${encodeURIComponent(id)}/rotate-code`, {}),
      classProduction: (id, body) => c('POST', `${P}/classes/${encodeURIComponent(id)}/productions`, body),
      progress: (id) => c('GET', `${P}/classes/${encodeURIComponent(id)}/progress`),
      /* Retention (Decision 084): Delete class, the end date, the class export, the school's authorization. */
      deleteClass: (id) => c('DELETE', `${P}/classes/${encodeURIComponent(id)}`),
      setClassEnd: (id, endsOn) => c('PATCH', `${P}/classes/${encodeURIComponent(id)}`, { ends_on: endsOn }),
      exportClass: (id) => c('GET', `${P}/classes/${encodeURIComponent(id)}/export`),
      schoolConsent: (id, reference) => c('POST', `${P}/classes/${encodeURIComponent(id)}/school-consent`, { reference }),
      deleteProduction: (pid) => c('DELETE', at(pid)),
      assign: (pid, assignments) => c('PUT', `${at(pid)}/assignments`, { assignments }),
      review: (pid, takeId, state, note) => c('POST', `${at(pid)}/takes/${encodeURIComponent(takeId)}/review`,
        { state, ...(note ? { note } : {}) }),
      /* A seat: no account, its key in `x-seat-key` (docs/WORKER.md "Seats"). */
      seatList: (code) => account.anon('POST', `${P}/seat/list`, { body: { code } }),
      seatClaim: (code, seat, move) => account.anon('POST', `${P}/seat/claim`, { body: { code, seat, ...(move ? { move: true } : {}) } }),
      /** A Seat cards class's door (PLAYS-DESIGN §12.4): the class code and the PIN on the card; with no PIN, which way the class lets a student in. */
      seatJoin: (code, pin) => account.anon('POST', `${P}/seat/join`, { body: { code, pin } }),
      seatHome: (key) => account.anon('GET', `${P}/seat`, { headers: { 'x-seat-key': key } }),
      /** Relay across time (§12.11): is the teacher's app here, and the take itself, passed through to it. */
      seatReceiver: (key, pid) => account.anon('GET', `${P}/seat/productions/${encodeURIComponent(pid)}/receiver`, { headers: { 'x-seat-key': key } }),
      seatSend: (key, pid, takeId, bytes, meta) => account.anon('PUT', `${P}/seat/productions/${encodeURIComponent(pid)}/takes/${encodeURIComponent(takeId)}`,
        { raw: bytes, headers: { 'x-seat-key': key, 'content-type': 'audio/wav', 'x-take': JSON.stringify(meta) }, timeout: 180000 }),
      receiver: (pid) => c('GET', `${at(pid)}/receiver`),
      seatChoose: (key, pid, takeId) => account.anon('POST', `${P}/seat/productions/${encodeURIComponent(pid)}/chosen`,
        { headers: { 'x-seat-key': key }, body: { take_id: takeId } }),
    };
  })();

  /* ---- Listen Together rooms (M6, Decision 065; docs/WORKER.md "Listen Together rooms") ---- */

  /**
   * No account: a room takes no bearer token. The member key comes back once,
   * from create or join, and goes out only as `x-room-key`. Every answer
   * carries `server_time`, so every call is a clock sample (t0, server_time, t1)
   * kept here for TogetherCore.clockOffset. A refusal's kind is the Worker's
   * own code: no_such_room, room_ended, room_full, host_only, not_a_member,
   * bad_code, rate_limited.
   */
  const rooms = (() => {
    const KEY_HEADER = 'x-room-key';
    const TIMEOUT_MS = 15000;
    const KEEP_SAMPLES = 8;
    let config = typeof CONFIG !== 'undefined' ? CONFIG : {};
    let now = () => Date.now();
    let samples = [];

    async function call(method, path, { key, body } = {}) {
      const b = workerBase(config);
      if (!b) throw new DataError('not_configured', path);
      const headers = {};
      if (key) headers[KEY_HEADER] = key;
      if (body !== undefined) headers['content-type'] = 'application/json';
      const t0 = now();
      let resp;
      try {
        resp = await fetch(b + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
                                       signal: AbortSignal.timeout(TIMEOUT_MS) });
      } catch (e) {
        const off = isOffline();
        throw new DataError(off ? 'offline' : 'error', `${e.message} ${path}`);
      }
      const t1 = now();
      let data = null;
      try { data = await resp.json(); } catch { /* not JSON */ }
      if (!resp.ok) {
        const err = new DataError((data && data.error) || 'error', `${resp.status} ${path}`);
        err.status = resp.status;
        throw err;
      }
      if (data && typeof data.server_time === 'number') {
        samples.push({ t0, server_time: data.server_time, t1 });
        if (samples.length > KEEP_SAMPLES) samples.shift();
      }
      return data;
    }
    const at = (code) => `/v1/rooms/${encodeURIComponent(code)}`;

    return {
      available: () => !!workerBase(config),
      create: (state) => call('POST', '/v1/rooms', { body: { state } }),
      join: (code) => call('POST', `${at(code)}/join`),
      read: (code, key) => call('GET', at(code), { key }),
      setState: (code, key, state) => call('PUT', `${at(code)}/state`, { key, body: state }),
      leave: (code, key) => call('POST', `${at(code)}/leave`, { key }),
      end: (code, key) => call('DELETE', at(code), { key }),
      /** The clock samples of recent answers, newest last. */
      samples: () => samples.slice(),
      resetClock() { samples = []; },
      _test: { configure(c) { config = c; }, clock(fn) { now = fn; } },
    };
  })();

  /* ---- Read rooms (Decision 082; docs/WORKER.md "Read rooms", PLAYS-DESIGN §12) ---- */

  /**
   * No account to read: the member key comes back once, from create or join, and goes out only as
   * `x-read-key`, or as the socket's first "hello" message; never in a URL. A class room is opened
   * by its teacher, so create goes through `account.call` (the JWT refreshed first). Every answer
   * carries `server_time`, so every call is a clock sample for ReadCore.clockOffset (T4's delay
   * measurement). A refusal's code is the Worker's own (`err.code`).
   */
  const read = (() => {
    const KEY_HEADER = 'x-read-key';
    const KEEP_SAMPLES = 8;
    let now = () => Date.now();
    let samples = [];
    const at = (code) => `/v1/read/${encodeURIComponent(code)}`;
    const keep = (t0, data, t1) => {
      if (data && typeof data.server_time === 'number') {
        // A long poll's answer says how long it waited in the room; that wait is not the round trip.
        const held = typeof data.held_ms === 'number' && data.held_ms > 0 ? data.held_ms : 0;
        samples.push({ t0: t0 + held, server_time: data.server_time, t1 });
        if (samples.length > KEEP_SAMPLES) samples.shift();
      }
      return data;
    };
    async function call(method, path, { key, body, timeout } = {}) {
      const headers = key ? { [KEY_HEADER]: key } : {};
      const t0 = now();
      const data = await account.anon(method, path, { headers, body, timeout });
      return keep(t0, data, now());
    }
    return {
      available: () => account.reachable(),
      /** Opens a room; the creator leads. A class's, or one carrying a production, needs its opener signed in. */
      create: async (body) => {
        const t0 = now();
        // A room that carries a production is its director's or teacher's to open.
        const data = body.kind === 'class' || body.production_id ? await account.call('POST', '/v1/read', body) : await account.anon('POST', '/v1/read', { body });
        return keep(t0, data, now());
      },
      join: (code, want = {}) => call('POST', `${at(code)}/join`, { body: want }),
      /**
       * The room's snapshot. With `gen` (the generation in hand) it is a long poll: the room answers
       * when something changes or after 20 s, so a quiet room costs three requests a minute.
       */
      poll: (code, key, gen) => (Number.isInteger(gen)
        ? call('GET', `${at(code)}?gen=${gen}`, { key, timeout: 35000 })
        : call('GET', at(code), { key })),
      send: (code, key, msg) => call('POST', `${at(code)}/send`, { key, body: msg }),
      /** A socket to the room, or null where there is none; the caller sends `{ type: 'hello', key }` first. */
      socket: (code) => {
        const b = account.base();
        if (!b || typeof WebSocket === 'undefined') return null;
        return new WebSocket(`${b.replace(/^http/, 'ws')}${at(code)}/socket`);
      },
      /**
       * Record in the room (PLAYS-DESIGN §12.10): a take of a line this member holds, passing through
       * to the room's receiving device. `201` once it arrived; a refusal's code is the Worker's.
       */
      sendTake: (code, key, takeId, bytes, meta) => account.anon('PUT', `${at(code)}/takes/${encodeURIComponent(takeId)}`,
        { raw: bytes, headers: { [KEY_HEADER]: key, 'content-type': 'audio/wav', 'x-take': JSON.stringify(meta) }, timeout: 180000 }),
      /** The receiving device's pickup: `{ take, bytes }` (`take` from `x-take`), or null after 25 s with none. */
      inbox: async (code, key) => {
        const r = await account.anon('GET', `${at(code)}/takes/inbox`, { headers: { [KEY_HEADER]: key }, response: true, timeout: 40000 });
        return r ? takeBody(r) : null;
      },
      /** An own script's text, to a member of the room that carries its production (docs/WORKER.md "Own scripts"). */
      script: async (code, key) => scriptBody(await account.anon('GET', `${at(code)}/script`, { headers: { [KEY_HEADER]: key }, response: true, timeout: 60000 })),
      /* Pairing a TV (§12.10 item 9): the TV asks for a code and waits; the leader types it. */
      pair: () => account.anon('POST', '/v1/read/pair', { body: {} }),
      pairWait: (pairCode, pairKey) => account.anon('GET', `/v1/read/pair/${encodeURIComponent(pairCode)}`, { headers: { 'x-pair-key': pairKey } }),
      attachScreen: (code, key, pairCode) => call('POST', `${at(code)}/pair`, { key, body: { code: pairCode } }),
      /** Records a sample from a socket's pong (t1 is the arrival). */
      sample: (t0, serverTime, t1 = now()) => keep(t0, { server_time: serverTime }, t1),
      samples: () => samples.slice(),
      resetClock() { samples = []; },
      _test: { clock(fn) { now = fn; } },
    };
  })();

  return {
    rooms, read, plays, isOffline, offlineLine,
    DataError, dataBase, getJSON, fnv1a, shardOf, tokens, termFile, rowsOf, byDownloads, artOf, artURL, ART_STEPS, wideAspect, artAspect, artShape, cropRect, headCrop, cropBlobURL,
    monogram, blockSize, nameStep, headNameStep, windowFill, eventParts, RUN_AXIS, runSpan, runBars, undatedBare, azLetter, azLetters, gradeOf, SHOW_MIN, isShow, partitionShows, decadesOf, networksOf, filterActive, browseFilter, episodeKept, sortSeries, genreOrder, dayYears, nightShows, decadeField, fieldSide, pathQuery, shareLink,
    dropCatalog, manifest, seriesIndex, leadPicture, artRow, galleryOf, seriesLead, playLead, onAirOf, episodeFacts, hourET, runLine, runEpisodes, kindLine, mediumDate, titleDates, looksLikeIdentifier, recordingLabel, recordingNamed, safeLink, aboutParagraphs, aboutLink, showFacts, recordingFacts, listen, thisDay, onThisDay, episodesByIds, sameDay, nightWindow, listenShelves, homeShelves, homeShows, resumeCard, homeStarted, faceFocus, resumeLeft, uploadTagged, placeholderTitle, LENGTH_BANDS, seriesPage, episodeDetail, showPlayTarget, arcOf,
    forwarding, forwardingOf,
    searchSeries, searchEpisodeNumbers, searchDocs, rightsLine,
    personPage, lifeYears, personGroups, searchPeople, voices,
    craftWords, sounds, transcript, transcriptCues, cuesURL, transcriptLines, transcriptLabel, transcriptSnippet, saidWords, searchSaidNumbers,
    dateQuery, dateLabel, searchAired,
    localDate, tonight, tonightFile, onAir, stations, onNow, ahead, castableScripts, radios, radioArt, playLibrary, playIndex, playCollections, playCharacters, playSaid, playLines, playScriptOnce, playScript, playWindowPicture, account,
  };
})();

/**
 * Cross-platform share — Web Share API with clipboard fallback.
 * Returns 'shared', 'copied', or null when the person canceled.
 */
async function shareTarget({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return null;
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
