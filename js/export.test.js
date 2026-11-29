/**
 * Export (Human-Shaped principle 11): the JSON holds history, follows, queue, and takes; the CSV
 * quotes what needs it. Runs the SHIPPED js/store.js and js/export.js.
 *
 *   node js/export.test.js
 */
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert');

const mem = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); },
           removeItem: (k) => { mem.delete(k); }, clear: () => mem.clear() },
  configurable: true, writable: true,
});
vm.runInThisContext(fs.readFileSync(`${__dirname}/store.js`, 'utf-8'), { filename: 'store.js' });
const DataExport = require('./export.js');

const ep = (id, title) => ({ id, title, series: id.split('|')[0], seriesName: 'The "Quoted", Show', date: '1949-02-03' });
Store.addHistory(ep('a|1', 'One, with a comma'));
Store.savePosition('a|1', 600, 1800);
Store.addHistory(ep('a|2', 'Two'));
Store.enqueue(ep('a|3', 'Three'));
Store.toggleFollow({ key: 'a', name: 'A Show' });
const productions = [{ id: 'p1', title: 'Play', created: 1000, chosen: { l1: 't1' },
  takes: [{ id: 't1', lineID: 'l1' }, { id: 't2', lineID: 'l1' }] }];

const marks = [{ script: 'gut-5071', title: 'The Philanderer', revision: 'r1', line: 'L0009a', start: 11, end: 25, kind: 'highlight', text: 'Never mind why', hue: 'yellow', label: null, note: null, created: '2026-11-15T12:00:00.000Z', updated: '2026-11-15T12:00:00.000Z' }];
const data = DataExport.build(Store, productions, Date.parse('2026-10-30T12:00:00Z'), marks);
assert.strictEqual(data.exportedAt, '2026-10-30T12:00:00.000Z');
assert.deepStrictEqual(data.history.map(h => h.episode), ['a|2', 'a|1'], 'history, newest first');
assert.strictEqual(data.history[1].positionSeconds, 600, 'the resume point travels with the row');
assert.deepStrictEqual(data.following, [{ series: 'a', name: 'A Show' }]);
assert.deepStrictEqual(data.queue.map(q => [q.position, q.episode]), [[1, 'a|3']]);
assert.deepStrictEqual(data.takes[0].takes.map(t => [t.id, t.chosen]), [['t1', true], ['t2', false]]);
assert.deepStrictEqual(data.marks, marks, 'the script marks travel as given (MarksCore.exportRows)');
assert.ok(!('sound' in data.takes[0]), 'a production with no sound has no sound key');
const sound = { v: 1, lanes: { effects: { duckDb: -6 } }, slots: [{ id: 'S1', line: 'l1', piece: null, added: true, silent: false,
  sounds: [{ id: 'C1', src: { pack: 'eardrama-sounds-1', cue: 'thunder-close' }, at: 'after', startMs: 0, gainDb: 0, fadeInMs: 0, fadeOutMs: 0, loop: false, duckDb: null }] }] };
assert.deepStrictEqual(DataExport.build(Store, [{ ...productions[0], sound }]).takes[0].sound, sound, 'the sound cues travel with their production (B32 §5.1)');
assert.ok(!('range' in data.takes[0]), 'a whole-play production has no range key');
assert.deepStrictEqual(DataExport.build(Store, [{ ...productions[0], range: { from: 'l1', to: 'l2' } }]).takes[0].range, { from: 'l1', to: 'l2' }, 'a scene\'s production carries its range (PLAYS-DESIGN §2.12)');

const scripts = [{ id: 'own-1', title: 'Mine', source: 'Added by you', created: '2026-11-24T12:00:00.000Z', done: true, lines: [] }];
assert.deepStrictEqual(DataExport.build(Store, [], 0, [], scripts).scripts, scripts, 'the scripts the person added travel as given (OwnScripts.exportRows)');
assert.deepStrictEqual(data.scripts, [], 'none is an empty list');

assert.deepStrictEqual(data.radio, { on: false, pin: '', last: '' }, 'the radio keys are always present, Off by default (RADIOS-DESIGN §8.3)');
const radioRow = { on: true, pin: 'console', last: 'console' };
assert.deepStrictEqual(DataExport.build(Store, [], 0, [], [], [], radioRow).radio, radioRow, 'the three radio keys travel as stored');

const csv = DataExport.historyCsv(data).split('\r\n');
assert.strictEqual(csv[0], 'episode,title,seriesName,airDate,listenedAt,positionSeconds,durationSeconds');
assert.ok(csv[2].includes('"One, with a comma"'), 'a comma is quoted');
assert.ok(csv[2].includes('"The ""Quoted"", Show"'), 'a quote is doubled');
assert.strictEqual(csv.length, 4, 'header, two rows, trailing newline');

const empty = DataExport.build({ history: () => [], follows: () => [], queue: () => [], position: () => null }, []);
assert.deepStrictEqual([empty.history, empty.following, empty.queue, empty.takes, empty.marks], [[], [], [], [], []]);
assert.strictEqual(DataExport.historyCsv(empty), 'episode,title,seriesName,airDate,listenedAt,positionSeconds,durationSeconds\r\n');
console.log('export: all passed');
