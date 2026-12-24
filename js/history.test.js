/**
 * History's Remove and Clear history (js/store.js), against what sync would send.
 *
 *   node js/history.test.js
 */
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert');

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
vm.runInThisContext(fs.readFileSync(`${__dirname}/store.js`, 'utf-8') + '\nglobalThis.Store = Store;', { filename: 'store.js' });

function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); } catch (e) { console.log(`✗ ${name}\n${e.stack}`); process.exitCode = 1; }
}

// MEASURES (feature): on the web, Remove and Clear history take the episode and its saved place away, here and on other devices
// IF RED (3): stop the release; removed listening would stay or come back from the account
// SEEN RED: js/store.js: `stamp('h', id, { del: 1 });` -> `stamp('h', id, { del: 0 });`
test('Remove and Clear history take the episode and its saved place, and send markers', () => {
  for (const id of ['a', 'b']) {
    Store.addHistory({ id });
    Store.savePosition(id, 100, 600);
  }
  Store.enqueue({ id: 'a' });

  Store.removeHistory('a');
  assert.deepStrictEqual(Store.history().map(x => x.id), ['b'], 'only the removed episode leaves the list');
  assert.strictEqual(Store.resumeAt('a'), 0, 'its saved place goes too');
  assert.strictEqual(Store.resumeAt('b'), 100, 'the other keeps its place');
  assert.ok(Store.inQueue('a'), 'the queue is not history');
  const sent = Store.syncUpload({ all: false, device: 'd' }).history;
  assert.deepStrictEqual(sent.map(r => [r.episode_id, r.deleted]).sort(), [['a', true], ['b', false]],
    'the removal is sent as a marker, not left out');

  Store.clearHistory();
  assert.strictEqual(Store.history().length, 0);
  assert.ok(Store.syncUpload({ all: false, device: 'd' }).history.every(r => r.deleted), 'Clear history sends markers');
});
