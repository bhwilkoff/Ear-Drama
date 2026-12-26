/**
 * Vanilla test harness — no framework, no build step.
 *
 * Run in a browser:
 *   1. python3 -m http.server 8080
 *   2. open http://localhost:8080/js/api.test.html
 *      (or load this file from a <script> tag in an HTML page)
 * Run in node 22+:
 *   node js/api.test.js
 *
 * Pattern: every `test(...)` runs synchronously or as a Promise; results
 * print to console + (in the browser) the page. Add more tests as the
 * api.js surface grows. Mirrors the iOS Swift Testing + Android JUnit
 * + Turbine pattern — same shape, native tools.
 */

// Node fallback: api.js is a browser IIFE that attaches `API` to its
// closure. When run under node, we eval the script into the current
// context so the IIFE exports `API` and `shareTarget` as globals.
if (typeof window === 'undefined' && typeof API === 'undefined') {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const src = fs.readFileSync(__dirname + '/api.js', 'utf-8');
  vm.runInThisContext(src);
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
// Named so a red run says an assertion failed (tools/testproof.py reads the name).
function failed(msg) { const e = new Error(msg); e.name = 'AssertionError'; return e; }
function assert(cond, msg) { if (!cond) throw failed(msg || 'assertion failed'); }
function assertEq(a, b, msg) {
  if (a !== b) throw failed(msg || `expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// --- TESTS -----------------------------------------------------------

test('art: one helper, Commons standard widths only (contract §3.3)', () => {
  const art = API.artOf(['https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg', 600, 800, null, 'https://x']);
  assertEq(art.width, 600, 'positional fields become named');
  assertEq(art.credit, null, 'no credit when none is owed');
  assertEq(API.artURL(art, 80), `${art.url}?width=120`, 'a 40 px tile at 2x takes the 120 step');
  assertEq(API.artURL(art, 224), `${art.url}?width=330`, 'a head takes the 330 step');
  assertEq(API.artURL(art, 384), `${art.url}?width=500`, 'a phone band at 2x takes the 500 step');
  assertEq(API.artURL(art, 512), `${art.url}?width=960`, 'a wide band or Now Playing takes the 960 step');
  assertEq(API.artURL(art, 2000), `${art.url}?width=960`, 'never beyond the largest step');
  assertEq(API.artOf(null), null, 'control: no art is null, never an empty picture');
  assertEq(API.artURL(null, 40), null, 'control: no art, no URL');
});

test('art: the shape decides the layout, from the published size (§6.4a)', () => {
  const at = (w, h) => API.artOf(['https://x/A.jpg', w, h, null, null]);
  assertEq(API.artShape(at(600, 800)), 'upright', 'a portrait is the print');
  assertEq(API.artShape(at(1000, 1000)), 'upright', 'a square is the print too');
  assertEq(API.artShape(at(1150, 1000)), 'upright', 'the threshold itself is still upright');
  assertEq(API.artShape(at(1830, 1000)), 'wide', 'a wide picture is the plate');
  assertEq(API.artShape(at(null, null)), 'upright', 'control: an unknown size is drawn upright, never guessed wide');
  assertEq(API.artAspect(at(null, null)), null, 'control: an unknown size has no aspect');
});

test('art: a small crop is the square around the published face (contract §3.3a golden cases)', () => {
  const at = (w, h, face) => API.artOf(['https://x/A.jpg', w, h, null, null, face]);
  const near = (got, want, msg) => {
    if (want === null) return assertEq(got, null, msg);
    assert(got && ['x', 'y', 'w', 'h'].every(k => Math.abs(got[k] - want[k]) < 1e-6),
      `${msg}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
  };
  near(API.cropRect(at(1000, 500, [0.5, 0.2, 0.1, 0.2])), { x: 0.45, y: 0.1, w: 0.2, h: 0.4 }, 'wide, small face: zoomed onto it');
  near(API.cropRect(at(1000, 500, [0.85, 0, 0.15, 0.6])), { x: 0.5, y: 0, w: 0.5, h: 1 }, 'wide, big face: the edge square');
  near(API.cropRect(at(500, 1000, [0.3, 0.25, 0.4, 0.2])), { x: 0.1, y: 0.15, w: 0.8, h: 0.4 }, 'tall: around the face');
  near(API.cropRect(at(1000, 1000, [0.4, 0.4, 0.5, 0.5])), { x: 0, y: 0, w: 1, h: 1 }, 'square, big face: the whole');
  near(API.cropRect(at(1000, 1000, [0.5, 0.5, 0.01, 0.01])), { x: 0.38, y: 0.38, w: 0.25, h: 0.25 }, 'a tiny face: at most 4x');
  near(API.cropRect(at(500, 1000, null)), { x: 0, y: 0.1, w: 1, h: 0.5 }, 'control: upright without a face keeps the top');
  near(API.cropRect(at(1000, 1000, null)), { x: 0, y: 0, w: 1, h: 1 }, 'control: a square without a face is whole');
  near(API.cropRect(at(1000, 500, null)), null, 'control: a wide picture without a face is not cropped');
  near(API.cropRect(at(null, null, [0.6, 0.1, 0.2, 0.2])), null, 'control: an unknown size keeps the plain crop');
  near(API.cropRect(API.artOf(['https://x/A.jpg', 1000, 500, null, null])), null, 'control: an older catalog without the field');
});

test('grammar: the title block, the type step, the window, the event line and the strip (WEB-DESIGN §6.4b golden cases)', () => {
  const mono = [['The Shadow', 'S', 104], ['Lux Radio Theatre', 'LR', 82], ['X Minus One', 'XM', 66],
    ['The Adventures of Sam Spade', 'AS', 82], ['Mr. and Mrs. North', 'MM', 55], ['Wild West', 'WW', 53], ['Jack Johnson', 'JJ', 91], ['El Dorado', 'D', 104],
    ['The "Lone Ranger"', 'LR', 82], ['2000 Plus', 'P', 104], ['1949', '1', 104], ['', '', 104]];
  mono.forEach(([name, m, size]) => {
    assertEq(API.monogram(name), m, `monogram of ${JSON.stringify(name)}`);
    assertEq(API.blockSize(m), size, `block size of ${JSON.stringify(m)}`);
  });
  assertEq(API.nameStep('Hopalong Cassidy'), 0, 'eight letters keep the size');
  assertEq(API.nameStep('Extraordinary Tales'), 1, 'a word past 10 letters steps down once');
  assertEq(API.nameStep('Supercalifragilistic'), 2, 'past 14, twice');
  assertEq(API.headNameStep('Hopalong Cassidy'), 0, 'a short title keeps the head step');
  assertEq(API.headNameStep('The Adventures of Philip Marlowe and Friends'), 1, 'a title past 28 characters steps down');
  assertEq(API.headNameStep('The Adventures of Philip Marlowe and Friends in Hollywood Town'), 2, 'past 48, twice');
  const at = (w, h, face) => API.artOf(['https://x/A.jpg', w, h, null, null, face]);
  assertEq(API.windowFill(at(600, 800, [0.4, 0.1, 0.2, 0.15]), 200).kind, 'crop', 'a face crop 240 px tall fills a 200 px window');
  assert(Math.abs(API.windowFill(at(600, 800, [0.4, 0.1, 0.2, 0.15]), 200).rect.h - 0.3) < 1e-6, 'a window the face crop clears keeps that crop');
  assert(Math.abs(API.windowFill(at(600, 800, [0.4, 0.1, 0.2, 0.15]), 400).rect.h - 0.5) < 1e-6, 'a larger window opens the crop out to its floor, around the face');
  assertEq(API.windowFill(at(600, 800, [0.4, 0.1, 0.2, 0.15]), 700).kind, 'block', 'control: past the largest square the floor refuses');
  assertEq(API.windowFill(at(1000, 500, null), 200).kind, 'whole', 'a wide picture with no face is drawn whole');
  assertEq(API.windowFill(at(300, 150, null), 400).kind, 'block', 'control: its short side under half the window is a block');
  assertEq(API.windowFill(at(null, null, null), 48).kind, 'block', 'control: an unknown size is a block');
  assertEq(API.windowFill(null, 48).kind, 'block', 'control: no picture is a block');
  assertEq(JSON.stringify(API.eventParts(['1947', null, 'CBS', ' ', 30])), JSON.stringify(['1947 \u00b7', 'CBS \u00b7', '30']),
    'each separator stays with the fact before it; empty facts drop out');
  assertEq(JSON.stringify(API.eventParts([])), '[]', 'control: no facts, no line');
  const span = API.runSpan('1947-03-01', '1952');
  assert(Math.abs(span.from - 17 / 33) < 1e-9 && Math.abs(span.to - 23 / 33) < 1e-9, `1947 to 1952 on the 1930-1962 axis, got ${JSON.stringify(span)}`);
  assertEq(JSON.stringify(API.runSpan('1925', '1970')), JSON.stringify({ from: 0, to: 1 }), 'clamped to the axis');
  const one = API.runSpan('1940', null);
  assert(Math.abs(one.to - one.from - 1 / 33) < 1e-9, 'a single year is one year wide');
  assertEq(API.runSpan(null, null), null, 'control: undated is the baseline alone');
  assertEq(JSON.stringify(API.gradeOf(at(10, 10, null))), JSON.stringify({ k: 1, o: 0 }), 'no published grade: the identity levels');
  assertEq(JSON.stringify(API.gradeOf({ grade: [1.1, -0.05] })), JSON.stringify({ k: 1.1, o: -0.05 }), 'a published grade replaces it');
  const graded = API.artOf(['https://x/A.jpg', 10, 10, null, null, null, [1.6, 0.148]]);
  assertEq(JSON.stringify(API.gradeOf(graded)), JSON.stringify({ k: 1.6, o: 0.148 }), 'the art array carries the grade as its last field');
  assertEq(JSON.stringify(API.gradeOf(API.artOf(['https://x/A.jpg', 10, 10, null, null, null, null]))), JSON.stringify({ k: 1, o: 0 }), 'control: a null grade is the identity');
});

test('browse and rows: A to Z letters, the histogram strip, the bare undated row (WEB-DESIGN 6.4c golden cases)', () => {
  assertEq(API.azLetter('The Shadow'), 'T', 'a letter');
  assertEq(API.azLetter('\u00c9clair'), 'E', 'an accent folds');
  assertEq(API.azLetter('2000 Plus'), '#', 'a number goes under #');
  assertEq(API.azLetter('"Quoted"'), '#', 'a symbol goes under #');
  assertEq(JSON.stringify(API.azLetters(['Zero', '10 Days', 'Adam', 'Alan'])), JSON.stringify(['#', 'A', 'Z']), 'only letters with shows, # first');
  assertEq(JSON.stringify(API.azLetters(['Adam'])), JSON.stringify(['A']), 'control: no # when no number');
  const bars = API.runBars([1938, 1, 0, 4]);
  assertEq(bars.length, 2, 'a year with no episode draws nothing');
  assertEq(bars[0].h, 0.25, '1 of the peak 4');
  assertEq(bars[1].h, 1, 'the peak year is full height');
  assert(Math.abs(bars[1].from - 10 / 33) < 1e-9, '1940 on the 1930 to 1962 axis');
  assertEq(API.runBars(null), null, 'control: no histogram, the span draws');
  assertEq(API.runBars([1940, 0, 0]), null, 'control: all zero is no histogram');
  assertEq(API.undatedBare({ date: null, num: null }), true, 'neither a date nor a number');
  assertEq(API.undatedBare({ date: null, num: 7 }), false, 'control: a number keeps its block');
  assertEq(API.undatedBare({ date: '1943-05-25', num: null }), false, 'control: a date keeps its block');
});

// MEASURES (design): a phone's page head crops a portrait toward the face, and leaves one with no face whole
// IF RED (2): fix before merging; the crop would cut a face or leave a strip of board
// SEEN RED: js/api.js: `(f[1] + f[3] / 2 - a / 2) / (1 - a)` -> `0.2`
// EXPECTS: docs/WEB-DESIGN.md "cropped toward the face"
test('a phone head crops a portrait toward its face', () => {
  assertEq(API.headCrop({ width: 800, height: 1000, face: [0.3, 0.8, 0.4, 0.2] }), 1, 'a low face moves the crop to the bottom');
  assertEq(API.headCrop({ width: 800, height: 1000, face: [0.3, 0.1, 0.4, 0.2] }), 0, 'a high face keeps the top');
  assertEq(API.headCrop({ width: 800, height: 1000 }), null, 'control: no face, no crop');
  assertEq(API.headCrop({ width: 1200, height: 1000, face: [0.3, 0.1, 0.4, 0.2] }), null, 'control: a wide picture is not cropped');
});

test('item pages: the series lead, the pictures row, the play lead (WEB-DESIGN §6.4g golden cases)', () => {
  const pic = (u, w = 600, h = 800, ev = `https://commons.wikimedia.org/wiki/File:${u}`) => [u, w, h, null, ev, null, null];
  assertEq(API.seriesLead({ hero: pic('h', 1200, 600), picture: API.artRow(pic('p')) }).url, 'h', 'a wide hero leads');
  assertEq(API.seriesLead({ hero: pic('h', 600, 800), picture: API.artRow(pic('p')) }).url, 'p', 'control: an upright "hero" is not one; the picture leads');
  assertEq(API.seriesLead({}), null, 'nothing: the label');
  const lead = API.artRow(pic('a'));
  assertEq(API.galleryOf({ gallery: [pic('a'), pic('b'), pic('c')] }, lead).map(a => a.url).join(), 'b,c', 'the lead is left out; two remain');
  assertEq(API.galleryOf({ gallery: [pic('a'), pic('b')] }, lead).length, 0, 'control: one picture after the lead draws no row');
  assertEq(API.galleryOf({ gallery: [pic('b'), pic('b'), pic('c', 0, 0)] }, null).length, 0, 'control: a repeat and a picture with no size do not count');
  assertEq(API.galleryOf({ gallery: [pic('b', 600, 800, null), pic('c')] }, null).length, 0, 'control: a picture with no evidence does not count');
  assertEq(API.playLead({ titlePage: pic('t'), authorArt: pic('a') }).url, 't', 'a title page leads a play');
  assertEq(API.playLead({ authorArt: { url: 'a', width: 1, height: 1 } }).url, 'a', 'else the author (an object row)');
  assertEq(API.playLead({ production: pic('p'), authorArt: pic('a') }).url, 'p', 'a production photograph leads over the author');
  assertEq(API.playLead({ titlePage: pic('t'), production: pic('p') }).url, 't', 'control: a title page still leads a production photograph');
  assertEq(API.playLead({}), null, 'control: else its page');
});

test('series and episode pages: the lead picture, who is on the air, the event line (WEB-DESIGN §6.4d golden cases)', () => {
  const art = (u) => ({ url: u, width: 600, height: 800 });
  const credits = [{ person: 'a', name: 'A', role: 'cast', art: null }, { person: 'b', name: 'B', role: 'cast', art: art('b') },
                   { person: 'c', name: 'C', role: 'cast', art: art('c') }, { person: 'd', name: 'D', role: 'writer', art: art('d') },
                   { person: 'b', name: 'B', role: 'cast', art: art('b') }];
  assertEq(API.leadPicture({ picture: art('show'), pictureKind: 'show' }, credits, 'c').url, 'show', 'a show picture leads over any star');
  assertEq(API.leadPicture({ picture: art('s'), pictureKind: 'star' }, credits, 'c').url, 'c', 'a star picture on the series gives way to the episode\'s star');
  assertEq(API.leadPicture({ picture: art('s'), pictureKind: 'star' }, credits, null).url, 'b', 'no star named: the first cast with a picture');
  assertEq(API.leadPicture({ picture: art('s'), pictureKind: 'star' }, [{ role: 'writer', art: art('w') }], null).url, 's', 'control: a writer is not a lead; the series picture');
  assertEq(API.leadPicture({}, [], null), null, 'control: nothing to show is the title block');
  assertEq(API.onAirOf(credits).map(c => c.person).join(), 'a,b,c', 'cast in billing order, once each, no writers');
  assertEq(API.onAirOf(credits, 2).length, 2, 'at most the limit');
  assertEq(JSON.stringify(API.episodeFacts({ network: 'CBS', sponsor: null, season: '1943-44', title: 'T', num: 4 }, 'Jun 17, 1943', '30 min')),
    JSON.stringify(['Jun 17, 1943', 'CBS', '30 min', 'Season 1943-44', 'No. 4']), 'the event line, in order');
  assertEq(JSON.stringify(API.episodeFacts({ title: null, num: 4 }, null, null)), JSON.stringify(['Undated']), 'control: an undated bare file says only so; a number already naming it is not repeated');
});

test('home and browse: the show line, the day by year, the night, the decade field (WEB-DESIGN §6.4c golden cases)', () => {
  assertEq(API.isShow(5), true, 'five episodes is a show');
  assertEq(API.isShow(4), false, 'control: four is a single recording');
  assertEq(API.isShow(null), false, 'control: no count is not a show');
  const mixed = [{ key: 'a', episodes: 1 }, { key: 'b', episodes: 40 }, { key: 'c', episodes: 4 }, { key: 'd', episodes: 5 }, { key: 'p', kind: 'plays' }];
  const part = API.partitionShows(mixed);
  assertEq(part.shows.map(r => r.key).join(), 'b,d,p', 'search: the shows lead, a play among them, each in the order it came');
  assertEq(part.singles.map(r => r.key).join(), 'a,c', 'search: the single recordings follow, in the order they came');
  assertEq(API.partitionShows([]).shows.length + API.partitionShows([]).singles.length, 0, 'control: nothing in, nothing out');
  const rows = [
    { id: 'a|1944-10-29', date: '1944-10-29', title: 'Beloved Enemy', series: 'a' },
    { id: 'a2|1944-10-29', date: '1944-10-29', title: 'Beloved  enemy!', series: 'a' },
    { id: 'b|1944-10-29', date: '1944-10-29', title: 'On Train', series: 'b' },
    { id: 'c|1944-10-29', date: '1944-10-29', title: 'Odd One', series: 'c' },
    { id: 'd|1938-10-29', date: '1938-10-29', title: 'Early', series: 'd' },
    { id: 'e|', date: null, title: 'No date', series: 'd' }];
  const sr = { a: { genre: 'drama', episodes: 40 }, b: { genre: 'comedy', episodes: 9 }, c: { genre: '', episodes: 2 }, d: { genre: 'drama', episodes: 6 } };
  const dy = API.dayYears(rows, (r) => sr[r.series].genre);
  assertEq(JSON.stringify(dy.years.map(y => [y.year, y.total])), JSON.stringify([[1938, 1], [1944, 4]]), 'broadcasts per year, an undated row left off the strip');
  assertEq(dy.peak, 1944, 'the peak year is the one with most');
  assertEq(dy.count, 5, 'the count is what the strip holds');
  assertEq(JSON.stringify(dy.years[1].genres), JSON.stringify({ drama: 2, comedy: 1, '': 1 }), 'a year stacked by genre, no genre as the empty key');
  assertEq(JSON.stringify(dy.genres), JSON.stringify(['drama', 'comedy']), 'the legend lists genres seen, in the fixed order, never the empty one');
  assertEq(API.dayYears([{ date: '1940-01-01', title: 'x', series: 'd' }, { date: '1941-01-01', title: 'y', series: 'd' }], () => '').peak, 1940, 'control: a tie goes to the earlier year');
  const night = API.nightShows(rows.filter(r => (r.date || '').startsWith('1944')), (r) => sr[r.series]);
  assertEq(JSON.stringify(night.shows.map(r => r.id)), JSON.stringify(['a|1944-10-29', 'b|1944-10-29']), 'a copy under the same title folds once; a single is not a show');
  assertEq(night.singles, 1, 'singles are counted');
  const f = API.decadeField([{ genre: 'drama', first: '1944-01-01' }, { genre: 'drama', first: '1949' }, { genre: 'comedy', first: '1951' },
    { genre: '', first: '1950' }, { genre: 'news', first: null }]);
  assertEq(JSON.stringify(f.decades), JSON.stringify([1940, 1950]), 'decades from the first year');
  assertEq(f.count('drama', 1940), 2, 'a cell counts its shows');
  assertEq(f.none, 2, 'no genre and no first year are counted, not drawn');
  assertEq(API.decadeField([{ genre: 'western', first: '1949', last: '1961' }]).count('western', 1950), 1, 'a run fills every decade it ran');
  assertEq(JSON.stringify(f.genres), JSON.stringify(['drama', 'comedy']), 'rows only for genres that have a cell');
  assertEq(API.fieldSide(98, 98), 32, 'the biggest cell is the full side');
  assertEq(API.fieldSide(1, 98), 6, 'a one-show cell keeps the floor');
  assertEq(API.fieldSide(0, 98), 0, 'control: an empty cell draws nothing');
  assertEq(API.fieldSide(49, 98), 23, 'area carries the count (the square root)');
});

// EXPECTS: docs/WEB-DESIGN.md "It never wraps, scrolls, or grows."
// MEASURES (design): a person sees one Resume card on a phone and two on a wide screen or TV, from two shows
// IF RED (2): hold the merge; old listening comes back above the shelves
// SEEN RED: js/api.js: `!card || shows.has(show)` -> `!card`
test('home: the Resume row, over the cases every stack runs (catalog/tests/golden/home_started.json, Decision 105)', () => {
  const fs = require('node:fs');
  const { cases } = JSON.parse(fs.readFileSync(__dirname + '/../catalog/tests/golden/home_started.json', 'utf-8'));
  assert(cases.length > 8, 'the golden cases');
  for (const c of cases) {
    const history = c.started.map(x => ({ id: x.id, series: x.show, length: x.length }));
    const positions = Object.fromEntries(c.started.map(x => [x.id, { t: x.position, d: x.length, f: x.finished }]));
    const got = API.homeStarted(history, positions, c.tv || c.width >= 700 ? 2 : 1).map(x => x.episode.id);
    assertEq(got.join(), c.cards.join(), c.name);
  }
});

test('transcript fetches the URL once, as text, and never caches a failure (DECISIONS 058)', async () => {
  const real = globalThis.fetch;
  const seen = [];
  let fail = true;
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    if (fail) throw new TypeError('Failed to fetch');
    return { ok: true, status: 200, text: async () => 'One.\n\n  Two.  \r\nThree.\n' };
  };
  try {
    const url = 'https://archive.org/download/x/a%20b.autogenerated.txt';
    let kind = null;
    try { await API.transcript(url); } catch (e) { kind = e.kind; }
    assertEq(kind, 'error', 'control: a refused fetch is reported, not swallowed');
    fail = false;
    const text = await API.transcript(url);
    await API.transcript(url);
    assertEq(seen.length, 2, 'the failure was retried once and the success is kept');
    assertEq(seen[1], url, 'fetched from its own URL, never re-hosted');
    assertEq(JSON.stringify(API.transcriptLines(text)), JSON.stringify(['One.', 'Two.', 'Three.']));
    assertEq(API.transcriptLabel, 'Automatic transcript');
  } finally {
    globalThis.fetch = real;
  }
});

test('onAir reads the one clock from the published instants (R10, R14)', () => {
  const slots = [
    { utc_start: '2026-10-22T23:00:00Z', utc_end: '2026-10-22T23:30:00Z' },
    { utc_start: '2026-10-22T23:30:00Z', utc_end: '2026-10-23T00:00:00Z' },
    { utc_start: '2026-10-23T00:00:00Z', utc_end: '2026-10-23T00:30:00Z' },
  ];
  const at = (iso) => API.onAir(slots, Date.parse(iso));
  assertEq(at('2026-10-22T22:59:59Z').phase, 'before', 'before the first slot');
  assertEq(at('2026-10-22T23:00:00Z').index, 0, 'the first slot starts on its instant');
  assertEq(at('2026-10-22T23:45:00Z').index, 1, 'the slot whose instants hold now');
  assertEq(at('2026-10-23T00:29:59Z').index, 2, 'the last slot until its end');
  assertEq(at('2026-10-23T00:30:00Z').phase, 'after', 'the evening ends when its last slot does (R14)');
  assertEq(API.onAir([], Date.now()).phase, 'after', 'no slots: nothing on the air');
});

test('onNow finds what a station has on, and where in it (contract §8)', () => {
  // The cases are Apple's StationsTests and Android's StationsTest.
  const slots = [
    { utc_start: '2026-10-24T18:00:00Z', utc_end: '2026-10-24T18:29:51Z', length_s: 1791,
      episode: { id: 'suspense|1947-10-16', series: 'Suspense', title: 'Self Defense' } },
    { utc_start: '2026-10-24T18:29:51Z', utc_end: '2026-10-24T18:44:51Z', length_s: 900, withheld: true },
    { utc_start: '2026-10-24T18:44:51Z', utc_end: '2026-10-24T19:14:51Z', length_s: 1800,
      episode: { id: 'whistler|1947-10-20', series: 'The Whistler' } },
  ];
  const at = (iso) => API.onNow(slots, Date.parse(iso));
  assertEq(at('2026-10-24T17:59:59Z'), null, 'before the first slot nothing is on');
  assertEq(at('2026-10-24T18:00:00Z').index, 0, 'the first slot starts on its instant');
  assertEq(at('2026-10-24T18:10:00Z').offset, 600, 'where in the slot the clock stands');
  assertEq(at('2026-10-24T18:29:50Z').index, 0, 'the slot until its end');
  assertEq(at('2026-10-24T18:29:51Z').index, 1, 'a boundary belongs to the slot that starts');
  assertEq(at('2026-10-24T18:44:51Z').offset, 0, 'the next slot starts at its own instant');
  assertEq(at('2026-10-24T19:14:50Z').index, 2, 'the last slot until its end');
  assertEq(at('2026-10-24T19:14:51Z'), null, 'after the last slot nothing is on');
  assertEq(API.onNow([], Date.now()), null, 'no slots: nothing is on');
  const from = Date.parse('2026-10-24T18:10:00Z');
  assertEq(API.ahead(slots, from, 600 * 1000).length, 1, 'ahead: only the slot on now within 10 minutes');
  assertEq(API.ahead(slots, from, 3600 * 1000).length, 3, 'ahead: every slot starting within an hour');
  assertEq(API.ahead(slots, Date.parse('2026-10-24T20:00:00Z')).length, 0, 'ahead: nothing after the window');
});

test('localDate is the person\'s own calendar date, not UTC', () => {
  assertEq(API.localDate(new Date(2026, 9, 22, 23, 30)), '2026-10-22', '11:30 PM local stays on its own date');
  assertEq(API.localDate(new Date(2026, 0, 5, 0, 5)), '2026-01-05', 'control: padding');
});

test('homeShows: a show at most once per Home, in each row\'s own order (WEB-DESIGN §4.2r rule 5)', () => {
  const ep = (n, series) => ({ id: `${series}|${n}`, series });
  const seen = new Set(['gunsmoke']);
  const start = API.homeShows([ep(1, 'gunsmoke'), ep(2, 'dragnet'), ep(3, 'dragnet'), ep(4, 'suspense')], seen);
  assert(start.map(e => e.id).join() === 'dragnet|2,suspense|4', `start kept ${start.map(e => e.id)}`);
  const length = API.homeShows([ep(5, 'dragnet'), ep(6, 'suspense'), ep(7, 'xminusone'), ep(8, 'gunsmoke')], seen);
  assert(length.map(e => e.id).join() === 'xminusone|7', `by length kept ${length.map(e => e.id)}`);
  assert([...seen].join() === 'gunsmoke,dragnet,suspense,xminusone', 'seen grows in draw order');
});

test('resumeCard: half heard counts; unstarted, finished and the last seconds do not (WK-10)', () => {
  const ep = (id, length) => ({ id, series: id, length });
  const pos = { half: { t: 600, d: 1800 }, fresh: { t: 12, d: 1800 }, done: { t: 1790, d: 1800 }, past: { t: 2000, d: 1800 }, nolen: { t: 300, d: 0 } };
  const hist = (...ids) => ids.map(i => ep(i, i === 'nolen' ? 0 : 1800));
  assert(API.resumeCard(hist('half'), pos).episode.id === 'half', 'half heard is in progress');
  assert(API.resumeCard(hist('half'), pos).left === 1200, 'left is length minus place');
  assert(API.resumeCard(hist('fresh'), pos) === null, 'under 30 s is unstarted');
  assert(API.resumeCard(hist('done'), pos) === null, 'inside the last 45 s is finished');
  assert(API.resumeCard(hist('past'), pos) === null, 'a place past the end is finished');
  assert(API.resumeCard(hist('unknown'), pos) === null, 'no saved place is not in progress');
  assert(API.resumeCard([], pos) === null && API.resumeCard(hist('half'), {}) === null, 'empty history or places: no card');
  assert(API.resumeCard(hist('fresh', 'done', 'half'), pos).episode.id === 'half', 'the first that counts, in history order');
  assert(API.resumeCard(hist('nolen'), pos).left === null, 'no length: a card without time left');
});

test('resumeLeft: the words match Apple and Android', () => {
  assert(API.resumeLeft(30) === 'Under a minute left', 'under a minute');
  assert(API.resumeLeft(900) === '15 min left', '15 min');
  assert(API.resumeLeft(3900) === '1 hr 5 min left', '1 hr 5 min');
  assert(API.resumeLeft(7200) === '2 hr left', 'whole hours');
  assert(API.resumeLeft(61) === '2 min left', 'rounds up');
});

test('homeShows: one show under two series keys is still one show (id prefix lightsout, series lightsout1945)', () => {
  const ep = (id, series) => ({ id, series });
  const row = API.homeShows([ep('lightsout|1937-03-10', 'lightsout'), ep('lightsout|1945-09-01', 'lightsout1945'), ep('suspense|1940-07-21', 'suspense')], new Set());
  assert(row.map(e => e.id).join() === 'lightsout|1937-03-10,suspense|1940-07-21', `kept ${row.map(e => e.id)}`);
  const below = API.homeShows([ep('lightsout|1945-09-01', 'lightsout1945')], new Set(['lightsout']));
  assert(below.length === 0, 'a row below keeps no show the hero (which adds the id prefix) drew');
});

test('uploadTagged: an upload\'s catalog number or an identifier is raw text; a story title is not', () => {
  assert(API.uploadTagged('AbyM #026 The Girl on Shipwreck Island Pt 03 More About Gracie'), 'catalog number');
  assert(API.uploadTagged('OTRR_Suspense_420622'), 'identifier');
  for (const t of ['The Telltale Bottle', 'Sorry, Wrong Number', 'The Case of the 13 Keys', '']) {
    assert(!API.uploadTagged(t), `${t} is a title`);
  }
});

test('placeholderTitle: a stand-in for a missing title is raw text, alone or after the series\' name; a story title is not', () => {
  for (const t of ['Title Unknown', '?? Title Unknown ??', 'Ceiling Unlimited Title Unknown', 'Unknown Title', 'No Title Given', 'Untitled', 'Unknown']) {
    assert(API.placeholderTitle(t) && API.uploadTagged(t), `${t} is a placeholder`);
  }
  for (const t of ['Murderer Unknown', 'The Unknown Voice', 'Mission to the Unknown', 'The Case of the Unknown Source', 'Untitled Love', '']) {
    assert(!API.placeholderTitle(t), `${t} is a title`);
  }
});

// --- Listen shelves (contract §5.1) ---

test('onThisDay returns catalog/tests/golden/on_this_day.json (Feb 29, partial dates, recommendAnd)', () => {
  if (typeof require === 'undefined') return;
  const g = JSON.parse(require('node:fs').readFileSync(__dirname + '/../catalog/tests/golden/on_this_day.json', 'utf-8'));
  const rows = g.episodes.map(([id, , date, , noRecommend]) => ({ id, date, noRecommend }));
  for (const c of g.cases) {
    const got = API.onThisDay(rows, c.month, c.day, c.limit).map(e => e.id);
    assertEq(JSON.stringify(got), JSON.stringify(c.want), `${c.month}/${c.day} limit ${c.limit}`);
  }
});

/** A data plane in memory: `get` answers paths like getJSON, and records what was read. */
function plane(manifestExtra, files = {}) {
  const DETAIL = ['series', 'title', 'date', 'length', 'recordings', 'li', 'ltp'];
  const detail = (series, title, date) => [series, title, date, 1770, [[`https://archive.org/download/x/${title}.mp3`]], null, null];
  const eps = {
    'comedy1|1950-01-01': detail('comedy1', 'C1', '1950-01-01'),
    'comedy2|1948-01-01': detail('comedy2', 'C2', '1948-01-01'),
    'drama1|1940-01-01': detail('drama1', 'D1', '1940-01-01'),
  };
  const data = {
    'manifest.json': { shard: { mask: 0xfff }, rightsLines: { archive: 'Rights listed by the archive.', unclaimed: 'No rights claim known.' }, fields: { detail: DETAIL, recording: ['url'] }, genreNames: {}, ...manifestExtra },
    'index/series.json': { fields: ['key', 'name'], rows: [['comedy1', 'Comedy One'], ['comedy2', 'Comedy Two'], ['drama1', 'Drama One']] },
    'index/days/05-25.json': { fields: ['id', 'date', 'title', 'series', 'length', 'url', 'seriesName'], rows: [
      ['b|1950-05-25', '1950-05-25', 'B', 'b', 1, 'u', 'Bee'], ['a|1943-05-25', '1943-05-25', 'A', 'a', 1, 'u', 'Ay']] },
    ...files,
  };
  for (const [id, rec] of Object.entries(eps)) {
    const p = `episodes/${API.shardOf(id)}.json`;
    data[p] = { ...(data[p] || {}), [id]: rec };
  }
  const read = [];
  const get = async (p) => {
    read.push(p);
    if (!(p in data)) throw new API.DataError('missing', p);
    return data[p];
  };
  return { get, read };
}

test('listenShelves follows the published order and draws each id in order', async () => {
  const { get, read } = plane({ listenShelves: [
    { rule: 'genreFirsts', genre: 'comedy', episodes: ['comedy2|1948-01-01', 'comedy1|1950-01-01'] },
    { rule: 'onThisDay' },
    { rule: 'genreFirsts', genre: 'drama', episodes: ['drama1|1940-01-01', 'gone|1900-01-01'] },
    { rule: 'mostEpisodes' },
    { rule: 'genreFirsts', genre: 'western', episodes: [] },
  ] });
  const got = await API.listenShelves(new Date(2026, 4, 25), get);
  assertEq(got.map(s => s.genre ? `${s.rule}:${s.genre}` : s.rule).join(','), 'genreFirsts:comedy,onThisDay,genreFirsts:drama',
    'published order; an unknown rule ignored; an empty shelf dropped');
  assertEq(got[0].rows.map(e => e.id).join(','), 'comedy2|1948-01-01,comedy1|1950-01-01', 'ids in published order, not date order');
  assertEq(got[0].rows[0].seriesName, 'Comedy Two');
  assertEq(got[0].rows[0].url, 'https://archive.org/download/x/C2.mp3', 'playable from its first recording');
  assertEq(got[1].rows.map(e => e.id).join(','), 'a|1943-05-25,b|1950-05-25', "the person's own date, oldest first");
  assertEq(got[2].rows.map(e => e.id).join(','), 'drama1|1940-01-01', 'an id not served is dropped');
  assert(!read.includes('index/listen.json'), 'the old index is not read when the key is published');
});

test('067: listenShelves draws mostDownloaded as published ids, in order', async () => {
  const { get } = plane({ listenShelves: [
    { rule: 'onThisDay' },
    { rule: 'mostDownloaded', episodes: ['drama1|1940-01-01', 'comedy2|1948-01-01'] },
  ] });
  const got = await API.listenShelves(new Date(2026, 4, 25), get);
  const pop = got.find(s => s.rule === 'mostDownloaded');
  assert(pop, 'the popularity shelf is drawn');
  assertEq(pop.rows.map(e => e.id).join(','), 'drama1|1940-01-01,comedy2|1948-01-01', 'in the published order');
});

test('067: arcOf reads the published arc, with the next part and, on the last part, the next story', async () => {
  const DETAIL = ['series', 'title', 'date', 'length', 'recordings', 'li', 'ltp', 'arc'];
  const row = (title, arc) => ['jd', title, null, 1770, [[`https://archive.org/download/jd/${title}.mp3`]], null, null, arc];
  const rows = {
    'jd|1': row('A1', ['jd|arc|1', 1, 2, 'jd|2', null]),
    'jd|2': row('A2', ['jd|arc|1', 2, 2, null, 'jd|3']),
    'jd|3': row('B1', null),
  };
  const files = {};
  for (const [id, r] of Object.entries(rows)) {
    const p = `episodes/${API.shardOf(id)}.json`;
    files[p] = { ...(files[p] || {}), [id]: r };
  }
  const arcFields = ['id', 'part', 'parts', 'next', 'nextStory'];
  const { get } = plane({ fields: { detail: DETAIL, recording: ['url'], arc: arcFields } }, files);
  const first = await API.arcOf('jd|1', get);
  assertEq(JSON.stringify([first.part, first.parts, first.next.id, first.nextStory]), '[1,2,"jd|2",null]', 'part 1 of 2');
  assertEq(first.next.url, 'https://archive.org/download/jd/A2.mp3', 'the next part is a playable card');
  const last = await API.arcOf('jd|2', get);
  assertEq(JSON.stringify([last.next, last.nextStory.id]), '[null,"jd|3"]', 'the last part names the next story');
  assertEq(await API.arcOf('jd|3', get), null, 'outside an arc');
  assertEq(await API.arcOf('gone|1', get), null, 'an id not served');
  const old = plane({ fields: { detail: DETAIL.slice(0, 7), recording: ['url'] } }, files);
  assertEq(await API.arcOf('jd|1', old.get), null, 'control: a catalog that predates arcs has none');
});

test('Popular: counted series first, most downloaded first; no count (a play, an older catalog) after, A to Z', () => {
  const byName = (a, b) => (a.sortName || a.name).localeCompare(b.sortName || b.name, 'en', { sensitivity: 'base' });
  const rows = API.rowsOf(['key', 'name', 'sortName', 'downloads'],
    [['01', '01 03-02', '01 03-02', null], ['s', 'Suspense', 'suspense', 900], ['g', 'Gunsmoke', 'gunsmoke', 4000],
     ['z', 'Zero', 'zero', 0], ['b', 'Bob', 'bob']]);
  rows.push({ key: 'p', name: 'A Play', sortName: 'play', kind: 'plays' });
  assertEq(rows.slice().sort(API.byDownloads(byName)).map(r => r.key).join(' '), 'g s 01 b p z',
    'counted by count, then the rest by sortName');
  const old = API.rowsOf(['key', 'name', 'sortName'], [['s', 'Suspense', 'suspense'], ['01', '01 03-02', '01 03-02']]);
  assertEq(old.sort(API.byDownloads(byName)).map(r => r.key).join(' '), '01 s', 'control: no field is A to Z');
});

test('listenShelves runs onThisDay on 29 February only on 29 February', async () => {
  const leap = { 'index/days/02-29.json': { fields: ['id', 'date'], rows: [['l|1948-02-29', '1948-02-29']] } };
  const { get } = plane({ listenShelves: [{ rule: 'onThisDay' }] }, leap);
  assertEq((await API.listenShelves(new Date(2028, 1, 29), get))[0].rows[0].id, 'l|1948-02-29');
  assertEq((await API.listenShelves(new Date(2027, 1, 28), get)).length, 0, 'control: the 28th draws nothing');
});

test('listenShelves falls back to index/listen.json when the catalog predates the key', async () => {
  const legacy = { 'index/listen.json': { fields: ['key', 'name', 'genre'],
    most: [['drama1', 'Drama One', 'drama']],
    shelves: [{ rule: 'genre', genre: 'drama', series: [['drama1', 'Drama One', 'drama']] },
              { rule: 'genre', genre: 'news', series: [] }] } };
  const { get, read } = plane({}, legacy);
  const got = await API.listenShelves(new Date(2026, 4, 25), get);
  assertEq(got.map(s => `${s.rule}:${s.genre || ''}`).join(','), 'onThisDay:,genre:drama', 'nothing goes blank; no Most episodes');
  assertEq(got[1].series[0].name, 'Drama One');
  assert(read.includes('index/listen.json'), 'control: the fallback read the old index');
});

// Golden vectors printed by catalog/tools/build_web_projection.py: the browser
// must find the same shard and the same words as the builder that wrote them.
test('fnv1a and shardOf match the builder', () => {
  assertEq(API.fnv1a(''), 2166136261);
  assertEq(API.fnv1a('suspense|1948-11-18'), 2877880940);
  assertEq(API.shardOf('suspense|1948-11-18'), 'a6c');
  assertEq(API.shardOf('familytheater|1948-09-30'), '000');
  assertEq(API.shardOf('Caf\u00e9 No\u00ebl|x'), '3da');
});

test('tokens fold like unicode61 and match the builder', () => {
  assertEq(JSON.stringify(API.tokens('Sorry, Wrong Number (Agnes Moorehead) \u2014 Caf\u00e9 \u00d1and\u00fa 1948')),
    JSON.stringify(['sorry', 'wrong', 'number', 'agnes', 'moorehead', 'cafe', 'nandu', '1948']));
  assertEq(API.termFile('\u00f1andu'), 'xf161');
  assertEq(API.termFile('1948'), '19');
});

// --- People (contract §4 people shards, §5 withPerson) ---

test('withPerson: one row per episode with every role, grouped by series, either order, undated last', () => {
  const c = (id, date, series, role, character = null) => ({ id, date, title: id, num: null, series, role, character });
  const credits = [c('a|1940-01-01', '1940-01-01', 'a', 'cast', 'Ann'), c('a|1940-01-01', '1940-01-01', 'a', 'writer'),
                   c('b|1942-01-01', '1942-01-01', 'b', 'host'), c('a|1945-01-01', '1945-01-01', 'a', 'cast'),
                   c('b|undated', null, 'b', 'host')];
  const oldest = API.personGroups(credits);
  assertEq(oldest.map(g => `${g.series}:${g.episodes.map(e => e.id).join('+')}`).join(','),
    'a:a|1940-01-01+a|1945-01-01,b:b|1942-01-01+b|undated', 'oldest first, by series in first appearance');
  assertEq(oldest[0].episodes[0].roles.map(r => r.role).join(','), 'cast,writer', 'two credits, one row');
  assertEq(oldest[0].episodes[0].roles[0].character, 'Ann');
  const newest = API.personGroups(credits, true);
  assertEq(newest.map(g => `${g.series}:${g.episodes.map(e => e.id).join('+')}`).join(','),
    'a:a|1945-01-01+a|1940-01-01,b:b|1942-01-01+b|undated', 'newest first, undated still last');
  assertEq(API.personGroups([]).length, 0, 'control: no credits, no groups');
});

test('withPerson: years from the people row only', () => {
  assertEq(API.lifeYears('1900-12-21', '1974-04-30'), '1900–1974');
  assertEq(API.lifeYears('1915', null), 'Born 1915');
  assertEq(API.lifeYears(null, '1985'), 'Died 1985');
  assertEq(API.lifeYears(null, null), null, 'control: no facts, no line');
});

test('episodeDetail forwards a moved id (contract §3.5); a tombstoned or unknown one is not served', async () => {
  const real = globalThis.fetch;
  const files = {
    // getJSON keeps the first manifest a page reads, so this one carries the person test's fields too.
    'manifest.json': { shard: { mask: 0xfff }, rightsLines: { archive: 'Rights listed by the archive.' }, fields: { detail: ['series', 'date', 'title', 'recordings', 'credits', 'scriptUrl', 'scriptSource'],
      recording: ['url', 'label'], credit: ['name'], person: ['name', 'birth', 'death', 'art', 'credits'],
      personCredit: ['id', 'date', 'title', 'num', 'series', 'role', 'character'],
      people: ['id', 'name', 'episodes', 'art'] } },
    'index/aliases.json': { 'jb|1921-03-11': 'jb|1943-11-21' },
    'index/tombstones.json': ['jb|gone'],
    'index/series-aliases.json': { jbp: 'jb' },
    'index/series-tombstones.json': ['folkweave'],
    [`episodes/${API.shardOf('jb|1943-11-21')}.json`]: { 'jb|1943-11-21': ['jb', '1943-11-21', 'Show', [['u', 'Old Time Radio Researchers']], [], 'https://example.org/script', 'Generic Radio Workshop'] },
    'series/jb.json': { key: 'jb', name: 'The Jack Benny Program', fields: ['id'], episodes: [['jb|1943-11-21']], about: { text: 'A.\n\nB.', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/X' } },
  };
  let reads = 0;
  globalThis.fetch = async (url) => {
    const path = String(url).replace(/^.*?\/data\//, '');
    if (path.startsWith('index/')) reads++;
    if (!(path in files)) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => files[path] };
  };
  try {
    const d = await API.episodeDetail('jb|1921-03-11');
    assertEq(d && d.id, 'jb|1943-11-21', 'the old id opens the episode it now is, under its new id');
    assertEq(d.scriptUrl, 'https://example.org/script', 'the optional scriptUrl field decodes');
    assertEq(d.scriptSource, 'Generic Radio Workshop', 'and its source');
    assertEq(d.recordings[0].label, 'Old Time Radio Researchers', 'a published copy label decodes');
    assertEq(await API.rightsLine('unclaimed', null), null, 'unclaimed has no line (owner 2026-11-09)');
    assertEq(await API.rightsLine('other', 'archive'), 'Rights listed by the archive.', 'control: a stated basis keeps its line');
    assertEq(await API.episodeDetail('jb|gone'), null, 'a tombstoned id is not served');
    assertEq(await API.episodeDetail('jb|1999-01-01'), null, 'control: an unknown id is not served either');
    const f = await API.forwarding();
    assertEq(f.gone('jb|gone'), true, 'the tombstones are read');
    assertEq(reads, 4, 'aliases and tombstones, episode and series, are read once a page');
    assertEq((await API.seriesPage('jbp')).key, 'jb', 'a moved series key opens the series it now is, under its new key');
    assertEq((await API.seriesPage('jb')).episodes[0].series, 'jb', 'the page itself still opens');
    assertEq(API.aboutParagraphs((await API.seriesPage('jb')).about).length, 2, 'the series page carries its about through');
    assertEq(await API.episodeDetail('jb|1943-11-21').then(x => x.recordings.length), 1);
    let err = null;
    try { await API.seriesPage('folkweave'); } catch (e) { err = e; }
    assertEq(err && err.kind, 'missing', 'control: a tombstoned series key is not served');
    err = null;
    try { await API.seriesPage('nowhere'); } catch (e) { err = e; }
    assertEq(err && err.kind, 'missing', 'control: an unknown series key is not served either');
    assertEq(f.resolveSeries('jbp'), 'jb', 'the series aliases are read');
  } finally {
    globalThis.fetch = real;
  }
});

test('withPerson and searchPeople read the person shards the builder writes', async () => {
  const real = globalThis.fetch;
  const files = {
    'manifest.json': { shard: { mask: 0xfff }, fields: {
      person: ['name', 'birth', 'death', 'art', 'credits'],
      personCredit: ['id', 'date', 'title', 'num', 'series', 'role', 'character'],
      people: ['id', 'name', 'episodes', 'art'] } },
    [`people/${API.shardOf('fx:1')}.json`]: { 'fx:1': ['Agnes Moorehead', '1900', '1974', null,
      [['suspense|1943-05-25', '1943-05-25', 'Sorry, Wrong Number', 46, 'suspense', 'cast', 'Mrs. Stevenson']]] },
    'search/people/mo.json': { fields: ['id', 'name', 'episodes', 'art'],
      rows: [['fx:1', 'Agnes Moorehead', 1, null], ['fx:2', 'Moore Jones', 3, null]] },
  };
  globalThis.fetch = async (url) => {
    const path = String(url).replace(/^.*?\/data\//, '');
    if (!(path in files)) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => files[path] };
  };
  try {
    const p = await API.personPage('fx:1');
    assertEq(p.name, 'Agnes Moorehead');
    assertEq(p.credits[0].character, 'Mrs. Stevenson', 'positional credit rows become named');
    assertEq(p.credits[0].series, 'suspense');
    assertEq(await API.personPage('fx:none'), null, 'control: a person with no shard is not served');
    const found = await API.searchPeople('moore agn');
    assertEq(found.rows.map(r => r.id).join(','), 'fx:1', 'every word a word prefix');
    assertEq((await API.searchPeople('moore')).rows.map(r => r.id).join(','), 'fx:1,fx:2', 'published order kept');
    assertEq((await API.searchPeople('oore')).total, 0, 'control: never substring');
  } finally {
    globalThis.fetch = real;
  }
});

test('search text: dates and snippets hold to catalog/tests/golden/search_text.json', () => {
  if (typeof require === 'undefined') return;
  const g = JSON.parse(require('node:fs').readFileSync(__dirname + '/../catalog/tests/golden/search_text.json', 'utf-8'));
  for (const c of g.dates) {
    const d = API.dateQuery(c.q);
    assertEq(d ? d.prefix : null, c.prefix, `date of ${c.q}`);
    if (d) {
      assertEq(d.rest, c.rest, `rest of ${c.q}`);
      assertEq(API.dateLabel(d.prefix), c.label, `label of ${c.q}`);
    }
  }
  for (const c of g.snippets.cases) {
    assertEq(API.transcriptSnippet(g.snippets.text, c.words, g.snippets.max), c.snippet, `snippet for ${c.words}`);
  }
});

test('searchSaidNumbers and searchAired read search/said and search/dates', async () => {
  const files = {
    'manifest.json': { search: { docChunk: 500, minWord: 2, saidMinWord: 3 } },
    'search/said/za.json': { zanzibar: [2, 5], zany: [4] },
    'search/said/ph.json': { phone: [4, 3] },
    'search/terms/su.json': { suspense: [2, 5] },
    'search/dates/1943.json': { fields: ['id', 'title', 'date', 'series', 'doc'], rows: [
      ['a|1943-05-25', 'Sorry', '1943-05-25', 'suspense', 2], ['b|1943-06-01', 'Loop', '1943-06-01', 'other', 3],
      ['c|1943-06-08', 'Late', '1943-06-08', 'suspense', 7]] },
  };
  const get = async (p) => {
    if (p in files) return files[p];
    throw Object.assign(new Error(p), { kind: 'missing' });
  };
  assertEq((await API.searchSaidNumbers('zan', get)).join(','), '2,4,7', 'word prefix, every term, ascending');
  assertEq((await API.searchSaidNumbers('zan phone', get)).join(','), '4,7', 'every word must be said');
  assertEq((await API.searchSaidNumbers('of zanz', get)).join(','), '2,7', 'a word under saidMinWord is not searched');
  assertEq((await API.searchSaidNumbers('anzi', get)).length, 0, 'control: never substring');
  assertEq((await API.searchSaidNumbers('of', get)).length, 0, 'control: only short words, nothing searched');
  const june = await API.searchAired('June 1943', get);
  assertEq(june.prefix, '1943-06');
  assertEq(june.rows.map(r => r.id).join(','), 'b|1943-06-01,c|1943-06-08', 'the month, oldest first');
  assertEq((await API.searchAired('1943-05-25', get)).rows.map(r => r.id).join(','), 'a|1943-05-25', 'the day');
  assertEq((await API.searchAired('1944', get)).rows.length, 0, 'control: a year with no file is empty');
  assertEq((await API.searchAired('Suspense 1943', get)).rows.map(r => r.id).join(','), 'a|1943-05-25,c|1943-06-08',
    'the other words narrow the date by title, series, people');
  assertEq(await API.searchAired('sorry wrong', get), null, 'control: no date named, no section');
});

// MEASURES (feature): an episode's night reads in the order it aired, with this episode in its place
// IF RED (2): fix before merging; the schedule would be out of order or name the wrong night
// SEEN RED: js/api.js: `lastIfNone(a.airTime, b.airTime) || ` -> ``
test('that night is ordered by hour, network, then show, this episode among them (contract §3.3b)', async () => {
  if (typeof require === 'undefined') return;
  const g = JSON.parse(require('node:fs').readFileSync(__dirname + '/../catalog/tests/golden/that_night.json', 'utf-8'));
  const all = [...g.episodes, { ...g.alone, title: 'Alone', network: 'NBC', airTime: '20:00' }];
  const files = {
    'index/series.json': { fields: ['key', 'name'], rows: g.episodes.map(e => [e.series, e.name]) },
    'search/dates/1948.json': { fields: ['id', 'title', 'date', 'series', 'doc', 'network', 'airTime'],
      rows: all.map((e, i) => [e.id, e.title, e.date || g.date, e.series, i, e.network, e.airTime]) },
  };
  const get = async (p) => {
    if (p in files) return files[p];
    throw Object.assign(new Error(p), { kind: 'missing' });
  };
  const rows = await API.sameDay(g.date, g.self, get);
  assertEq(rows.map(r => r.id).join(','), g.order.join(','), 'hour, network, name; no hour last');
  assertEq(rows.map(r => API.hourET(r.airTime)).join(','), g.hours.join(','), 'an hour only where the data has one');
  assertEq(rows.filter(r => r.id === g.self).length, 1, 'this episode once');
  assertEq((await API.sameDay(g.alone.date, g.alone.id, get)).length, 0, 'control: a night of one is drawn nowhere');
  assertEq((await API.sameDay(g.date, 'x', get)).length, 0, 'control: an episode that is not on the date');
  assertEq((await API.sameDay('1948-11', g.self, get)).length, 0, 'control: a month is not a day');
  assertEq((await API.sameDay(null, g.self, get)).length, 0, 'control: undated has none');
  assertEq((await API.sameDay('1950-01-01', g.self, get)).length, 0, 'control: a year with no file');
  for (const w of g.windows) {
    const list = Array.from({ length: w.count }, (_, i) => ({ id: String(i) }));
    const got = API.nightWindow(list, String(w.self));
    assertEq(got.from, w.from, `window of ${w.count} with this one at ${w.self}`);
    assertEq(got.shown.some(r => r.id === String(w.self)), true, 'this episode is in the first view');
    assertEq(got.more, w.count > 12);
  }
});

// Plain JS has no compiler: every API.x a script calls must be exported.
test('every API.x called in js/*.js is exported', () => {
  if (typeof require === 'undefined') return;
  const fs = require('node:fs');
  const called = new Set();
  for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && !f.endsWith('.test.js'))) {
    for (const m of fs.readFileSync(__dirname + '/' + f, 'utf-8').matchAll(/\bAPI\.([A-Za-z]+)/g)) called.add(m[1]);
  }
  const missing = [...called].filter(n => !(n in API));
  assertEq(missing.join(','), '');
});

test('the offline line comes with no network and goes when it returns; ?offline=1 holds it (WEB-DESIGN §7.3)', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const setOnline = (v) => Object.defineProperty(globalThis, 'navigator', { value: { onLine: v }, configurable: true });
  try {
    setOnline(false);
    assertEq(API.offlineLine(), 'You are offline.', 'offline shows the line');
    assertEq(API.isOffline(), true);
    setOnline(true);
    assertEq(API.offlineLine(), null, 'back online, the line goes');
    if (typeof require === 'function') {
      const vm = require('node:vm');
      const src = require('node:fs').readFileSync(__dirname + '/api.js', 'utf-8');
      const door = (search) => {
        const ctx = vm.createContext({ URL, URLSearchParams, AbortSignal, setTimeout, navigator: { onLine: true },
          location: { protocol: 'http:', href: 'http://localhost/', search } });
        vm.runInContext(src + ';globalThis.API = API;', ctx);
        return ctx.API;
      };
      assertEq(door('?offline=1').offlineLine(), 'You are offline.', 'the door holds the line while the network is up');
      assertEq(door('?view=home').offlineLine(), null, 'control: no door, no line');
    }
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had); else delete globalThis.navigator;
  }
});

test('cropBlobURL draws the face square into the canvas, or keeps the plain URL', async () => {
  const art = API.artOf(['https://x/A.jpg', 1000, 500, null, null, [0.5, 0.2, 0.1, 0.2]]);
  const calls = [];
  const env = (ok) => ({
    fetch: async (u, o) => { calls.push([u, o.mode]); return { ok, blob: async () => 'b' }; },
    createImageBitmap: async () => ({ width: 1000, height: 500 }),
    canvas: () => ({ getContext: () => ({ drawImage: (...a) => calls.push(a) }), toBlob: (cb) => cb('png') }),
    createObjectURL: () => 'blob:crop',
  });
  assertEq(await API.cropBlobURL(art, 500, env(true)), 'blob:crop');
  assertEq(calls[0][1], 'cors', 'a CORS fetch, so the canvas stays readable');
  const d = calls[1];
  assertEq([d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8]].map(v => Math.round(v)).join(','), '450,50,200,200,0,0,500,500', 'the cropRect square');
  assertEq(await API.cropBlobURL(art, 500, env(false)), null, 'control: a refused fetch keeps the plain URL');
  const wide = API.artOf(['https://x/A.jpg', 1000, 500, null, null]);
  assertEq(await API.cropBlobURL(wide, 500, env(true)), null, 'control: nothing to crop');
});

test('path links route to the app query; shared links are the path form (DEEP_LINKS.md)', () => {
  assertEq(API.pathQuery('/series/gunsmoke').get('series'), 'gunsmoke');
  assertEq(API.pathQuery('/episode/gunsmoke%7C1954-01-30').get('item'), 'gunsmoke|1954-01-30');
  assertEq(API.pathQuery('/episode/a%7Cb/').get('item'), 'a|b', 'trailing slash');
  assertEq(API.pathQuery('/'), null);
  assertEq(API.pathQuery('/person/x'), null);
  assertEq(API.pathQuery('/series/%E0%A4%A'), null, 'malformed escape');
  assertEq(API.shareLink('series', 'a b'), '/series/a%20b');
  assertEq(API.shareLink('episode', 'gunsmoke|1954-01-30'), '/episode/gunsmoke%7C1954-01-30');
  assertEq(API.pathQuery(API.shareLink('episode', 'x|y z')).get('item'), 'x|y z', 'round trip');
});

test('dates: no ISO date reaches the screen, and the catalog precision stays (owner 2026-10-31, R1)', () => {
  assertEq(API.mediumDate('1949-09-17'), 'Sep 17, 1949', 'a full day is the medium form');
  assertEq(API.mediumDate('1949-09'), 'Sep 1949', 'a month stays a month');
  assertEq(API.mediumDate('1949'), '1949', 'a year stays a year');
  assertEq(API.mediumDate(null), '', 'no date is nothing');
  assertEq(API.mediumDate('1947-13-40'), '1947-13-40', 'a date that is no day is shown as stored, never invented');
  assertEq(API.mediumDate('1939-02-29'), 'Feb 1939', 'a day the month does not have is not shown, raw or otherwise');
  assertEq(API.titleDates('Abbott & Costello (1947-04-14)'), 'Abbott & Costello (Apr 14, 1947)', 'a title that carries an ISO date');
});

test('recordings: a copy is named from data or by position, never by an archive.org identifier', () => {
  const ids = ['OTRR_Suspense_Singles', 'Suspense420617TheBurningCourt', 'AnthonyBerkeleyThePoisonedChocolatesCaseBBCSNT198'];
  ids.forEach(id => assert(API.looksLikeIdentifier(id), `control: ${id} is identifier-shaped`));
  ids.forEach((id, i) => {
    const rec = { archiveId: id, kbps: 128, label: i === 0 ? id : null };
    const drawn = `${API.recordingLabel(rec, i)} ${API.recordingFacts(rec, i === 0, '30 min', {}, '')}`;
    assert(!API.looksLikeIdentifier(drawn), `identifier on screen: ${drawn}`);
    assert(!drawn.includes(id), `identifier on screen: ${drawn}`);
  });
  assertEq(API.recordingLabel({ archiveId: 'x' }, 0), 'Best copy', 'no label and no facts: never "Recording N"');
  assertEq(API.recordingLabel({ archiveId: 'x' }, 1), 'Another copy');
  assertEq(API.recordingLabel({ kbps: 64 }, 1, '29 min'), '64 kbps \u00b7 29 min', 'no label: the copy\'s distinguishing facts');
  assertEq(API.recordingFacts({ kbps: 64 }, false, '29 min', {}, '', false), '', 'a fact-named copy does not say its facts twice');
  assertEq(API.recordingLabel({ label: 'Old Time Radio Researchers' }, 1), 'Old Time Radio Researchers', 'a clean label wins');
  assertEq(API.recordingFacts({ kbps: 128 }, true, '30 min', {}, ''), 'Best copy · 128 kbps · 30 min');
});

test('about: paragraphs split on blank lines; no source link means no About; links are http(s) only', () => {
  const about = { text: 'One.\n\nTwo.\n\n\n  Three. ', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Suspense_(radio_drama)', license: 'CC BY-SA 4.0' };
  assertEq(API.aboutParagraphs(about).length, 3);
  assertEq(API.aboutLink(about), about.url);
  assertEq(API.aboutLink({ ...about, url: 'javascript:alert(1)' }), null, 'a script URL is no link');
  assertEq(API.aboutLink({ text: '', url: about.url }), null, 'no text, no About');
  assertEq(API.aboutParagraphs(undefined).length, 0);
  assertEq(API.safeLink('https://archive.org/details/x'), 'https://archive.org/details/x');
  assertEq(API.safeLink('javascript:1'), null);
  assertEq(API.safeLink(null), null);
});

test('show facts: years, network, star, count; blanks drop out', () => {
  assertEq(API.showFacts({ networks: 'CBS, NBC', network: 'CBS', star: 'William Conrad' }, '1952\u20131961', '544 episodes').join('|'), '1952\u20131961|CBS|with William Conrad|544 episodes');
  assertEq(API.showFacts({ networks: 'CBS, NBC, AFRS' }, '1935\u20131955', '9 episodes').join('|'), '1935\u20131955|9 episodes');
  assertEq(API.showFacts({}, '', '3 episodes').join('|'), 'Undated|3 episodes');
});

test('the play library: the index when published, the bundle when not; a script from its own file (WEB-DESIGN §4.15, §4.16)', async () => {
  const bundle = { scripts: [{ id: 'gut-1', revision: 'a', title: 'One', lines: [{ id: 'L0001', kind: 'speech', role: 'A', parts: [{ say: 'x' }] }] }] };
  const index = { format: 1, plays: [{ id: 'gut-1', title: 'One', path: 'scripts/gut-1.json', voices: 2 }, { id: 'gut-2', title: 'Two', path: 'scripts/gut-2.json', voices: 3 }] };
  const files = { 'plays/castable-scripts.json': bundle, 'plays/library/index.json': index,
                  'plays/library/scripts/gut-2.json': { format: 1, scripts: [{ id: 'gut-2', title: 'Two', lines: [] }] } };
  const seen = [];
  const get = async (p) => { seen.push(p); if (!(p in files)) throw new API.DataError('missing', p); return files[p]; };
  assertEq((await API.playLibrary(get)).map(p => p.id).join(), 'gut-1,gut-2', 'the index rows');
  assert(!seen.includes('plays/castable-scripts.json'), 'the bundle is not read for the list');
  assertEq((await API.playScript('gut-2', get)).title, 'Two', 'a script from the library file');
  assertEq((await API.playScript('gut-1', get)).lines.length, 1, 'a script the library file lacks comes from the bundle');
  assertEq(await API.playScript('gut-9', get), null, 'neither has it: null');
  delete files['plays/library/index.json'];
  assertEq((await API.playLibrary(get)).map(p => p.id).join(), 'gut-1', 'no index: the bundle');
  assertEq((await API.playScript('gut-1', get)).title, 'One', 'and its scripts');
  const offline = async (p) => { if (p.startsWith('plays/library/scripts/')) throw new API.DataError('offline', p); return get(p); };
  files['plays/library/index.json'] = index;
  let threw = null;
  try { await API.playScript('gut-2', offline); } catch (e) { threw = e.kind; }
  assertEq(threw, 'offline', 'a library script that cannot load and is not bundled reports why');
});

// Decision 092: the filters over a query (Search = the field over Browse's filters).
const F0 = { script: false, genre: '', decade: '', network: '', sort: 'popular', singles: null };
const SHOWS = [
  { key: 'gunsmoke', name: 'Gunsmoke', genre: 'western', first: '1952-04-26', networks: 'CBS', episodes: 400, kind: 'series', hasScript: true },
  { key: 'lone', name: 'The Lone Ranger', genre: 'western', first: '1933-01-30', networks: 'ABC, Mutual', episodes: 300, kind: 'series', hasScript: false },
  { key: 'gang', name: 'Gangbusters', genre: 'drama', first: '1936-07-20', networks: 'CBS', episodes: 200, kind: 'series', hasScript: false },
  { key: 'one', name: 'Gun One-Off', genre: null, first: null, networks: null, episodes: 1, kind: 'series', hasScript: false },
];
test('search filters: no filter keeps every series, singles included when singles is null', () => {
  assertEq(API.browseFilter(SHOWS, F0).length, 4);
  assertEq(API.browseFilter(SHOWS, { ...F0, singles: false }).length, 3, 'the browse list leaves singles out');
  assert(!API.filterActive(F0) && !API.filterActive({ ...F0, sort: 'name', singles: true }), 'sort and singles do not narrow');
});
test('search filters: genre, network, decade and script narrow the series', () => {
  assertEq(API.browseFilter(SHOWS, { ...F0, genre: 'western' }).length, 2);
  assertEq(API.browseFilter(SHOWS, { ...F0, network: 'Mutual' }).map(s => s.key).join(), 'lone');
  assertEq(API.browseFilter(SHOWS, { ...F0, decade: '1950' }).map(s => s.key).join(), 'gunsmoke');
  assertEq(API.browseFilter([{ key: 'run', first: '1949-04-26', last: '1961-06-18', kind: 'series' }], { ...F0, decade: '1950' }).length, 1,
    'a run counts in every decade it was on the air, as Apple and Android count it');
  assertEq(API.decadesOf({ first: '1949-04-26', last: '1961-06-18' }).join(), '1940,1950,1960');
  assertEq(API.decadesOf({ first: '1944', last: null }).join(), '1940', 'no last date: the first decade alone');
  assertEq(API.browseFilter(SHOWS, { ...F0, script: true }).map(s => s.key).join(), 'gunsmoke');
});
test('search filters: a facet counts against the others, never its own choice', () => {
  const f = { ...F0, genre: 'western', decade: '1950' };
  const genres = new Set(API.browseFilter(SHOWS, f, 'genre').map(s => s.genre));
  assertEq([...genres].join(), 'western', 'only the decade-matching genre is offered, no zero choice');
  assertEq(API.browseFilter(SHOWS, f, 'decade').length, 2, 'both westerns offer their decades');
  assertEq(API.browseFilter(SHOWS, f).length, 1);
});
test('search filters: an episode follows its series and its own air date', () => {
  const [gun, lone] = SHOWS;
  assert(API.episodeKept(null, { date: '1955-01-01' }, F0), 'no filter keeps everything, even an unknown series');
  assert(!API.episodeKept(null, { date: '1955-01-01' }, { ...F0, genre: 'western' }), 'an unknown series cannot pass a filter');
  assert(API.episodeKept(gun, { date: '1955-01-01' }, { ...F0, genre: 'western' }), 'series genre');
  assert(!API.episodeKept(gun, { date: '1955-01-01' }, { ...F0, genre: 'drama' }), 'wrong genre');
  assert(!API.episodeKept(lone, { date: '1950-01-01' }, { ...F0, script: true }), 'series has no script');
  assert(API.episodeKept(lone, { date: '1955-03-04' }, { ...F0, decade: '1950' }), 'the episode, not the series, sets the decade');
  assert(!API.episodeKept(lone, { date: '1938-03-04' }, { ...F0, decade: '1950' }), 'episode outside the decade');
  assert(!API.episodeKept(lone, { date: null }, { ...F0, decade: '1950' }), 'an undated episode has no decade');
});
test('search filters: Sort orders the series', () => {
  assertEq(API.sortSeries([...SHOWS], 'name').map(s => s.key).join(), 'gang,one,gunsmoke,lone');
  assertEq(API.sortSeries([...SHOWS], 'first').map(s => s.key)[0], 'lone', 'oldest first');
  assertEq(API.sortSeries([...SHOWS], 'count').map(s => s.key)[0], 'gunsmoke');
});

test('a show\'s Play: resume the started one, else the next after the last played, else the first dated (WL-13)', () => {
  const eps = [{ id: 'a', date: '1940-01-01', url: 'u1', length: 100 }, { id: 'b', date: '1940-01-08', url: 'u2', length: 100 },
    { id: 'c', date: '1940-01-15', url: 'u3', length: 100 }, { id: 'n', date: null, url: 'u4' }, { id: 'x', date: '1939-01-01', url: null }];
  const none = () => 0;
  assertEq(JSON.stringify(API.showPlayTarget(eps, [], none)), JSON.stringify({ ep: eps[0], kind: 'first' }), 'an unstarted show plays its first dated recording');
  assertEq(API.showPlayTarget(eps, [{ id: 'b' }, { id: 'a' }], (id) => (id === 'a' ? 40 : 0)).kind, 'resume', 'a started episode resumes');
  assertEq(API.showPlayTarget(eps, [{ id: 'b' }, { id: 'a' }], (id) => (id === 'a' ? 40 : 0)).ep.id, 'a', 'the one that was started');
  assertEq(JSON.stringify(API.showPlayTarget(eps, [{ id: 'b' }, { id: 'a' }], none)), JSON.stringify({ ep: eps[2], kind: 'next' }), 'else the one after the last played');
  assertEq(JSON.stringify(API.showPlayTarget(eps, [{ id: 'n' }], none)), JSON.stringify({ ep: eps[0], kind: 'first' }), 'nothing follows the undated tail: back to the first');
  assertEq(JSON.stringify(API.showPlayTarget([{ id: 'x', url: null }], [], none)), JSON.stringify(null), 'no recording, no Play');
});

test('stale tab: past the last slot refetches the stations once, and dropCatalog reads the network again (WL-19)', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  const slot = (a, b) => ({ utc_start: a, utc_end: b });
  const old = { stations: [{ genre: 'g', name: 'N', slots: [slot('2026-01-01T00:00:00Z', '2026-01-04T00:00:00Z')] }] };
  const fresh = { stations: [{ genre: 'g', name: 'N', slots: [slot('2026-01-04T00:00:00Z', '2026-01-08T00:00:00Z')] }] };
  globalThis.fetch = async (url) => { calls.push(String(url)); const body = calls.length === 1 ? old : fresh; return { ok: true, status: 200, json: async () => body }; };
  try {
    API.dropCatalog();
    const now = Date.parse('2026-01-05T00:00:00Z');
    const list = await API.stations(now);
    assertEq(calls.length, 2, 'a station list that ended before now is fetched again');
    assertEq(list[0].slots[0].utc_start, '2026-01-04T00:00:00Z', 'the fresh list is what comes back');
    await API.stations(now);
    assertEq(calls.length, 2, 'control: a current list is served from the page, not refetched');
    API.dropCatalog();
    await API.stations(now);
    assertEq(calls.length, 3, 'dropCatalog makes the next read go to the network');
  } finally { globalThis.fetch = realFetch; API.dropCatalog(); }
});

// --- RUNNER ----------------------------------------------------------

// MEASURES (feature): a listener sees the date, the hour in ET, the network, and who paid, the same on every platform
// IF RED (2): fix before merging; an episode page would state the night wrongly
// SEEN RED: js/api.js: `'AM' : 'PM'} ET` -> `'AM' : 'PM'}`
test('broadcast facts hold to catalog/tests/golden/broadcast_facts.json (bible B12); an older row names no hour', () => {
  const g = JSON.parse(require('node:fs').readFileSync(__dirname + '/../catalog/tests/golden/broadcast_facts.json', 'utf-8'));
  for (const c of g.facts) {
    assertEq(JSON.stringify(API.episodeFacts(c, c.date, c.length)), JSON.stringify(c.want), c.name);
  }
  for (const c of g.history) assertEq(API.runLine(c.run), c.want, c.name);
  for (const c of g.kinds) assertEq(API.kindLine(c.kind), c.want, `kind ${c.kind}`);
  assertEq(API.recordingFacts({ variant: 'AFRS' }, false, null, { AFRS: 'Armed Forces Radio rebroadcast' }, 'Partial', true, 'audition'),
           'Audition \u00b7 Armed Forces Radio rebroadcast', 'the kind joins the copy labels');
  assertEq(JSON.stringify(API.episodeFacts({ network: 'CBS' }, 'May 25, 1943', '30 min')), JSON.stringify(['May 25, 1943', 'CBS', '30 min']), 'control: a catalog without the fields');
});

// MEASURES (feature): pressing a run in a show's history opens that run's broadcasts and no others; a row the
// catalog gave no count opens nothing
// IF RED (2): fix before merging; the count beside a row would not be the list it opens
// SEEN RED: js/api.js: `!unaired.has(e.id) && ` -> ``
// SEEN RED: js/api.js: `&& (run.days || []).includes(RUN_WEEK[` -> `;`
test('a history run holds the episodes of its own days (golden runEpisodes, bible B25)', () => {
  const g = JSON.parse(require('node:fs').readFileSync(__dirname + '/../catalog/tests/golden/broadcast_facts.json', 'utf-8'));
  for (const c of g.runEpisodes) {
    c.runs.forEach((run, i) => assertEq(JSON.stringify(API.runEpisodes({ ...run, count: c.want[i].length }, c.episodes).map(e => e.id)), JSON.stringify(c.want[i]), c.name));
    assertEq(API.runEpisodes(c.runs[0], c.episodes).length, 0, 'control: a catalog without count');
  }
});

async function run() {
  let passed = 0, failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (e) {
      console.error(`✗ ${name}: ${e.name}: ${e.message}`);
      failed++;
    }
  }
  const summary = `${passed} passed, ${failed} failed`;
  console.log(summary);
  if (typeof document !== 'undefined') {
    const el = document.createElement('pre');
    el.textContent = summary;
    document.body.appendChild(el);
  }
  if (typeof process !== 'undefined' && failed > 0) process.exit(1);
}

// Auto-run in browser; explicit invocation in node.
if (typeof window !== 'undefined') {
  window.addEventListener('load', run);
} else {
  run();
}
