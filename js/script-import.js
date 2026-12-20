/**
 * A script from a Word, OpenDocument, RTF or web-page file (PLAYS-DESIGN §13 item 2, WEB-DESIGN §4.21).
 * Each reader answers the file's words as plain text, as the person would have pasted them: one
 * line to a paragraph, a table row to a line with its cells between tabs. Bold and italic, comments,
 * headers, footnotes and pictures are left out. A PDF is named and refused: a browser has no
 * text extraction of its own.
 *
 * The ZIP is read here (central directory, stored or deflated) and inflated by the browser's own
 * DecompressionStream; the markup is read by one small tokenizer, so nothing is fetched or run.
 */
const ScriptImport = (() => {
  'use strict';

  const MAX_FILE = 5 * 1024 * 1024;
  const MAX_INFLATED = 32 * 1024 * 1024;

  const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…',
    lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', copy: '©', eacute: 'é', egrave: 'è', agrave: 'à', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', uuml: 'ü', ouml: 'ö', auml: 'ä', ccedil: 'ç', ntilde: 'ñ', middot: '·', bull: '•' };
  function unescape(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
      }
      const v = ENTITY[e.toLowerCase()];
      return v === undefined ? m : v;
    });
  }

  /** Calls `open(name, attrs, selfClosing)`, `close(name)` and `text(raw)` in document order. Names are lowercased. */
  function scan(src, { open, close, text }) {
    const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[!?][^>]*>|<(\/?)([a-zA-Z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
    let at = 0;
    let m;
    while ((m = re.exec(src))) {
      if (m.index > at) text(src.slice(at, m.index));
      at = re.lastIndex;
      if (m[1] !== undefined) { text(m[1], true); continue; }
      if (!m[3]) continue;
      const name = m[3].toLowerCase();
      if (m[2]) { close(name); continue; }
      const attrs = {};
      const rest = m[4];
      for (const a of rest.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = unescape(a[2] !== undefined ? a[2] : a[3]);
      const self = /\/\s*$/.test(rest);
      open(name, attrs, self);
      if (self) close(name);
    }
    if (at < src.length) text(src.slice(at));
  }

  /** The text so far, with a table cell's words held back until the cell closes. */
  function builder() {
    let out = '';
    let cell = null;
    let depth = 0;
    return {
      add(t) { if (cell !== null) cell += t; else out += t; },
      eol() { if (cell !== null) cell += ' '; else out += '\n'; },
      atLine() { return cell === null && (!out || out.endsWith('\n')); },
      soft() { if (cell === null && out && !out.endsWith('\n')) out += '\n'; },
      cellOpen() { if (depth++ === 0) cell = ''; },
      cellClose() { if (depth > 0 && --depth === 0) { out += `${cell.trim()}\t`; cell = null; } },
      rowClose() { if (depth === 0) out = `${out.replace(/\t$/, '')}${out.endsWith('\n') ? '' : '\n'}`; },
      done() {
        return out.replace(/\r\n?/g, '\n').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/^﻿/, '').replace(/\n{4,}/g, '\n\n\n').trim();
      },
    };
  }

  /** Keeps a subtree out: `skipping()` is true from an open of one of `names` to its matching close. */
  function skipper(names) {
    let name = null;
    let depth = 0;
    return {
      open(n) { if (name === null) { if (names.has(n)) { name = n; depth = 1; return true; } return false; } if (n === name) depth += 1; return true; },
      close(n) { if (name === null) return false; if (n === name && --depth === 0) name = null; return true; },
      active: () => name !== null,
    };
  }

  /** word/document.xml: paragraphs, line breaks, tabs, runs; a table is lines of cells between tabs. */
  function fromWordXml(xml) {
    const b = builder();
    const skip = skipper(new Set(['w:rpr', 'w:ppr', 'w:instrtext', 'mc:fallback', 'w:commentreference']));
    let inText = false;
    scan(xml, {
      open(n, a) {
        if (skip.open(n)) return;
        if (n === 'w:t') inText = true;
        else if (n === 'w:tab' || n === 'w:ptab') b.add('\t');
        else if (n === 'w:br' || n === 'w:cr') b.eol();
        else if (n === 'w:nobreakhyphen') b.add('-');
        else if (n === 'w:tc') b.cellOpen();
      },
      close(n) {
        if (skip.close(n)) return;
        if (n === 'w:t') inText = false;
        else if (n === 'w:p') b.eol();
        else if (n === 'w:tc') b.cellClose();
        else if (n === 'w:tr') b.rowClose();
      },
      text(t) { if (inText && !skip.active()) b.add(unescape(t)); },
    });
    return b.done();
  }

  /** content.xml: paragraphs and headings, breaks, tabs, runs of spaces; comments and notes left out. */
  function fromOdfXml(xml) {
    const b = builder();
    const skip = skipper(new Set(['office:annotation', 'text:note', 'text:tracked-changes', 'office:automatic-styles', 'office:font-face-decls', 'office:scripts', 'office:settings']));
    let para = 0;
    scan(xml, {
      open(n, a) {
        if (skip.open(n)) return;
        if (n === 'text:p' || n === 'text:h') para += 1;
        else if (n === 'text:line-break') b.eol();
        else if (n === 'text:tab') b.add('\t');
        else if (n === 'text:s') b.add(' '.repeat(Math.min(200, Number(a['text:c']) || 1)));
        else if (n === 'table:table-cell' || n === 'table:covered-table-cell') b.cellOpen();
      },
      close(n) {
        if (skip.close(n)) return;
        if (n === 'text:p' || n === 'text:h') { para = Math.max(0, para - 1); b.eol(); } else if (n === 'table:table-cell' || n === 'table:covered-table-cell') b.cellClose();
        else if (n === 'table:table-row') b.rowClose();
      },
      text(t) { if (para && !skip.active()) b.add(unescape(t).replace(/[ \t\r\n]+/g, ' ')); },
    });
    return b.done();
  }

  const HTML_SKIP = new Set(['head', 'script', 'style', 'noscript', 'template', 'title', 'svg']);
  const HTML_BLOCK = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'blockquote', 'section', 'article', 'header', 'footer',
    'pre', 'table', 'tbody', 'thead', 'tfoot', 'dl', 'dt', 'dd', 'hr', 'center', 'figure', 'main', 'form']);
  /** A page's body: block elements become lines, `<br>` a line, a table row a line of cells between tabs. */
  function fromHtml(src) {
    const b = builder();
    const skip = skipper(HTML_SKIP);
    let pre = 0;
    scan(src, {
      open(n) {
        if (skip.open(n)) return;
        if (n === 'br') b.eol();
        else if (n === 'td' || n === 'th') b.cellOpen();
        else if (n === 'tr') b.soft();
        else if (HTML_BLOCK.has(n)) { b.soft(); if (n === 'pre') pre += 1; }
      },
      close(n) {
        if (skip.close(n)) return;
        if (n === 'td' || n === 'th') b.cellClose();
        else if (n === 'tr') b.rowClose();
        else if (HTML_BLOCK.has(n)) { b.soft(); if (n === 'pre') pre = Math.max(0, pre - 1); }
      },
      text(t, raw) {
        if (skip.active()) return;
        const s = raw ? t : unescape(t);
        const t2 = pre ? s : s.replace(/[ \t\r\n\f]+/g, ' ');
        if (t2 !== ' ' || !b.atLine()) b.add(t2);
      },
    });
    return b.done().replace(/^ +| +$/gm, '');
  }

  /* ---- RTF ---- */

  const RTF_SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'header', 'headerl', 'headerr', 'headerf', 'footer', 'footerl', 'footerr', 'footerf',
    'footnote', 'annotation', 'listtable', 'listoverridetable', 'revtbl', 'rsidtbl', 'generator', 'themedata', 'colorschememapping', 'latentstyles', 'datastore',
    'fldinst', 'xmlnstbl', 'private', 'bkmkstart', 'bkmkend', 'object', 'shpinst', 'nonshppict', 'filetbl', 'listtext', 'pnseclvl', 'atnid', 'atnauthor']);
  const RTF_CHAR = { par: '\n', line: '\n', tab: '\t', cell: '\t', emdash: '—', endash: '–', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”',
    bullet: '•', emspace: ' ', enspace: ' ', qmspace: ' ', page: '\n', sect: '\n' };
  const CODEPAGE = { 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5', 65001: 'utf-8' };
  function rtfDecoder(cp) {
    for (const label of [CODEPAGE[cp], `windows-${cp}`, 'windows-1252']) {
      try { if (label) return new TextDecoder(label); } catch { /* the next label */ }
    }
    return new TextDecoder('windows-1252');
  }
  function fromRtf(src) {
    const b = builder();
    const dec = rtfDecoder(Number((/\\ansicpg(\d+)/.exec(src) || [])[1]) || 1252);
    const stack = [];
    let skip = 0;
    let uc = 1;
    let drop = 0;
    let bytes = [];
    const flush = () => { if (bytes.length) { b.add(dec.decode(Uint8Array.from(bytes))); bytes = []; } };
    const out = (t) => { if (!skip) { flush(); b.add(t); } };
    for (let i = 0; i < src.length;) {
      const c = src[i];
      if (c === '{') { stack.push([skip, uc]); i += 1; if (skip) skip += 1; continue; }
      if (c === '}') { const top = stack.pop(); if (top) { skip = top[0]; uc = top[1]; } i += 1; continue; }
      if (c === '\r' || c === '\n') { i += 1; continue; }
      if (c !== '\\') {
        if (drop > 0) drop -= 1; else if (!skip) out(c);
        i += 1;
        continue;
      }
      const n = src[i + 1];
      if (n === undefined) break;
      if (n === "'") {
        const byte = parseInt(src.slice(i + 2, i + 4), 16);
        i += 4;
        if (drop > 0) { drop -= 1; continue; }
        if (!skip && !Number.isNaN(byte)) bytes.push(byte);
        continue;
      }
      if (!/[a-zA-Z]/.test(n)) {
        i += 2;
        if (n === '*') { if (!skip) skip = 1; continue; }
        if (n === '~') out(' ');
        else if (n === '_') out('-');
        else if (n === '\\' || n === '{' || n === '}') out(n);
        else if (n === '\n' || n === '\r') out('\n');
        continue;
      }
      const w = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(src.slice(i, i + 40));
      i += w[0].length;
      const word = w[1];
      const arg = w[2] === undefined ? null : Number(w[2]);
      if (RTF_SKIP.has(word)) { if (!skip) skip = 1; continue; }
      if (skip) continue;
      if (word === 'uc') uc = arg === null ? 1 : arg;
      else if (word === 'u') { out(String.fromCharCode(arg < 0 ? arg + 65536 : arg)); drop = uc; } else if (word === 'row') { flush(); b.rowClose(); } else if (word === 'par' || word === 'line' || word === 'page' || word === 'sect') { flush(); b.eol(); } else if (word === 'cell') { flush(); b.add('\t'); } else if (RTF_CHAR[word] !== undefined) out(RTF_CHAR[word]);
      else if (word === 'bin' && arg) i += arg;
    }
    flush();
    return b.done().replace(/\t+\n/g, '\n');
  }

  /* ---- ZIP ---- */

  const u16 = (v, p) => v[p] | (v[p + 1] << 8);
  const u32 = (v, p) => (v[p] | (v[p + 1] << 8) | (v[p + 2] << 16) | (v[p + 3] << 24)) >>> 0;
  /** `Map` of name to `{ method, size, packed, at }` for every file in a ZIP, or null when these bytes are not one. */
  function zipEntries(b) {
    let e = -1;
    for (let p = b.length - 22; p >= Math.max(0, b.length - 22 - 65535); p--) if (u32(b, p) === 0x06054b50) { e = p; break; }
    if (e < 0) return null;
    const count = u16(b, e + 10);
    let p = u32(b, e + 16);
    const out = new Map();
    for (let i = 0; i < count; i++) {
      if (p + 46 > b.length || u32(b, p) !== 0x02014b50) return null;
      const nameLen = u16(b, p + 28);
      const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nameLen));
      out.set(name, { method: u16(b, p + 10), packed: u32(b, p + 20), size: u32(b, p + 24), at: u32(b, p + 42) });
      p += 46 + nameLen + u16(b, p + 30) + u16(b, p + 32);
    }
    return out;
  }
  /** One entry's bytes; stored or deflated; null when it cannot be read or inflates past the bound. */
  async function zipRead(b, entry) {
    const p = entry.at;
    if (p + 30 > b.length || u32(b, p) !== 0x04034b50) return null;
    const start = p + 30 + u16(b, p + 26) + u16(b, p + 28);
    const data = b.subarray(start, start + entry.packed);
    if (data.length !== entry.packed || entry.size > MAX_INFLATED) return null;
    if (entry.method === 0) return data;
    if (entry.method !== 8 || typeof DecompressionStream === 'undefined') return null;
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > MAX_INFLATED) { reader.cancel().catch(() => {}); return null; }
      parts.push(value);
    }
    const all = new Uint8Array(n);
    let at = 0;
    for (const v of parts) { all.set(v, at); at += v.length; }
    return all;
  }

  const utf8 = (b) => new TextDecoder('utf-8').decode(b);
  const starts = (b, ...x) => x.every((v, i) => b[i] === v);
  const ext = (name) => (/\.([a-z0-9]+)$/i.exec(name || '') || [])[1]?.toLowerCase() || '';

  /** 'docx' | 'odt' | 'rtf' | 'pdf' | 'html' | 'text' | 'zip' (a ZIP that is neither), from the bytes first and the name after. */
  async function kindOf(b, name) {
    if (starts(b, 0x25, 0x50, 0x44, 0x46)) return 'pdf';
    if (starts(b, 0x7b, 0x5c, 0x72, 0x74, 0x66)) return 'rtf';
    if (starts(b, 0x50, 0x4b, 3, 4)) {
      const z = zipEntries(b);
      if (z && z.has('word/document.xml')) return 'docx';
      if (z && z.has('content.xml')) return 'odt';
      return 'zip';
    }
    const x = ext(name);
    if (x === 'html' || x === 'htm' || x === 'xhtml') return 'html';
    if (/^\s*<(!doctype html|html)\b/i.test(utf8(b.subarray(0, 512)))) return 'html';
    return 'text';
  }

  /**
   * `{ text }` or `{ refusal }`: 'too_big' (over 5 MB), 'pdf', 'unreadable', 'empty', or what `decodeText` says for plain text
   * ('too_long', 'not_text'). `decodeText(bytes)` is the app's own reader of a plain text file.
   */
  async function read(input, name, decodeText) {
    const b = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (b.length > MAX_FILE) return { refusal: 'too_big' };
    const kind = await kindOf(b, name);
    if (kind === 'pdf') return { refusal: 'pdf' };
    if (kind === 'zip') return { refusal: 'unreadable' };
    let text;
    try {
      if (kind === 'docx' || kind === 'odt') {
        const z = zipEntries(b);
        const part = await zipRead(b, z.get(kind === 'docx' ? 'word/document.xml' : 'content.xml'));
        if (!part) return { refusal: 'unreadable' };
        text = (kind === 'docx' ? fromWordXml : fromOdfXml)(utf8(part));
      } else if (kind === 'rtf') text = fromRtf(new TextDecoder('windows-1252').decode(b));
      else if (kind === 'html') {
        const got = decodeText ? decodeText(b) : { text: utf8(b) };
        if (got.refusal) return got;
        text = fromHtml(got.text);
      } else return decodeText ? decodeText(b) : { text: utf8(b) };
    } catch { return { refusal: 'unreadable' }; }
    return text.trim() ? { text } : { refusal: 'empty' };
  }

  return { read, kindOf, fromWordXml, fromOdfXml, fromRtf, fromHtml, zipEntries, zipRead, MAX_FILE };
})();

if (typeof module !== 'undefined') module.exports = ScriptImport;
