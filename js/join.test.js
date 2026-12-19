/**
 * The Join field's rule (js/join-core.js): a reading's code, a class's code or a pasted link each open
 * the right page, forgiving case, spaces and dashes, and nothing else opens anything. The codes are held
 * equal to the Worker's own normalizers, read from the SHIPPED worker files.
 *
 *   node js/join.test.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const J = require('./join-core.js');
const R = require('./read-core.js');

const eq = (typed, want, why) => assert.deepStrictEqual(J.target(typed), want, why || typed);
const room = (code, classCode = null) => ({ kind: 'room', code, classCode });

eq('7K3M9Q', room('7K3M9Q'));
eq('7k3m9q', room('7K3M9Q'), 'lower case');
eq(' 7k3 m9q ', room('7K3M9Q'), 'a space in the middle, as it is shown');
eq('7K3-M9Q', room('7K3M9Q'), 'a dash');
eq('oil 2ab', room('0112AB'), 'O is 0, I and L are 1');
eq('ABCD2345', { kind: 'class', code: 'ABCD2345' });
eq('abcd 2345', { kind: 'class', code: 'ABCD2345' }, 'a class code as it is shown');
eq('abcd-2345', { kind: 'class', code: 'ABCD2345' });
for (const bad of ['', '   ', '7K3M9', '7K3M9QA', 'ABCD23456', '7K3M9U', 'hello there', '!!!!!!']) eq(bad, null, `refused: "${bad}"`);

eq('https://eardrama.org/read/7K3M9Q', room('7K3M9Q'));
eq('eardrama.org/read/7k3m9q', room('7K3M9Q'), 'typed without https');
eq('www.eardrama.org/read/7K3M9Q', room('7K3M9Q'));
eq('https://eardrama.org/read/7K3M9Q#class=abcd2345', room('7K3M9Q', 'ABCD2345'), 'a class room link carries the class');
eq('https://eardrama.org/?read-room=7K3M9Q', room('7K3M9Q'), 'the query form');
eq('https://eardrama.org/parts#class=ABCD2345', { kind: 'class', code: 'ABCD2345' });
eq('https://eardrama.org/parts', { kind: 'link', href: '/parts' });
eq('https://eardrama.org/read/7K3M9Q?screen', { kind: 'link', href: '/read/7K3M9Q?screen' }, 'a screen link stays a screen');
eq('https://eardrama.org/invite#' + 'A'.repeat(43), { kind: 'link', href: '/invite#' + 'A'.repeat(43) });
eq('https://eardrama.org/?room=ABC123', { kind: 'link', href: '/?room=ABC123' }, 'Listen Together');
eq('https://example.com/read/7K3M9Q', null, 'another site opens nothing');
eq('javascript://eardrama.org/%0aalert(1)', null, 'only http and https');
assert.deepStrictEqual(J.target('http://localhost:8300/read/7K3M9Q', 'localhost:8300'), room('7K3M9Q'), "the page's own host");
assert.strictEqual(J.target('http://localhost:8300/read/7K3M9Q'), null, 'a local link on the site is refused');

assert.strictEqual(J.grouped('7K3M9Q'), '7K3 M9Q');
assert.strictEqual(J.grouped('ABCD2345'), 'ABCD 2345');
assert.strictEqual(J.spoken('7K3'), 'Code 7 K 3');
assert.strictEqual(J.roomLink('https://eardrama.org', '7K3M9Q'), 'https://eardrama.org/read/7K3M9Q');
assert.strictEqual(J.roomLink('https://eardrama.org', '7K3M9Q', 'ABCD2345'), 'https://eardrama.org/read/7K3M9Q#class=ABCD2345');
assert.strictEqual(J.partsLink('https://eardrama.org', 'ABCD2345'), 'https://eardrama.org/parts#class=ABCD2345');
assert.strictEqual(J.address('eardrama.org', 'read'), 'eardrama.org/read');
// Every link the card shares is one the field opens again.
eq(J.roomLink('https://eardrama.org', '7K3M9Q', 'ABCD2345'), room('7K3M9Q', 'ABCD2345'), 'round trip, a class room');
eq(J.partsLink('https://eardrama.org', 'ABCD2345'), { kind: 'class', code: 'ABCD2345' }, 'round trip, a class');

// The same codes as the read room's own normalizer and the Worker's.
for (const typed of ['7K3M9Q', '7k3 m9q', 'oil2ab', '7K3M9U', '7K3M9', 'ab_c1-23']) assert.strictEqual(J.roomCode(typed), R.normalizeCode(typed), `room code: ${typed}`);
const worker = fs.readFileSync(path.join(__dirname, '../worker/src/plays.js'), 'utf8');
assert.strictEqual(Number(/CLASS_CODE_LENGTH = (\d+)/.exec(worker)[1]), J.CLASS_LENGTH, "the Worker's class code length");
const normalizeClassCode = new Function(`return ${/export const normalizeClassCode = ([\s\S]*?);\n/.exec(worker)[1]}`)();
for (const typed of ['abcd 2345', 'OIL0-1234', 'ABCD2345']) assert.strictEqual(J.classCode(typed), normalizeClassCode(typed), `class code: ${typed}`);

// Seat cards (PLAYS-DESIGN §12.4): a PIN as typed, the refusal words, and 8 cards to a printed page.
assert.strictEqual(R.cleanPin('0427'), '0427');
assert.strictEqual(R.cleanPin(' 04 27 '), '0427', 'spaces forgiven');
for (const bad of ['', '427', '04271', 'o427', '04-27', null, undefined]) assert.strictEqual(R.cleanPin(bad), null, `refused PIN: ${bad}`);
const seats = fs.readFileSync(path.join(__dirname, '../worker/src/plays-seats.js'), 'utf8');
assert.ok(/const PIN = \/\^\[0-9\]\{4\}\$\/;/.test(seats), "the Worker's PIN is four digits too");
const words = {
  seat_pin_required: 'Type the PIN on your card.',
  seat_pin_wrong: 'No card has that PIN.',
  seat_pin_locked: 'Too many wrong PINs. Ask your teacher.',
  seat_cards_required: 'An under-13 class joins by seat card.',
  joining_locked: 'Joining is locked.',
};
for (const [code, line] of Object.entries(words)) assert.strictEqual(R.refusal(code), line, `refusal ${code}`);
for (const code of ['seat_pin_required', 'seat_pin_wrong', 'seat_pin_locked', 'seat_cards_required', 'joining_locked']) {
  assert.ok(seats.includes(`"${code}"`) || fs.readFileSync(path.join(__dirname, '../worker/src/plays.js'), 'utf8').includes(`"${code}"`), `the Worker answers ${code}`);
}
const pages = R.cardPages(Array.from({ length: 17 }, (_, i) => i));
assert.deepStrictEqual(pages.map((p) => p.length), [8, 8, 1], '8 cards a page');
assert.deepStrictEqual(R.cardPages([]), []);

console.log('join: PASS');
