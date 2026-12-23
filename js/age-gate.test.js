/**
 * The neutral age question (Decision 084): a birth year, only "under 13 or not" kept on the device.
 * Runs the SHIPPED js/age-gate.js.
 *
 *   node js/age-gate.test.js
 */
'use strict';
const assert = require('node:assert');

const mem = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); } },
  configurable: true, writable: true,
});
const session = new Map();
const sessionStorage = { getItem: (k) => (session.has(k) ? session.get(k) : null), setItem: (k, v) => { session.set(k, String(v)); }, removeItem: (k) => { session.delete(k); } };
globalThis.localStorage.removeItem = (k) => { mem.delete(k); };
globalThis.sessionStorage = sessionStorage;
globalThis.window = { localStorage: globalThis.localStorage, sessionStorage };
let account = null;
globalThis.API = { account: { signedIn: () => !!account, state: () => account } };
mem.set('ed.over13', '0');
const AgeGate = require('./age-gate.js');
assert.strictEqual(mem.has('ed.over13'), false, 'the old device-wide answer is deleted at load');

// The year a 12-year-old may share with a 13-year-old counts as under 13.
assert.strictEqual(AgeGate.isUnder13(2013, 2026), true, 'born 2013: may be 12 in 2026');
assert.strictEqual(AgeGate.isUnder13(2012, 2026), false, 'born 2012: 13 or 14 in 2026');
assert.strictEqual(AgeGate.isUnder13(2020, 2026), true);
assert.strictEqual(AgeGate.isUnder13(1960, 2026), false);
assert.strictEqual(AgeGate.stored(), null, 'nothing kept before the question');
// The answer is the person's (Decision 099): the session's when signed out, an account's own when signed in.
mem.set(AgeGate.KEY, '0');
assert.strictEqual(AgeGate.stored(), null, 'a device-wide answer is never read');
session.set(`${AgeGate.KEY}.session`, '0');
assert.strictEqual(AgeGate.stored(), false, 'signed out: the session\'s answer');
account = { user_id: 'A' };
assert.strictEqual(AgeGate.stored(), null, 'account A is asked, though the session answered');
mem.set(`${AgeGate.KEY}.A`, '0');
assert.strictEqual(AgeGate.stored(), false);
account = { user_id: 'B' };
assert.strictEqual(AgeGate.stored(), null, 'account B is asked after A answered under 13 on the same device');
mem.set(`${AgeGate.KEY}.B`, '1');
assert.strictEqual(AgeGate.stored(), true);
AgeGate.forget('A');
assert.strictEqual(mem.has(`${AgeGate.KEY}.A`), false, 'sign-out takes A\'s answer');
assert.strictEqual(session.size, 0, 'and the session\'s');
account = { user_id: 'A' };
assert.strictEqual(AgeGate.stored(), null, 'A signs in again and is asked again');
// The year is typed (PLAYS-DESIGN 2.16 rule 8): four digits, no default, within the last 120 years.
assert.strictEqual(AgeGate.yearOf('1985', 2026), 1985);
assert.strictEqual(AgeGate.yearOf(' 2013 ', 2026), 2013);
assert.strictEqual(AgeGate.yearOf('', 2026), null, 'nothing typed is no answer');
assert.strictEqual(AgeGate.yearOf('85', 2026), null, 'two digits are not a year');
assert.strictEqual(AgeGate.yearOf('2027', 2026), null, 'a year to come');
assert.strictEqual(AgeGate.yearOf('1900', 2026), null, 'more than 120 years back');
assert.strictEqual(AgeGate.yearOf('19a5', 2026), null);
// The question itself, driven: a typed year with no default and no list; only the boolean is kept and nothing is sent.
const made = [];
const el = (tag, attrs = {}, ...kids) => {
  const on = {};
  const node = { tag, ...attrs, kids, on, value: '', addEventListener: (t, f) => { on[t] = f; }, append: (...k) => { kids.push(...k); },
    remove() {}, showModal() {}, close() {}, focus() {} };
  made.push(node);
  return node;
};
globalThis.document = { body: { append() {} } };
const sent = [];
globalThis.fetch = async (url) => { sent.push(url); };
globalThis.XMLHttpRequest = function () { sent.push('XMLHttpRequest'); };
account = { user_id: 'C' };
Object.assign(globalThis.API, { plays: new Proxy({}, { get: (_, k) => () => sent.push(`API.plays.${String(k)}`) }),
  read: new Proxy({}, { get: (_, k) => () => sent.push(`API.read.${String(k)}`) }) });
mem.clear();
session.clear();
const answer = AgeGate.ask({ el });
const field = made.find((n) => n.tag === 'input');
const go = made.find((n) => n.tag === 'button' && n.type === 'submit');
assert.strictEqual(field.value, '', 'no default year');
assert.strictEqual(field.type, 'text', 'the year is typed');
assert.ok(!made.some((n) => n.tag === 'select' || n.tag === 'option'), 'no list of years to scroll (WK-18)');
assert.strictEqual(go.disabled, true, 'Continue waits for a year');
field.value = '1985';
field.on.input();
assert.strictEqual(go.disabled, false);
made.find((n) => n.tag === 'form').onsubmit({ preventDefault() {} });
answer.then((over) => {
  assert.strictEqual(over, true, 'born 1985 may share');
  assert.deepStrictEqual([...mem, ...session], [[`${AgeGate.KEY}.C`, '1']], 'only the boolean is kept, never the year');
  assert.deepStrictEqual(sent, [], 'the answer is never sent');
  console.log('age-gate: PASS');
});
