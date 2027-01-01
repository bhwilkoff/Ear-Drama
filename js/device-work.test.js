/**
 * My work on this device (H7, PLAYS-DESIGN §12.12) against the SHIPPED js/device-work.js and the real
 * stores over memory backends: what is listed and who made it, the counts the confirmation names,
 * Delete per item, and Clear this device leaving nothing of the making.
 *   node js/device-work.test.js
 * Broken by hand: eraseAll skipping the scripts, and countsLine dropping the takes, each fail a check.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const heardStore = new Map();
globalThis.localStorage = { getItem: (k) => (heardStore.has(k) ? heardStore.get(k) : null), setItem: (k, v) => heardStore.set(k, String(v)), removeItem: (k) => heardStore.delete(k) };
const JS = process.env.DEVICE_WORK_JS_DIR || __dirname;
for (const f of ['plays-core.js', 'plays-store.js', 'own-core.js', 'own-store.js', 'device-work.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(f === 'device-work.js' ? JS : __dirname, f), 'utf8'), { filename: f });
}
const C = vm.runInThisContext('PlaysCore');
const PlayStore = vm.runInThisContext('PlayStore');
const OwnScripts = vm.runInThisContext('OwnScripts');
const DeviceWork = vm.runInThisContext('DeviceWork');

let passes = 0, failures = 0;
const eq = (a, b, name) => {
  const pass = JSON.stringify(a) === JSON.stringify(b);
  if (pass) passes++; else { failures++; console.log(`FAIL ${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); }
};

const script = (id) => ({ id, title: `Play ${id}`, revision: 1, lines: [
  { id: 'L1', kind: 'speech', role: 'ANNA', parts: [{ say: 'Who is there?' }] },
  { id: 'L2', kind: 'speech', role: 'BEN', parts: [{ say: 'Only me.' }] }] });

async function fixture() {
  const backend = PlayStore.memoryBackend();
  const plays = PlayStore.open(backend);
  const own = OwnScripts.open({ backend: PlayStore.memoryBackend() });
  const a = await plays.create(script('s1'));
  a.takes.push({ id: 't1', lineID: 'L1', file: 't1.wav' }, { id: 't2', lineID: 'L2', file: 't2.wav' });
  a.parts['role:ANNA'] = { status: 'done', performer: 'Dee' };
  await plays.save(a);
  await backend.put(`${a.id}/takes/t1.wav`, new ArrayBuffer(2000));
  await backend.put(`${a.id}/takes/t2.wav`, new ArrayBuffer(3000));
  const r = await plays.create(script('s2'));
  r.room = 'ROOM1';
  r.takes.push({ id: 't3', lineID: 'L1', file: 't3.wav' });
  await plays.save(r);
  await backend.put(`${r.id}/takes/t3.wav`, new ArrayBuffer(500));
  const sc = await own.create({ title: 'My script', text: 'ANNA: Who is there?\nBEN: Only me.' });
  const sounds = { mine: async () => [{ id: 'z1', name: 'Rain', bytes: 9000 }], removeOwn: async () => { sounds.gone = true; } };
  return { plays, own, sounds, a, r, sc, backend };
}

(async () => {
  const f = await fixture();
  const inv = await DeviceWork.inventory({ plays: f.plays, own: f.own, sounds: f.sounds, name: 'Sam' });
  eq(inv.items.map(i => i.kind).sort(), ['drama', 'reading', 'script', 'sound'], 'an ear drama, a reading, a script and a sound are listed');
  const drama = inv.items.find(i => i.kind === 'drama');
  eq([drama.maker, drama.takes, drama.bytes > 5000], ['Dee', 2, true], 'a drama names its performer, its takes and counts its bytes');
  eq(inv.items.find(i => i.kind === 'reading').maker, 'Sam', 'a reading with no named performer is the person at this device');
  eq(inv.counts, { drama: 1, reading: 1, take: 3, script: 1, sound: 1 }, 'counts name each kind and every take');
  eq(DeviceWork.countsLine(inv.counts), '1 ear drama, 1 reading, 3 takes, 1 script, 1 sound', 'the confirmation names the counts');
  eq(DeviceWork.countsLine({ drama: 2, reading: 0, take: 0, script: 0, sound: 0 }), '2 ear dramas', 'a zero is not named');
  eq([DeviceWork.sizeText(900), DeviceWork.sizeText(2500), DeviceWork.sizeText(3400000)], ['900 B', '3 KB', '3.4 MB'], 'sizes read plainly');

  await DeviceWork.eraseOne(f, drama);
  eq((await f.backend.keys(`${f.a.id}/`)).length, 0, 'Delete removes the ear drama and its takes');
  eq((await f.backend.keys(`${f.r.id}/`)).length > 0, true, 'Delete leaves the others');
  const sound = inv.items.find(i => i.kind === 'sound');
  await DeviceWork.eraseOne(f, sound);
  eq(f.sounds.gone, true, 'Delete reaches an own sound');

  const store = new Map([['ed.marks.x', '{}'], ['ed.readName', 'Sam'], ['other', '1']]);
  const storage = { get length() { return store.size; }, key: (i) => [...store.keys()][i], removeItem: (k) => store.delete(k) };
  await f.backend.put('sounds/mine/z1.json', '{}');
  await DeviceWork.eraseAll({ plays: f.plays, own: f.own, storage });
  eq(await f.backend.keys(), [], 'Clear this device empties the files');
  eq((await f.own.list()).length, 0, 'Clear this device removes the scripts');
  eq([...store.keys()], ['other'], 'Clear this device removes marks and the name, and nothing else');

  // Clear this device takes the listening with the making: one history row and one ear drama, both gone; history alone too.
  for (const f of ['store.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f });
  const Store = vm.runInThisContext('Store');
  for (const withDrama of [true, false]) {
    const plays = PlayStore.open(PlayStore.memoryBackend());
    if (withDrama) { const p = await plays.create(script('s9')); p.takes.push({ id: 't9', lineID: 'L1', file: 't9.wav' }); await plays.save(p); }
    Store.addHistory({ id: 'gunsmoke|1952-01-01', series: 'gunsmoke' });
    const { counts } = await DeviceWork.inventory({ plays });
    eq(DeviceWork.countsLine({ ...counts, ...DeviceWork.heard(Store) }), withDrama ? '1 episode of history, 1 ear drama, 1 take' : '1 episode of history', 'the confirmation counts the history');
    await DeviceWork.eraseAll({ plays, listening: Store });
    eq([Store.history().length, (await plays.backend.keys()).length], [0, 0], 'Clear this device removes the history and the ear drama');
  }

  // Sign-out's Clear runs the same erase, listening included, or the reload would save the playing episode's place again.
  const eraser = /AccountUI\.setEraser\(async \(\) => \{ (.*) \}\);/.exec(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'));
  let asked = null;
  await new Function('DeviceWork', 'deviceStores', 'Store', 'location', `return (async () => { ${eraser[1]} })()`)(
    { eraseAll: async (x) => { asked = x; } }, async () => ({ plays: 1 }), 'the listening', { reload() {} });
  eq(asked && asked.listening, 'the listening', 'sign-out Clear erases the listening too');

  console.log(failures ? `FAIL ${failures} of ${passes + failures}` : `PASS ${passes} checks`);
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
