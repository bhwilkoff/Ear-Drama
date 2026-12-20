/**
 * A script from a Word, OpenDocument, RTF or web-page file (PLAYS-DESIGN §13 item 2) against the SHIPPED
 * js/script-import.js: tiny real .docx and .odt files built here byte by byte (a stored ZIP and a
 * deflated one), an .rtf, an .html; each must read back as the lines of the script, and a mutant of the
 * reader for each rule must fail the suite.
 *   node js/script-import.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, 'script-import.js'), 'utf8');
const load = (source) => vm.runInNewContext(`${source.replace(/if \(typeof module[\s\S]*$/, '')}\nScriptImport;`, { TextDecoder, DecompressionStream, Blob, Uint8Array, Number, Math, String, Map, Set, Promise });

const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const le = (n, w) => { const o = []; for (let i = 0; i < w; i++) o.push((n >>> (8 * i)) & 0xff); return o; };
async function deflate(bytes) {
  const r = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(r).arrayBuffer());
}
/** A ZIP of `files` (name to string), each stored or deflated. */
async function zip(files, deflated) {
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = enc.encode(text);
    const data = deflated ? await deflate(raw) : raw;
    const nm = enc.encode(name);
    const method = deflated ? 8 : 0;
    const local = Uint8Array.from([...le(0x04034b50, 4), ...le(20, 2), ...le(0, 2), ...le(method, 2), ...le(0, 4), ...le(crc32(raw), 4), ...le(data.length, 4), ...le(raw.length, 4), ...le(nm.length, 2), ...le(0, 2), ...nm]);
    central.push(Uint8Array.from([...le(0x02014b50, 4), ...le(20, 2), ...le(20, 2), ...le(0, 2), ...le(method, 2), ...le(0, 4), ...le(crc32(raw), 4), ...le(data.length, 4), ...le(raw.length, 4), ...le(nm.length, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(at, 4), ...nm]));
    chunks.push(local, data);
    at += local.length + data.length;
  }
  const cd = central.reduce((n, c) => n + c.length, 0);
  const end = Uint8Array.from([...le(0x06054b50, 4), ...le(0, 2), ...le(0, 2), ...le(central.length, 2), ...le(central.length, 2), ...le(cd, 4), ...le(at, 4), ...le(0, 2)]);
  const all = [...chunks, ...central, end];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let p = 0;
  for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}

const W = (body) => `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${body}</w:body></w:document>`;
const P = (...runs) => `<w:p><w:pPr><w:rPr><w:b/></w:rPr></w:pPr>${runs.join('')}</w:p>`;
const R = (t) => `<w:r><w:rPr><w:b/><w:i/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`;
const DOCX_BODY = W([
  P(R('ANNA'), '<w:r><w:tab/></w:r>', R('Who is there &amp; why?')),
  P('<w:r><w:rPr><w:i/></w:rPr><w:t>(A knock.)</w:t></w:r>'),
  P(),
  P(R('BEN: Only me.'), '<w:r><w:br/></w:r>', R('Let me in.'), '<w:r><w:instrText>PAGE</w:instrText></w:r>', '<w:del><w:r><w:delText>gone</w:delText></w:r></w:del>',
    '<mc:AlternateContent><mc:Choice><w:r><w:t>box</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>box</w:t></w:r></mc:Fallback></mc:AlternateContent>'),
  '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>CAL</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hello</w:t></w:r></w:p><w:p><w:r><w:t>there.</w:t></w:r></w:p></w:tc></w:tr>'
  + '<w:tr><w:tc><w:p><w:r><w:t>DOT</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hi.</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
  P(R('Caf&#233; ')),
].join(''));
const DOCX_WANT = 'ANNA\tWho is there & why?\n(A knock.)\n\nBEN: Only me.\nLet me in.box\nCAL\tHello there.\nDOT\tHi.\nCafé';
const DOCX_FILES = { '[Content_Types].xml': '<Types/>', 'word/document.xml': DOCX_BODY, 'word/comments.xml': '<w:comments><w:comment><w:p><w:r><w:t>NOTE</w:t></w:r></w:p></w:comment></w:comments>', 'word/header1.xml': '<w:hdr><w:p><w:r><w:t>HEAD</w:t></w:r></w:p></w:hdr>', 'word/footnotes.xml': '<w:footnotes><w:p><w:r><w:t>FOOT</w:t></w:r></w:p></w:footnotes>' };

const ODT = `<?xml version="1.0"?><office:document-content><office:automatic-styles><style:style>STYLE</style:style></office:automatic-styles><office:body><office:text>
  <text:h text:outline-level="1">THE PLAY</text:h>
  <text:p text:style-name="P1">ANNA<text:tab/>Who  is <text:span text:style-name="B">there</text:span>?<text:line-break/>Say it<text:s text:c="3"/>again.<office:annotation><text:p>COMMENT</text:p></office:annotation><text:note><text:note-body><text:p>FOOTNOTE</text:p></text:note-body></text:note></text:p>
  <text:p/>
  <table:table><table:table-row><table:table-cell><text:p>BEN</text:p></table:table-cell><table:table-cell><text:p>Only me.</text:p></table:table-cell></table:table-row></table:table>
  <text:p>Caf&#xe9; &amp; co</text:p></office:text></office:body></office:document-content>`;
const ODT_WANT = 'THE PLAY\nANNA\tWho is there?\nSay it   again.\n\nBEN\tOnly me.\nCafé & co';

const U = '\\' + 'u';
const RTF = String.raw`{\rtf1\ansi\ansicpg1252\deff0{\fonttbl{\f0 Arial;}}{\colortbl;\red0\green0\blue0;}{\stylesheet{\s0 Normal;}}{\info{\title SECRET}}{\*\generator Word;}\pard\b ANNA\b0\tab Who is there?\par (A knock.)\par\par BEN\tab Caf\'e9 ${U}8212? and ${U}-10179?${U}-8976?\uc0${U}233 x\line Next\par {\pict\wmetafile8 deadbeef}{\header HEADTEXT}\trowd\intbl A\cell B\cell\row\pard Last \{ok\} \\ done\par}`;
const RTF_WANT = 'ANNA\tWho is there?\n(A knock.)\n\nBEN\tCafé — and 📰éx\nNext\nA\tB\nLast {ok} \\ done';

const HTML = `<!DOCTYPE html><html><head><title>TITLE</title></head><body><style>p{color:red}</style><script>var x = "<p>no</p>";</script>
<h1>THE PLAY</h1>
<p><b>ANNA:</b> Who is there?</p>
<p><br></p>
<p>(A knock.)<br>BEN: Only&nbsp;me &amp; you.</p>
<table><tr><td>CAL</td><td>Hello</td></tr><tr><td>DOT</td><td>Hi.</td></tr></table>
<pre>kept
rows</pre><div>Caf&eacute; &#233; &#xE9;</div></body></html>`;
const HTML_WANT = 'THE PLAY\nANNA: Who is there?\n\n(A knock.)\nBEN: Only me & you.\nCAL\tHello\nDOT\tHi.\nkept\nrows\nCafé é é';

let passes = 0, failures = 0;
const fails = [];
const eq = (got, want, name) => { if (got === want) passes++; else { failures++; fails.push(`${name}\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`); } };
const ok = (c, name) => eq(!!c, true, name);

async function suite(SI) {
  const text = async (bytes, name) => (await SI.read(bytes, name, (b) => ({ text: new TextDecoder().decode(b) })));
  for (const deflated of [false, true]) {
    const tag = deflated ? 'deflated' : 'stored';
    const docx = await zip(DOCX_FILES, deflated);
    eq((await text(docx, 'play.docx')).text, DOCX_WANT, `docx ${tag}: the paragraphs, tabs, breaks, tables; no comments, header, footnote, bold or deleted text`);
    const odt = await zip({ mimetype: 'application/vnd.oasis.opendocument.text', 'content.xml': ODT, 'meta.xml': '<m>META</m>' }, deflated);
    eq((await text(odt, 'play.odt')).text, ODT_WANT, `odt ${tag}: paragraphs, breaks, spaces, cells; no comment, note or styles`);
  }
  eq((await text(Buffer.from(RTF, 'latin1'), 'play.rtf')).text, RTF_WANT.replace(/é/g, 'é'), 'rtf: par, line, tab, hex and unicode escapes, the groups to skip, a table row');
  eq((await text(Buffer.from(HTML), 'play.html')).text, HTML_WANT, 'html: block elements are lines, scripts and styles are not read, a row is cells between tabs');
  eq((await text(Buffer.from('<p>ANNA: Hi.</p>'), 'notes.txt')).text, '<p>ANNA: Hi.</p>', 'a .txt without a doctype is text as it is');
  eq((await text(Buffer.from('<!doctype html><p>ANNA: Hi.</p>'), 'notes.txt')).text, 'ANNA: Hi.', 'a page with a doctype is read as a page whatever its name');
  eq((await text(Buffer.from('ANNA: Hi.\nBEN: Yo.\n'), 'play.txt')).text, 'ANNA: Hi.\nBEN: Yo.\n', 'plain text goes to the text reader as it was');
  eq((await text(Buffer.from('%PDF-1.4\n'), 'x.pdf')).refusal, 'pdf', 'a PDF is named, by its bytes');
  eq((await text(Buffer.from('plain'), 'x.pdf')).refusal, undefined, 'a PDF by name alone is not guessed');
  eq((await text(await zip({ 'a.txt': 'x' }), 'x.docx')).refusal, 'unreadable', 'a ZIP that is not a document is refused');
  const broken = await zip(DOCX_FILES, true);
  eq((await text(broken.subarray(0, broken.length - 30), 'x.docx')).refusal, 'unreadable', 'a ZIP cut short is refused');
  const lie = Uint8Array.from(broken);
  const at = Buffer.from(lie).indexOf(Buffer.from('word/document.xml')) + 17;
  for (let i = at; i < at + 40; i++) lie[i] ^= 0xff;
  eq((await text(lie, 'x.docx')).refusal, 'unreadable', 'a deflate stream that is not one is refused');
  eq((await text(await zip({ 'word/document.xml': W('<w:p/>') }), 'x.docx')).refusal, 'empty', 'a document with no words is refused');
  eq((await text(new Uint8Array(5 * 1024 * 1024 + 1), 'x.docx')).refusal, 'too_big', 'a file over 5 MB is refused before it is read');
  eq(SI.fromHtml('<p>a</p>\n  <p>b</p>'), 'a\nb', 'whitespace between blocks makes no line');
  eq(SI.fromWordXml(W('<w:p><w:r><w:t>x</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:tbl><w:tr><w:tc><w:p><w:r><w:t>in</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:tc><w:tc><w:p><w:r><w:t>out</w:t></w:r></w:p></w:tc></w:tr></w:tbl>')), 'x\nin\tout', 'a table inside a cell stays in it');
  ok((await SI.kindOf(await zip(DOCX_FILES), 'a.zip')) === 'docx', 'a Word file is known by what is in it, not its name');
}

const MUTANTS = [
  ['docx tabs lost', (s) => s.replace("n === 'w:tab' || n === 'w:ptab'", "n === 'w:ptab'")],
  ['docx breaks lost', (s) => s.replace("n === 'w:br' || n === 'w:cr'", "n === 'w:cr'")],
  ['docx paragraph does not end a line', (s) => s.replace("else if (n === 'w:p') b.eol();", "else if (n === 'w:pp') b.eol();")],
  ['docx cells not joined by a tab', (s) => s.replace('out += `${cell.trim()}\\t`', 'out += `${cell.trim()} `')],
  ['docx deleted text kept', (s) => s.replace("if (n === 'w:t') inText = true;", "if (n === 'w:t' || n === 'w:deltext') inText = true;")],
  ['docx fallback copy kept', (s) => s.replace("'mc:fallback', ", '')],
  ['docx instructions read as text', (s) => s.replace("'w:instrtext', ", '').replace("if (n === 'w:t') inText = true;", "if (n === 'w:t' || n === 'w:instrtext') inText = true;")],
  ['odt notes kept', (s) => s.replace("'text:note', ", '')],
  ['odt comments kept', (s) => s.replace("'office:annotation', ", '')],
  ['odt spaces lost', (s) => s.replace("' '.repeat(Math.min(200, Number(a['text:c']) || 1))", "''")],
  ['odt whitespace not collapsed', (s) => s.replace(".replace(/[ \\t\\r\\n]+/g, ' ')", '')],
  ['rtf font table read', (s) => s.replace("'fonttbl', ", '')],
  ['rtf info read', (s) => s.replace("'info', ", '')],
  ['rtf hex escapes dropped', (s) => s.replace('if (!skip && !Number.isNaN(byte)) bytes.push(byte);', '')],
  ['rtf unicode fallback char kept', (s) => s.replace('drop = uc;', 'drop = 0;')],
  ['rtf unicode escape dropped', (s) => s.replace("else if (word === 'u') {", "else if (word === 'u') { if (arg) break; ")],
  ['rtf par lost', (s) => s.replace("word === 'par' || ", '').replace("par: '\\n', ", '')],
  ['html script read', (s) => s.replace("'script', ", '')],
  ['html entities not read', (s) => s.replace('const s = raw ? t : unescape(t);', 'const s = t;')],
  ['html blocks run together', (s) => s.split('else if (HTML_BLOCK.has(n))').join("else if (n === 'pre')")],
  ['zip deflate not inflated', (s) => s.replace("if (entry.method !== 8 ||", "if (true ||")],
  ['zip central directory offset wrong', (s) => s.replace('at: u32(b, p + 42)', 'at: u32(b, p + 42) + 1')],
  ['5 MB not refused', (s) => s.replace('if (b.length > MAX_FILE)', 'if (false)')],
  ['pdf read as text', (s) => s.replace("if (kind === 'pdf') return { refusal: 'pdf' };", '')],
];

(async () => {
  await suite(load(SOURCE));
  const clean = failures;
  if (clean) { console.log(fails.join('\n')); }
  let missed = 0;
  for (const [name, mutate] of MUTANTS) {
    const mutated = mutate(SOURCE);
    if (mutated === SOURCE) { console.log(`FAIL mutant "${name}" does not change the source`); missed++; continue; }
    const before = failures;
    try { await suite(load(mutated)); } catch { failures++; }
    if (failures === before) { console.log(`FAIL mutant "${name}" passes the suite`); missed++; }
  }
  const total = failures - clean;
  console.log(`script-import: ${passes} checks, ${clean} failures, ${MUTANTS.length - missed}/${MUTANTS.length} mutants caught`);
  process.exit(clean || missed ? 1 : 0);
})();
