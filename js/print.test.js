/**
 * A script on paper (PLAYS-DESIGN §2.17, B24): the SHIPPED js/print-core.js held to the pages every platform
 * must give (catalog/tests/golden/print_pages.json), and over a real script picked from the data.
 *   node js/print.test.js
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
for (const f of ['plays-core.js', 'reader-core.js', 'print-core.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f });
}
const P = vm.runInThisContext('PrintCore');
const C = vm.runInThisContext('PlaysCore');
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'tests', 'golden', 'print_pages.json'), 'utf8'));
const pages = (name) => {
  const c = golden.cases.find(x => x.name.startsWith(name));
  return [P.printPages(golden.scripts[c.script], c), c.pages];
};

// MEASURES (feature): where a printed page breaks: a speech is not split between two sheets, and a heading is not left at a foot
// IF RED (2): hold the merge; a reader turns the page in the middle of a line
// SEEN RED: js/print-core.js: `if (lines.length <= height) { flush();` -> `if (false) { flush();`
test('a speech moves whole to the next page', () => assert.deepEqual(...pages('page breaks')));

// MEASURES (feature): a part's sides give each of its lines with the line before it, numbered as in the whole script
// IF RED (2): hold the merge; a performer would not know when to speak
// SEEN RED: js/print-core.js: `const lead = !!part && !mine.has(i) && mine.has(i + 1);` -> `const lead = false;`
test('sides give my lines and the line before each', () => assert.deepEqual(...pages('sides')));

// MEASURES (function): a speech longer than a sheet is cut to fit it, and a long title stays on the foot's one row
// IF RED (2): hold the merge; words would fall off the paper
// SEEN RED: js/print-core.js: `page().push(...lines.slice(i, i + height));` -> `page().push(...lines);`
test('only a speech longer than a page is cut', () => assert.deepEqual(...pages('a speech longer')));

// MEASURES (function): a short play with no cues is one page, its parts listed, its lines numbered from 1
// IF RED (2): fix before merging; the first page would be wrong for most plays
// SEEN RED: js/print-core.js: `offset + i + 1` -> `offset + i`
test('a play with no cues', () => assert.deepEqual(...pages('a play with no cues')));

// MEASURES (feature): every word of a real play reaches the paper, in order, on pages that fit a sheet
// IF RED (3): stop the release; a printed script would be missing words
// SEEN RED: js/print-core.js: `if (row) out.push(row);` -> `if (row && out.length) out.push(row);`
test('a real play prints every spoken word', () => {
  const bundle = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'plays', 'castable-scripts.json'), 'utf8')).scripts;
  const script = bundle.find(s => (s.sections || []).length && s.lines.length > 200);
  const out = P.printPages(script);
  assert.ok(out.every(p => p.lines.length <= P.HEIGHT && p.lines.every(l => [...l].length <= P.WIDTH)), 'a page overflows');
  const paper = out.flatMap(p => p.lines).join(' ').replace(/[^\p{L}\p{N}]+/gu, '');
  let at = 0;
  for (const line of script.lines) {
    for (const piece of line.parts || []) {
      if (!piece.say) continue;
      for (const word of piece.say.split(/\s+/)) {
        const w = word.replace(/[^\p{L}\p{N}]+/gu, '');
        // A second speaker run into a speech is printed as that speaker's name, in capitals.
        if (!w || (script.roles || []).some(r => r.name === w)) continue;
        const k = paper.indexOf(w, at);
        assert.ok(k >= 0, `line ${line.id}: "${w}" is not on the paper`);
        at = k;
      }
    }
  }
  const sides = P.printPages(script, { part: C.castParts(script)[0].id });
  assert.ok(sides.length < out.length, 'sides are as long as the play');
});
