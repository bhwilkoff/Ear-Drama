/**
 * The script reader's arithmetic (WEB-DESIGN §4.16, Decision 076): the reader's settings, which
 * line a page shows first, where a page turn lands, and what a swipe or a tap means. No DOM, so
 * js/reader.test.js runs this file as shipped. js/reader.js measures the page and calls these.
 *
 * A page is never stored: the reading position is a line id, and a page is wherever that line
 * falls in the current layout (size, spacing, window). Changing any of them re-lays the script
 * out and turns to the page holding the line that was at the top.
 */
const ReaderCore = (() => {
  'use strict';

  /** Text size steps, as a share of the reading body size; the third is the default. */
  const SIZES = [0.875, 0.9375, 1, 1.125, 1.25, 1.5, 1.75];
  const DEFAULT_SIZE = 2;
  /** Line spacing: the reader's three choices, as a line height. */
  const SPACING = { tight: 1.35, normal: 1.55, loose: 1.8 };
  const LAYOUTS = ['pages', 'scroll'];
  /** Two facing pages once the reading area is this wide (CSS pixels). */
  const SPREAD_MIN = 860;
  /** A page this many em wide sets the speaker's name in a gutter beside the words; narrower, over them. */
  const GUTTER_MIN_EM = 30;

  /** Settings as stored (or not): anything unknown falls back to the default. Pages by default (owner, Decision 076). */
  function normalizePrefs(raw) {
    const p = raw && typeof raw === 'object' ? raw : {};
    const size = Number.isInteger(p.size) && p.size >= 0 && p.size < SIZES.length ? p.size : DEFAULT_SIZE;
    return {
      layout: LAYOUTS.includes(p.layout) ? p.layout : 'pages',
      size,
      spacing: Object.prototype.hasOwnProperty.call(SPACING, p.spacing) ? p.spacing : 'normal',
      ...(p.numbers === true ? { numbers: true } : {}),
    };
  }

  /** How many pages one screen shows: two from SPREAD_MIN, else one. */
  const perSpread = (width) => (width >= SPREAD_MIN ? 2 : 1);

  /** A column's page, from its left edge's offset into the flow and one page's width plus the gap. */
  const pageAt = (offset, unit) => Math.max(0, Math.round(offset / unit));
  /** The page whose column holds a point `offset` px along the flow (a word's left edge anywhere in the column, unlike `pageAt`'s line starts). */
  const pageContaining = (offset, unit) => Math.max(0, Math.floor((offset + 2) / unit));

  /** Pages in a flow `width` wide (the flow's scroll width), each `unit` apart with `gap` between. */
  const pageCount = (width, unit, gap) => Math.max(1, Math.round((width + gap) / unit));

  /**
   * The reading position on a page: the first line still showing on it, which is the line carried
   * over from the page before when there is one (so a restore never skips words). `starts[i]` and
   * `ends[i]` are the pages where line i begins and ends, in reading order. -1 when none.
   */
  function lineAtPage(starts, ends, page) {
    for (let i = 0; i < ends.length; i++) {
      if (ends[i] >= page && starts[i] <= page) return i;
      if (starts[i] > page) return i;
    }
    return ends.length ? ends.length - 1 : -1;
  }

  /** The first page of the screen that shows `page`: spreads begin on even pages. */
  const spreadStart = (page, per) => Math.floor(page / per) * per;

  /** Where a turn lands: one screen on or back, never past the first or the last. */
  function turn(page, delta, per, count) {
    const last = spreadStart(Math.max(0, count - 1), per);
    return Math.min(last, Math.max(0, spreadStart(page, per) + delta * per));
  }

  /** A finished drag: -1 back, 1 on, 0 stay. Past a fifth of the width, or a flick (30 px at 0.4 px/ms). */
  function swipeTurn(dx, ms, width) {
    const fast = Math.abs(dx) >= 30 && Math.abs(dx) / Math.max(1, ms) >= 0.4;
    if (Math.abs(dx) < width / 5 && !fast) return 0;
    return dx < 0 ? 1 : -1;
  }

  /** A tap on the page: the outer fifth of either edge turns, the middle does not. */
  function tapZone(x, width) {
    if (x < width / 5) return 'prev';
    if (x > width * 4 / 5) return 'next';
    return 'middle';
  }

  /** The keys that turn a page (pedals send arrows or Page Up/Down): 1, -1, 'first', 'last', or 0. */
  function keyTurn(key, shift) {
    if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'PageDown') return 1;
    if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp') return -1;
    if (key === ' ' || key === 'Spacebar') return shift ? -1 : 1;
    if (key === 'Home') return 'first';
    if (key === 'End') return 'last';
    return 0;
  }

  /** "12 of 140", or "12–13 of 140" for a spread. */
  function pageLabel(page, per, count) {
    const a = page + 1;
    const b = Math.min(count, page + per);
    return b > a ? `${a}–${b} of ${count}` : `${a} of ${count}`;
  }

  /** Positions kept per script: newest first, at most `keep`. */
  function remember(store, scriptID, entry, keep = 60) {
    const out = { [scriptID]: { ...((store || {})[scriptID] || {}), ...entry } };
    for (const [k, v] of Object.entries(store || {})) if (k !== scriptID && Object.keys(out).length < keep) out[k] = v;
    return out;
  }

  /**
   * A line as a screen outside the reader draws it: `{ text, italic, said }`. `_` marks toggle italics and are never
   * shown; a direction or a cue is italic throughout. `spokenOnly` leaves out the directions printed inside a speech.
   */
  function drawnRuns(line, spokenOnly) {
    const out = [];
    let piece = -1;
    for (const r of runsOf(line)) {
      if (spokenOnly && line.kind === 'speech' && !r.said) continue;
      if (out.length && r.piece !== piece) out.push({ text: ' ', italic: false, said: r.said });
      piece = r.piece;
      out.push({ text: r.text, italic: r.kind !== 'say', said: r.said });
    }
    return out;
  }

  /**
   * A line as printed runs: `{ kind, text, at }`. A speech's pieces are `say` (the words) or
   * `aside` (a printed direction inside it); a block's text is `plain`, with its `_italic_` marks
   * drawn as `em` and never shown. `at` is the run's offset into PlaysCore.lineText(line), the
   * string a mark anchors to (line id, start, end; Decision 076 S5), so a selection maps back.
   */
  function runsOf(line) {
    const runs = [];
    /** One printed piece, its `_italic_` marks toggling the face: said words turn italic, an aside turns roman. */
    const split = (text, at, piece, said, base, flipped) => {
      let on = false;
      for (const seg of text.split('_')) {
        if (seg) runs.push({ kind: on ? flipped : base, text: seg, at, piece, said });
        at += seg.length + 1;
        on = !on;
      }
    };
    if (line.kind === 'speech' && Array.isArray(line.parts)) {
      let at = 0;
      line.parts.forEach((piece, i) => {
        const key = Object.keys(piece)[0];
        const text = piece[key] || '';
        if (i) at += 1;
        if (key === 'say') split(text, at, i, true, 'say', 'em');
        else split(text, at, i, false, 'aside', 'plain');
        at += text.length;
      });
      return runs;
    }
    split(line.source || '', 0, 0, false, 'plain', 'em');
    return runs;
  }

  /** Whether a space is drawn before a printed piece: not before closing punctuation, not after an opening one. */
  const spaceBetween = (before, after) => !/^[.,;:!?)\]’”…—-]/.test(after) && !/[(\[“‘—-]$/.test(before);

  /*
   * The Ear Drama page (docs/research/design/R2-play-typography.md, PLAYS-DESIGN §2.7 rule 10): how a
   * line is set, as plain data. Every run keeps its offset into lineText, so marks still anchor; a
   * character the page leaves out (a printed speaker label's period, a direction's enclosing bracket)
   * is simply not drawn, and a line break inside prose is drawn as the space it stands for.
   */

  /** A said row may begin with quotes, a dash, a bracket or an italic mark before its capital. */
  const ROW_START = /^[\s'"‘’“”(\[_—–-]*(\S)/;
  /**
   * Whether a speech's printed line breaks are verse (kept) or a transcriber's wrapping (reflowed):
   * verse when the speech has a break and every row after a break begins with a capital, and its rows
   * are not mostly as long as a wrapped prose line (60 characters and more).
   */
  function isVerse(texts) {
    const rows = [];
    let after = [];
    for (const t of texts) {
      const parts = String(t || '').split('\n');
      parts.forEach((p, i) => { rows.push(p); if (i) after.push(p); });
    }
    after = after.filter(r => r.trim());
    if (!after.length) return false;
    for (const r of after) {
      const m = ROW_START.exec(r);
      if (!m || m[1] === m[1].toLowerCase() || !/\p{L}/u.test(m[1])) return false;
    }
    const full = rows.map(r => r.trim()).filter(Boolean);
    const body = full.slice(0, -1);
    const long = body.filter(r => r.length >= 60).length;
    if (body.length && long / body.length >= 0.7) return false;
    return full.length >= 3 || (full[0] || '').length < 50;
  }

  /** An aside whose words begin "sound of", "noise of" or "music" is a cue, whatever the parser called it. */
  const CUE_WORDS = PlaysCore.CUE_WORDS;

  /**
   * How a line is set. A speech gives `speeches`: one, or more when the printed text runs a second
   * speaker's speech into the first ("Why not?\nGRACE" then ". Never mind why.", a parser miss the page
   * still attributes); each `{ role, name, rows }`, `name` null for the line's own role (drawn from
   * line.role, outside the printed words) or the printed name run; each row `{ cue, indent, runs }`.
   * Verse keeps a row per printed line (`indent` when the printed line was indented); prose is one row,
   * broken only by a cue (a sound piece, or an aside that is a sound or music). A block gives one row,
   * its enclosing brackets left undrawn. `roles` is the script's role names.
   */
  function layoutOf(line, roles, { emphasis = true } = {}) {
    const runs = runsOf(line);
    // A direction printed wholly in italic marks ("[_Exeunt._]") is italic, not turned roman: the
    // marks set it apart from speech, which the page already does.
    const lettered = (rs) => rs.filter(r => /\p{L}/u.test(r.text));
    // A word or three printed in italics between said words that run on in lowercase ("in which _I_
    // have been") is the speaker's emphasis the parser took for a direction: drawn as said, in italic.
    // Brackets in a person's own script are theirs (`emphasis` false): "(laughing)" is never drawn as said.
    if (emphasis && line.kind === 'speech' && Array.isArray(line.parts)) {
      const key = (p) => Object.keys(p || {})[0];
      const stressed = new Set();
      line.parts.forEach((p, i) => {
        const prev = line.parts[i - 1], next = line.parts[i + 1];
        if (key(p) !== 'direction' || key(prev) !== 'say' || key(next) !== 'say') return;
        const words = String(p.direction || '').replace(/_/g, '').trim().split(/\s+/);
        if (words.length <= 3 && /^\s*\p{Ll}/u.test(next.say || '') && !/[.!?]["’”]?\s*$/.test(prev.say || '')) stressed.add(i);
      });
      // The parser's own emphasis (catalog `em`: the said parts printed in italics, 2026-11-14).
      for (const i of Array.isArray(line.em) ? line.em : []) stressed.add(i);
      for (const r of runs) if (stressed.has(r.piece)) { r.said = true; r.kind = 'em'; }
    }
    const byPiece = new Map();
    for (const r of runs) if (!r.said) (byPiece.get(r.piece) || byPiece.set(r.piece, []).get(r.piece)).push(r);
    for (const rs of byPiece.values()) {
      const lt = lettered(rs);
      const turned = line.kind === 'speech' ? 'plain' : 'em';
      if (lt.length && lt.every(r => r.kind === turned)) for (const r of rs) r.kind = line.kind === 'speech' ? 'aside' : 'plain';
    }
    if (!(line.kind === 'speech' && Array.isArray(line.parts))) {
      const out = runs.map(r => ({ ...r, text: r.text.replace(/\n\s*/g, (m) => ' '.padEnd(m.length)) }));
      const first = out[0], last = out[out.length - 1];
      const src = (line.source || '').replace(/_/g, '');
      const opens = /^\s*[\[(]/.test(src);
      const closes = /[\])]\s*$/.test(src);
      const bracketed = opens && (closes || !/[\])]/.test(src));
      if (first && bracketed) {
        const m = /^\s*[\[(]\s*/.exec(first.text);
        if (m) { first.text = first.text.slice(m[0].length); first.at += m[0].length; }
      }
      if (last && bracketed && closes) last.text = last.text.replace(/\s*[\])]\s*$/, '');
      const cue = line.kind !== 'direction';
      return { rows: [{ cue, indent: false, runs: out.filter(r => r.text) }] };
    }
    const keyOf = (i) => Object.keys(line.parts[i] || {})[0];
    const textOf = (i) => { const p = line.parts[i] || {}; return p[Object.keys(p)[0]] || ''; };
    const isCue = (i) => keyOf(i) === 'sound' || (keyOf(i) === 'direction' && CUE_WORDS.test(textOf(i)));
    const names = [...(roles || [])].filter(n => n && n.length >= 2).sort((a, b) => b.length - a.length);
    const runIn = (text, k) => {
      for (const n of names) {
        if (!text.startsWith(n, k + 1)) continue;
        const rest = text.slice(k + 1 + n.length);
        if (/^\s*$/.test(rest) || /^[.:]\s/.test(rest)) return n;
      }
      return null;
    };
    // A run-in speaker's break is not a verse break.
    const said = line.parts.filter(p => Object.keys(p)[0] === 'say').map(p => {
      let t = p.say || '';
      for (let k = t.indexOf('\n'); k >= 0; k = t.indexOf('\n', k + 1)) if (runIn(t, k)) t = `${t.slice(0, k)} ${t.slice(k + 1)}`;
      return t;
    });
    const verse = isVerse(said);
    const speeches = [];
    let sp, row, label = false;
    const start = (role, name) => { sp = { role, name, rows: [] }; speeches.push(sp); row = null; };
    const rowNow = (key) => {
      if (!row || row.key !== key) { row = { cue: !!key, indent: false, runs: [], key }; sp.rows.push(row); }
      return row;
    };
    const push = (r, text, at) => { if (text) rowNow(false).runs.push({ ...r, text, at }); };
    start(line.role || '', null);
    for (const r of runs) {
      if (isCue(r.piece)) {
        const cr = rowNow(`p${r.piece}`);
        cr.runs.push({ ...r, text: r.text.replace(/\n\s*/g, (m) => ' '.padEnd(m.length)) });
        continue;
      }
      if (row && row.cue) row = null;
      if (!r.said) { push(r, r.text.replace(/\n\s*/g, (m) => ' '.padEnd(m.length)), r.at); continue; }
      let text = r.text, at = r.at;
      if (label) {
        const m = /^\s*[.:]?\s*/.exec(text);
        text = text.slice(m[0].length); at += m[0].length;
        if (!text) continue;
        label = false;
      }
      // A second speaker run in: "\nNAME" at the end of the words, or "\nNAME. " before more.
      for (;;) {
        let hit = null;
        for (let k = text.indexOf('\n'); k >= 0 && !hit; k = text.indexOf('\n', k + 1)) {
          const n = runIn(text, k);
          if (n) hit = { k, n };
        }
        if (!hit) break;
        emit(r, text.slice(0, hit.k), at);
        start(hit.n, { ...r, kind: 'name', text: hit.n, at: at + hit.k + 1, said: false });
        const after = text.slice(hit.k + 1 + hit.n.length);
        const m = /^[.:]?\s*/.exec(after);
        at += hit.k + 1 + hit.n.length + m[0].length;
        text = after.slice(m[0].length);
        if (!text) { label = true; break; }
      }
      if (text) emit(r, text, at);
    }
    function emit(r, text, at) {
      if (!verse) { push(r, text.replace(/\n/g, ' '), at); return; }
      const segs = text.split('\n');
      segs.forEach((seg, i) => {
        if (i) { row = { cue: false, indent: false, runs: [], key: false }; sp.rows.push(row); }
        if (i || !row || !row.runs.length) {
          const lead = /^\s*/.exec(seg)[0].length;
          if (i && lead >= 2) row = Object.assign(rowNow(false), { indent: true });
          seg = seg.slice(lead); at += lead;
        }
        push(r, seg, at);
        at += seg.length + 1;
      });
    }
    for (const s of speeches) {
      s.rows = s.rows.filter(rw => rw.runs.length);
      for (const rw of s.rows) delete rw.key;
    }
    return { verse, speeches };
  }

  /** A verse speech's printed lines, said words only (cues and asides left out); null for prose or a run-in speaker. */
  function verseRows(line, roles, opts) {
    const lay = layoutOf(line, roles || [], opts);
    if (!lay.verse || lay.speeches.length !== 1) return null;
    return lay.speeches[0].rows.filter(r => !r.cue).map(r => r.runs.filter(x => x.said).map(x => x.text.trim()).join(' ')).filter(Boolean);
  }

  /** The last words of a speech a cue is heard on: from the last sentence break, at most the whole text. */
  function cueTail(text) {
    const t = String(text || '');
    const re = /[.!?;:—](?:['"’”)\]]*)\s+(?=\S)/g;
    let at = 0, m;
    while ((m = re.exec(t))) if (m.index + m[0].length < t.trimEnd().length - 2) at = m.index + m[0].length;
    return at;
  }

  /** Where Close goes: back when the reader was opened from inside the app, else the play's page (or the production). */
  function closeTo(inApp, studio, production, id) {
    if (inApp) return 'back';
    return studio ? `?production=${encodeURIComponent(production)}` : `?play=${encodeURIComponent(id)}`;
  }

  /** J and K (either case) move to my next and previous line: +1, -1, else 0. */
  const myLineStep = (key) => (key === 'j' || key === 'J' ? 1 : key === 'k' || key === 'K' ? -1 : 0);

  /* ---- The read-along (PLAYS-DESIGN §2.11): the script follows the listen-through ---- */

  /** The line the listen plan's entry `index` speaks; null past either end. */
  const alongLine = (plan, index) => (index >= 0 && index < plan.length ? plan[index].lineID : null);

  /**
   * The line a rendered mix is speaking at `seconds`: the last placement that has begun, and
   * null once the last has ended. A gap between lines keeps the line before it.
   */
  function alongLineAt(placements, rate, seconds) {
    const f = seconds * rate;
    let at = null;
    for (const p of placements) {
      if (p.start <= f) at = p; else break;
    }
    if (!at) return null;
    const last = at === placements[placements.length - 1];
    return last && f >= at.start + at.frames ? null : at.lineID;
  }

  /**
   * Whether the reader turns itself to the line heard. A swipe, tap or scroll (`away`) stops it
   * and offers "Back to the line" while something plays; `back` returns the line now heard and
   * follows again.
   */
  function alongFollow() {
    let following = true;
    let now = null;
    const out = () => ({ turn: following && now !== null, back: !following && now !== null });
    return {
      line(id) { now = id; return out(); },
      /** Stops the turning; the return is offered at once while a line is heard (§2.11 rule 3). */
      away() { following = false; return out(); },
      back() { following = true; return now; },
      get following() { return following; },
    };
  }

  /**
   * Where a re-layout lands (B29, the same rule as Apple's `ReaderLayout.landingPage` and Android's opening page):
   * while the read-along follows a line heard, on the page of the word heard, else of the line's own first word
   * (`text`); otherwise on the kept line's first page (`keep`). Landing on the kept line's first page while a word
   * further on was heard sent the page back at every change of page height, and the next word forward again.
   * `heard` is the line heard's index, -1 or null when nothing is followed; `word` and `text` are pages or null.
   */
  function landingPage({ keep, heard, word, text }) {
    if (heard === null || heard === undefined || heard < 0) return keep;
    if (word !== null && word !== undefined) return word;
    return text !== null && text !== undefined ? text : keep;
  }


  /**
   * A finished drama's listen plan (PLAYS-DESIGN §2.11 rule 11): the archive.org item holds one file per
   * line, `0042-PART.wav`, the number being the line's 1-based place in the script, so the line a file
   * speaks needs no timing. `picked` is the item's `{ lines, seqs }`; the plan is `[{ lineID, url }]` in
   * file order, or null when the numbering cannot be vouched for: one whole recording, no `revision`
   * from the Worker, a script of another revision, or a number the script does not have.
   */
  function dramaPlan(picked, script, revision) {
    if (!picked || !picked.lines || !picked.seqs || !revision || !script || script.revision !== revision) return null;
    const plan = [];
    for (let i = 0; i < picked.lines.length; i++) {
      const line = script.lines[picked.seqs[i] - 1];
      if (!line) return null;
      plan.push({ lineID: line.id, url: picked.lines[i] });
    }
    return plan.length ? plan : null;
  }

  /**
   * The finished drama played file by file, the same handle as the production's listen-through
   * (`plan`, `current()`, `playing`, `play()`, `stop()`, `end()`): the line heard is the file playing.
   * `audio(url)` makes an element-like `{ play(): Promise, pause(), muted }` (injected, so no sound here).
   */
  function dramaListen(plan, { audio, muted = () => false, onChange = () => {} }) {
    const s = { plan, index: 0, playing: false };
    let run = 0;
    let el = null;
    s.current = () => {
      const id = s.playing ? alongLine(plan, s.index) : null;
      return id ? { lineID: id, source: 'take' } : null;
    };
    const stopEl = () => { if (el) { const e = el; el = null; e.pause(); } };
    s.play = () => {
      if (s.playing || !plan.length) return;
      const mine = ++run;
      s.playing = true;
      if (s.index >= plan.length) s.index = 0;
      onChange(s);
      (async () => {
        while (mine === run && s.index < plan.length) {
          el = audio(plan[s.index].url);
          el.muted = muted();
          onChange(s);
          try { await el.play(); } catch { /* an unreadable file is skipped, never guessed over */ }
          if (mine !== run) return;
          s.index += 1;
        }
        s.playing = false;
        s.index = 0;
        el = null;
        onChange(s);
      })();
    };
    s.stop = () => { run += 1; s.playing = false; s.index = 0; stopEl(); onChange(s); };
    s.end = () => { run += 1; s.playing = false; stopEl(); };
    return s;
  }

  /* ---- The word heard (PLAYS-DESIGN §2.11 rule 3): mirrors of apple/Core/Plays/ReadAlong.swift, golden-checked ---- */

  /**
   * The string a device voice is given for `line` (`said`: the said parts joined by a space, printed italic marks
   * dropped, the ends trimmed, exactly `StandInVoice`'s `said(spokenText(line))`) and, for each UTF-16 unit of it,
   * the offset in the line's printed words (`PlaysCore.lineText`) it came from.
   */
  function spoken(line) {
    const chars = [];
    if (line.kind === 'speech' && Array.isArray(line.parts)) {
      let at = 0;
      let first = true;
      for (const part of line.parts) {
        const k = Object.keys(part)[0];
        const text = part[k] || '';
        if (k === 'say') {
          if (!first) chars.push([' ', Math.max(0, at - 1)]);
          first = false;
          for (let i = 0; i < text.length; i++) chars.push([text[i], at + i]);
        }
        at += text.length + 1;
      }
    } else {
      const src = line.source || '';
      for (let i = 0; i < src.length; i++) chars.push([src[i], i]);
    }
    const kept = chars.filter(c => c[0] !== '_');
    while (kept.length && /\s/.test(kept[0][0])) kept.shift();
    while (kept.length && /\s/.test(kept[kept.length - 1][0])) kept.pop();
    return { said: kept.map(c => c[0]).join(''), toLine: kept.map(c => c[1]) };
  }

  /** The printed word `{ start, end }` a voice's range of `sp.said` (UTF-16 location and length) is; null outside it. */
  function word(sp, location, length) {
    if (!(location >= 0) || !(length > 0) || location + length > sp.toLine.length) return null;
    return { start: sp.toLine[location], end: sp.toLine[location + length - 1] + 1 };
  }

  /** The printed words of a spoken string as `[start, end]` ranges of it: runs split at white space and dashes (an em or
   *  en dash, or two hyphens), each holding a letter or a digit, trimmed to its first and last letter or digit. */
  function textWords(said) {
    const chars = Array.from(said);
    const offsets = [];
    let o = 0;
    for (const ch of chars) { offsets.push(o); o += ch.length; }
    const separates = (i) => {
      const c = chars[i];
      if (/\s/.test(c) || c === '—' || c === '–') return true;
      if (c === '-') return chars[i + 1] === '-' || chars[i - 1] === '-';
      return false;
    };
    const out = [];
    let first = null, last = null;
    const close = () => { if (first !== null) out.push([offsets[first], offsets[last] + chars[last].length]); first = last = null; };
    for (let i = 0; i < chars.length; i++) {
      if (separates(i)) { close(); continue; }
      if (/[\p{L}\p{N}]/u.test(chars[i])) { if (first === null) first = i; last = i; }
    }
    close();
    return out;
  }

  const PHONEME_PUNCT = new Set([';', ':', ',', '.', '!', '?', '—', '…', '"', '(', ')', '“', '”', '«', '»', '¡', '¿', '-', '–', "'", '’']);
  const SAMPLES_PER_FRAME = 600;

  /**
   * The first sample of each phoneme word of the rendered pieces, in order: a word starts at the frames of every token
   * before its first sounding symbol. A piece is `{ symbols, frames }`, `frames` holding one value per token with the
   * padding token at both ends (`symbols.length + 2`). Null when a piece's frames do not fit its symbols.
   */
  function phonemeWordStarts(pieces, samplesPerFrame = SAMPLES_PER_FRAME) {
    const starts = [];
    let base = 0;
    for (const piece of pieces) {
      const symbols = Array.from(piece.symbols);
      if (piece.frames.length !== symbols.length + 2) return null;
      let frame = piece.frames[0];
      let run = false;
      symbols.forEach((s, i) => {
        if (/\s/.test(s)) run = false;
        else if (!run && !PHONEME_PUNCT.has(s)) { run = true; starts.push(base + frame * samplesPerFrame); }
        frame += piece.frames[i + 1];
      });
      base += piece.frames.reduce((a, b) => a + b, 0) * samplesPerFrame;
    }
    return starts;
  }

  /** Each printed word of a Kokoro line with its first sample, `[sample, start, end]`; null unless the phoneme words and the
   *  printed words agree in count (the line then stays lit with no word marked: never a stretch by character counts). */
  function kokoroWords(said, pieces, samplesPerFrame = SAMPLES_PER_FRAME) {
    const starts = phonemeWordStarts(pieces, samplesPerFrame);
    const words = textWords(said);
    if (!starts || !words.length || words.length !== starts.length) return null;
    return words.map((w, i) => [starts[i], w[0], w[1]]);
  }

  /** How many phoneme words a line's whole phoneme string holds. */
  function phonemeWordCount(symbols) {
    const n = Array.from(symbols).length;
    const starts = phonemeWordStarts([{ symbols, frames: new Array(n + 2).fill(0) }]);
    return starts ? starts.length : 0;
  }

  /* ---- Speed (rule 7): 0.5x to 2x in quarter steps, a multiplier on each part's own speed ---- */

  const ALONG_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const SPEED_KEY = 'ed.along.speed';
  /** The nearest step to `x` (a stored value from another version, or none). */
  function alongSpeed(x) {
    const n = typeof x === 'string' ? parseFloat(x) : x;
    if (typeof n !== 'number' || !Number.isFinite(n)) return 1;
    return ALONG_SPEEDS.reduce((best, v) => (Math.abs(v - n) < Math.abs(best - n) ? v : best), 1);
  }
  /** "1.25×": the speed as the transport names it. */
  const speedLabel = (x) => `${String(alongSpeed(x))}×`;
  function savedSpeed(storage) {
    try { return alongSpeed((storage || localStorage).getItem(SPEED_KEY)); } catch { return 1; }
  }
  function saveSpeed(x, storage) {
    try { (storage || localStorage).setItem(SPEED_KEY, String(alongSpeed(x))); } catch { /* private window: this visit only */ }
  }

  /** The TV panel's three lines: the one before, the one heard, the one after (null at an end). */
  function alongPanel(script, lineID) {
    const i = script.lines.findIndex(l => l.id === lineID);
    if (i < 0) return [null, null, null];
    return [script.lines[i - 1] || null, script.lines[i], script.lines[i + 1] || null];
  }

  /* ---- Words (bible B8; PLAYS-DESIGN §2.7 rule 11): the craft words a script uses ---- */

  /** The file's words joined to their books; a row whose book is missing is never shown. */
  function readWords(json) {
    const books = new Map(((json && json.books) || []).map(b => [b.key, b]));
    return ((json && json.words) || []).filter(w => books.has(w.book)).map(w => ({ ...w, book: books.get(w.book) }));
  }
  const plainText = (s) => String(s || '').replace(/_/g, '').replace(/\s+/g, ' ').trim();
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /** A form standing alone; with `opens`, only at the start of a direction or after punctuation. */
  const wordRE = (w) => {
    const forms = w.forms.map(reEsc).join('|');
    const lead = w.opens ? '(?:^|[(\\[{,;:.?!—–]|(?<![\\p{L}\\p{N}])-)\\s*' : '(?<![\\p{L}\\p{N}]|[\\p{L}\\p{N}]-)';
    return new RegExp(`${lead}(?:${forms})(?![\\p{L}\\p{N}]|-[\\p{L}\\p{N}])`, 'iu');
  };
  /** The listed words this script prints in a direction, a sound or mic piece, or a speaker's name, in the list's order. */
  function wordsIn(words, script) {
    const cues = [], names = new Set();
    for (const line of (script && script.lines) || []) {
      if (line.kind !== 'speech') { cues.push(plainText(line.source || line.text)); continue; }
      if (line.role) names.add(plainText(line.role));
      for (const piece of line.parts || []) {
        const key = Object.keys(piece)[0];
        if (key !== 'say') cues.push(plainText(piece[key]));
      }
    }
    return (words || []).filter(w => {
      if (w.kinds && !w.kinds.includes(script.kind)) return false;
      const re = wordRE(w);
      return cues.some(t => re.test(t)) || (!w.opens && [...names].some(t => re.test(t)));
    });
  }
  /** The used word a selection is (its end punctuation ignored), or null. */
  function wordFor(used, selection) {
    const s = plainText(selection).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
    return (used || []).find(w => w.forms.includes(s)) || null;
  }
  /** "Noah Porter (ed.), Webster’s International Dictionary, 1898, p. 524". */
  const wordCitation = (w) => `${w.book.author}, ${w.book.title}, ${w.book.year}, p. ${w.page}`;

  return { readWords, wordsIn, wordFor, wordCitation, spoken, word, textWords, phonemeWordStarts, kokoroWords, phonemeWordCount, ALONG_SPEEDS, alongSpeed, speedLabel, savedSpeed, saveSpeed, alongLine, alongLineAt, dramaPlan, dramaListen, alongFollow, landingPage, alongPanel, closeTo, myLineStep, SIZES, DEFAULT_SIZE, SPACING, LAYOUTS, SPREAD_MIN, GUTTER_MIN_EM, normalizePrefs, perSpread, pageAt, pageContaining, pageCount, lineAtPage,
           spreadStart, turn, swipeTurn, tapZone, keyTurn, pageLabel, remember, runsOf, drawnRuns, spaceBetween, isVerse, layoutOf, verseRows, cueTail };
})();
