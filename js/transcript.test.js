/**
 * The words follow the voice (WEB-DESIGN §4.5a): the SHIPPED js/transcript.js against the shared golden
 * every platform runs.   node js/transcript.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert');

vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'transcript.js'), 'utf8'), { filename: 'transcript.js' });
const F = vm.runInThisContext('TranscriptFollow');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'catalog', 'tests', 'golden', 'transcript_follow.json'), 'utf8'));

let failures = 0;
const eq = (a, b, why) => assert.deepStrictEqual(a, b, why);
function test(name, fn) {
  try { fn(); } catch (e) { failures++; console.log(`FAIL ${name}\n${e.stack}`); }
}

// MEASURES (feature): the line lit while an episode plays is the line being said; a gap keeps it and a seek back moves it
// IF RED (2): hold the merge; the transcript would light the wrong words
// SEEN RED: js/transcript.js: `starts[i] <= ms` -> `starts[i] < ms`
test('The line lit is the line being said', () => {
  for (const c of G.line) eq(F.lineAt(G.starts_ms, c.ms), c.line, `${c.ms} ms, ${c.why}`);
});

// MEASURES (feature): on another copy of the broadcast the text stays still
// IF RED (2): hold the merge; words would be lit against a recording they were never read from
// SEEN RED: js/transcript.js: `a !== null && a === stemOf(playing, null)` -> `a !== null`
test('Only the copy the words were read from is followed', () => {
  for (const c of G.copy) eq(F.sameCopy(c.transcript, c.playing), c.follow, c.why);
});

// MEASURES (feature): a TV shows the line said and the one after it, and its reader lights the paragraph holding it
// IF RED (2): hold the merge; captions would show the wrong two lines
// SEEN RED: js/transcript.js: `[line, line + 1]` -> `[line - 1, line]`
test('A TV shows two lines, and follows by paragraph', () => {
  for (const c of G.caption) eq(F.caption(c.line, c.count), c.show, `caption at ${c.line}`);
  for (const c of G.paragraph) eq(F.paragraphOf(c.line), c.paragraph, `paragraph of ${c.line}`);
});

if (failures) { console.log(`${failures} failed`); process.exit(1); }
console.log('transcript follow: passed');
