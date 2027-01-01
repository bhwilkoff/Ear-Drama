/**
 * A script on paper (PLAYS-DESIGN §2.17, bible B24): a radio script in a monospaced face, 72 columns by 46 rows,
 * so a page breaks in the same place on every platform and prints alike on A4 and Letter. No DOM; the mirrors are
 * apple/Core/Plays/PrintPages.swift and plays/PrintPages.kt, held to catalog/tests/golden/print_pages.json.
 *
 * Every word is the script's (§8 rule 2). The page adds only its layout's punctuation: the colon after a name,
 * and a direction's parentheses.
 */
const PrintCore = (() => {
  'use strict';
  const WIDTH = 72;
  const HEIGHT = 46;
  /** The number's column: four digits and a space. */
  const GUTTER = 5;

  const length = (s) => [...s].length;
  const words = (s) => String(s || '').split(/[ \t\r\n]+/).filter(Boolean);

  /** Greedy wrap: the first row holds `first` characters, the rest `rest`; a longer word is cut. */
  function wrap(text, first, rest) {
    const out = [];
    let row = '';
    const room = () => (out.length ? rest : first);
    for (let word of words(text)) {
      if (row && length(row) + 1 + length(word) <= room()) { row += ` ${word}`; continue; }
      if (row) { out.push(row); row = ''; }
      while (length(word) > room()) {
        const chars = [...word];
        const n = room();
        out.push(chars.slice(0, n).join(''));
        word = chars.slice(n).join('');
      }
      row = word;
    }
    if (row) out.push(row);
    return out;
  }

  const bracketed = (s) => /^\s*[(\[]/.test(s) && /[)\]][.,;:!?]*\s*$/.test(s);

  /** A layout row's words: a printed direction inside a speech in parentheses. */
  function rowText(row, speech) {
    let out = '';
    row.runs.forEach((r, i) => {
      const prev = row.runs[i - 1];
      if (prev && r.piece !== prev.piece && ReaderCore.spaceBetween(prev.text, r.text)) out += ' ';
      if (!speech || row.cue || r.said) { out += r.text; return; }
      const whole = row.runs.filter(x => x.piece === r.piece && !x.said).map(x => x.text).join('');
      const open = (!prev || prev.piece !== r.piece) && !/^\s*[(\[]/.test(whole);
      const next = row.runs[i + 1];
      const close = (!next || next.piece !== r.piece) && !/[)\]][.,;:!?]*\s*$/.test(whole);
      out += `${open ? '(' : ''}${r.text}${close ? ')' : ''}`;
    });
    return words(out).join(' ');
  }

  /** The script a scene was cut from, so a line's number is its place in the whole script. */
  const wholeOf = (script) => (script && script.whole) || script;

  const rolesOf = (script) => (script.roles || []).map(r => r.name).filter(Boolean);
  const layout = (script, line) => ReaderCore.layoutOf(line, rolesOf(script), { emphasis: script.kind !== 'own' });
  /** The parts that speak a line: more than one where the print ran a second speaker in. */
  const speakersOf = (script, line) => (line.kind === 'speech' && Array.isArray(line.parts)
    ? layout(script, line).speeches.map(s => `role:${s.role}`)
    : [PlaysCore.linePart(line)]);

  /** One script line as rows `{ n, speaker, text, kind, half }`; kind is say, cue, direction, or heading. */
  function lineRows(script, line, n, isHeading) {
    const row = (kind, text, extra = {}) => ({ n: null, speaker: null, text, kind, ...extra });
    let out = [];
    if (isHeading) out = [row('heading', words(String(line.source || '').replace(/_/g, '')).join(' '))];
    else if (line.kind === 'speech' && Array.isArray(line.parts)) {
      for (const sp of layout(script, line).speeches) {
        const name = String(sp.name ? sp.name.text : sp.role).toUpperCase();
        let named = !name;
        for (const r of sp.rows) {
          const text = rowText(r, true);
          if (r.cue) {
            if (!named) { out.push(row('say', '', { speaker: name })); named = true; }
            out.push(row('cue', text));
          } else {
            out.push(row('say', text, { ...(named ? {} : { speaker: name }), ...(r.indent ? { half: true } : {}) }));
            named = true;
          }
        }
        if (!named) out.push(row('say', '', { speaker: name }));
      }
    } else {
      const text = rowText(layout(script, line).rows[0] || { runs: [] }, false);
      out = line.kind === 'direction'
        ? [row('direction', bracketed(text) || !text ? text : `(${text})`)]
        : [row('cue', text)];
    }
    if (out.length) out[0].n = n;
    return out;
  }

  /**
   * The script (or, with `part`, that part's sides: its lines, each with the line before it) as blocks in reading
   * order, `{ index, rows, lead, heading }`; a heading the parser set aside is its own block with no number.
   */
  function blocks(script, part = null) {
    const whole = wholeOf(script);
    const offset = Math.max(0, whole.lines.findIndex(l => l.id === (script.lines[0] || {}).id));
    const heads = new Set();
    const before = new Map();
    for (const s of PlaysCore.sectionsOf(script)) {
      if (s.isLine) heads.add(s.line);
      else (before.get(s.line) || before.set(s.line, []).get(s.line)).push(s.title);
    }
    const mine = new Set();
    if (part) script.lines.forEach((l, i) => { if (speakersOf(script, l).includes(part)) mine.add(i); });
    const out = [];
    script.lines.forEach((line, i) => {
      const lead = !!part && !mine.has(i) && mine.has(i + 1);
      if (part && !mine.has(i) && !lead) return;
      if (!part) for (const title of before.get(line.id) || []) out.push({ index: null, heading: true, lead: false, rows: [{ n: null, speaker: null, text: words(title.replace(/_/g, '')).join(' '), kind: 'heading' }] });
      out.push({ index: i, heading: heads.has(line.id), lead, rows: lineRows(script, line, offset + i + 1, heads.has(line.id)) });
    });
    return out;
  }

  /** A block's printed rows: the number's column, then the words. */
  function print(block, width) {
    const body = width - GUTTER;
    const out = [];
    for (const r of block.rows) {
      let indent = 0, turn = 0, text = r.text;
      if (r.kind === 'say') {
        if (r.speaker) { text = `${r.speaker}:${r.text ? ` ${r.text}` : ''}`; turn = 4; }
        else { indent = r.half ? 6 : 4; turn = 2; }
      } else if (r.kind === 'direction') indent = 8;
      const first = body - indent;
      wrap(text, first, first - turn).forEach((line, i) => {
        const number = !out.length && r.n !== null ? String(r.n).padStart(4, ' ') + ' ' : ' '.repeat(GUTTER);
        out.push((number + ' '.repeat(indent + (i ? turn : 0)) + line).trimEnd());
      });
    }
    return out;
  }

  /** Blocks that stay together, where they fit a page: a heading with what follows, a line before with mine. */
  function units(list) {
    const out = [];
    let held = [];
    for (const b of list) {
      held.push(b);
      if (b.heading || b.lead) continue;
      out.push(held);
      held = [];
    }
    if (held.length) out.push(held);
    return out;
  }

  /** The first page's head: the title, the authors, and the parts (sides: the one), each with a cast name held here. */
  function header(script, part, cast, width) {
    const by = PlaysCore.authorLine(script);
    const ids = part ? [part] : PlaysCore.castParts(script).filter(x => PlaysCore.isSpeaking(x.id)).map(x => x.id);
    const named = ids.map((id) => {
      const person = String((cast || {})[id] || '').trim();
      return `${String(PlaysCore.partTitle(id)).toUpperCase()}${person ? ` (${person})` : ''}`;
    });
    const title = [...wrap(script.title, width, width), ...(by ? wrap(by, width, width) : [])];
    return [title, ...(named.length ? [named.flatMap(n => wrap(n, width, width - 4).map((l, i) => (i ? `    ${l}` : l)))] : [])];
  }

  function footer(title, page, count, width) {
    const at = `${page} of ${count}`;
    const room = width - length(at) - 2;
    const t = words(title).join(' ');
    const cut = length(t) > room ? `${[...t].slice(0, room - 1).join('')}\u2026` : t;
    return cut + ' '.repeat(width - length(at) - length(cut)) + at;
  }

  /**
   * The pages: `[{ lines: [String], foot }]`. `part` gives sides; `cast` is `{ partID: name }` as this device holds it.
   * A block moves whole to the next page; only one longer than a page is cut.
   */
  function printPages(script, { part = null, cast = null, width = WIDTH, height = HEIGHT } = {}) {
    const pages = [[]];
    const page = () => pages[pages.length - 1];
    const flush = () => { if (page().length) pages.push([]); };
    const place = (unit) => {
      const lines = unit.flatMap((b, i) => (i ? ['', ...b] : b));
      const gap = page().length ? 1 : 0;
      if (page().length + gap + lines.length <= height) { if (gap) page().push(''); page().push(...lines); return; }
      if (lines.length <= height) { flush(); page().push(...lines); return; }
      if (unit.length > 1) { for (const b of unit) place([b]); return; }
      for (let i = 0; i < lines.length; i += height) { flush(); page().push(...lines.slice(i, i + height)); }
    };
    for (const block of header(script, part, cast, width)) place([block]);
    for (const unit of units(blocks(script, part))) {
      const printed = unit.map(b => print(b, width)).filter(b => b.length);
      if (printed.length) place(printed);
    }
    return pages.map((lines, i) => ({ lines, foot: footer(script.title, i + 1, pages.length, width) }));
  }

  return { WIDTH, HEIGHT, wrap, blocks, printPages };
})();

if (typeof module !== 'undefined') module.exports = PrintCore;
