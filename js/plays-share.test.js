/**
 * Plays phase 2 on the web (PLAYS-DESIGN §11.7, WEB-DESIGN §4.10a), run
 * against the SHIPPED js/plays-share.js with a stub Worker whose record
 * carries the fields worker/src/plays.js sends: the cast sheet the Worker
 * checks, the mirror of the Worker's claims, any open part claimable (C7),
 * the owner's uploads switch, no consent on upload and Publish shut until
 * the consent screen ships (Decision 072), never uploading a flagged take, bringing other
 * members' takes home without losing this person's unsent choice or keeping
 * a hidden one, invite links in both shapes, and Library's merged rows.
 * Nothing here plays or records sound.
 *   node js/plays-share.test.js
 *
 * Broken controls, 2026-10-24, each against a mutated copy of js/plays-share.js:
 *   upload() without the uploadsOpen check: "uploads off" fails (the upload endpoint is called).
 *   upload() asking consent only when none is stored (`!link.consented`): "a new consent version" fails.
 * 2026-10-28 (Decision 072):
 *   publishes ignored: "refused while the Worker cannot reach archive.org" fails.
 *   upload() calling api.agree() before sending: "asks no consent" fails.
 *   pending() keeping flagged takes in `send`: "a flagged take is never uploaded" fails.
 *   mirror() keeping another person's claim as recording: "the mirror" fails.
 *   canClaim() allowing a claim while a part records: "any open part" fails.
 *   mergedChosen() starting from local.chosen: "a hidden take" fails (it would still play).
 *   inviteToken() without the 43-character check: "invite tokens" fails.
 * 2026-10-29 (P15), each seen to fail once:
 *   archiveStatus() never answering "published": "the archive.org job is told truthfully" fails.
 *   mergedChosen() reading myParts() instead of ownParts(): "a replacement take is sent" fails (the Worker's old choice wins).
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

for (const f of ['plays-core.js', 'sound-core.js', 'plays-store.js', 'plays-share.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f });
}
const C = vm.runInThisContext('PlaysCore');
const PlayStore = vm.runInThisContext('PlayStore');
const S = vm.runInThisContext('PlaysShare');

let passes = 0, failures = 0;
const results = [];
let current = ''; // a failing line names its test, so tools/testproof.py can tell whose it is
function ok(cond, name) { if (cond) passes++; else { failures++; console.log(`FAIL ${current}: AssertionError: ${name}`); } }
function eq(a, b, name) {
  const pass = JSON.stringify(a) === JSON.stringify(b);
  ok(pass, pass ? name : `${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
}
const test = (name, fn) => results.push([name, fn]);

const CONSENT_TEXT = fs.readFileSync(path.join(__dirname, '..', 'worker', 'src', 'plays.js'), 'utf8').match(/CONSENT_TEXT = `([^`]*)`/)[1];

/* ---- Fixtures ---- */

function line(id, role, kind = 'speech', text = 'words') {
  return kind === 'speech' ? { id, kind, role, parts: [{ say: text }] } : { id, kind, source: text };
}
function fixtureScript() {
  const lines = [
    line('L0001', null, 'direction', '(A kitchen.)'),
    line('L0002', 'FIBBER', 'speech', 'Well, Molly.'),
    line('L0003', 'MOLLY', 'speech', 'Yes, dearie?'),
    line('L0004', null, 'sound', 'SOUND: DOOR OPENS'),
    line('L0005', 'DOC', 'speech', 'Anybody home?'),
    line('L0006', 'MOLLY', 'speech', 'Come in.'),
  ];
  const roles = ['MOLLY', 'FIBBER', 'DOC'].map(name => ({ name, lines: lines.filter(l => l.role === name).length, words: 2 }));
  return { id: 'gut-0', revision: 'r1', kind: 'radio', title: 'Good Grammar', authors: [],
           source: { name: 'Fixture', url: 'https://example.org' },
           rights: { bucket: 'script_source_cleared', evidence: [] }, roles, lines };
}
const ME = 'user-me';
const THEM = 'user-them';
const MOLLY = 'role:MOLLY';
const FIBBER = 'role:FIBBER';

/** A record shaped like worker/src/plays.js recordFor(). */
function record(over = {}) {
  return {
    id: 'pid-1', scriptID: 'gut-0', scriptRevision: 'r1', title: 'Good Grammar', created: 0,
    parts: { [MOLLY]: { status: 'recording', performer: 'Me', user_id: ME }, [FIBBER]: { status: 'open' },
             'role:DOC': { status: 'open' }, sound: { status: 'open' }, directions: { status: 'open' } },
    takes: [], chosen: {}, roomTone: [], listenedThrough: false, director: ME,
    members: [{ user_id: ME, display_name: 'Me', director: true }], next: FIBBER, hidden_takes: 0,
    archive: null, uploads: true, server_time: 1, ...over,
  };
}

/** The stub Worker: records every call, answers like the real one. */
function stubApi({ consentVersion = 'v1', uploads = true, rec = record() } = {}) {
  const calls = [];
  const api = {
    calls, rec,
    consent: async () => { calls.push(['consent']); return { version: consentVersion, text: 'OWNER: words', uploads }; },
    agree: async (pid, version) => { calls.push(['agree', version]); return null; },
    upload: async (pid, takeId, bytes, meta) => {
      calls.push(['upload', takeId, meta]);
      api.rec = { ...api.rec, takes: [...api.rec.takes, { id: takeId, ...meta, user_id: ME }],
                  chosen: { ...api.rec.chosen, [meta.lineID]: takeId } };
      return {};
    },
    get: async () => { calls.push(['get']); return api.rec; },
    choose: async (pid, id) => { calls.push(['choose', id]); return api.rec; },
    create: async (body) => { calls.push(['create', body]); return { ...record(), id: 'pid-new' }; },
    joinByInvite: async (token, part, name) => { calls.push(['join', token, part, name]); return record({ id: 'pid-join' }); },
  };
  return api;
}

async function freshStore() {
  const store = PlayStore.open(PlayStore.memoryBackend());
  await store.load();
  return store;
}

/** A production on this browser, shared as pid-1, with takes for MOLLY's lines (one flagged on demand). */
async function sharedLocal({ flagL0006 = false } = {}) {
  const script = fixtureScript();
  const store = await freshStore();
  let p = await store.create(script);
  await store.setShare(p.id, { pid: 'pid-1' });
  for (const id of ['L0003', 'L0006']) {
    const file = await store.writeTake({ samples: new Float32Array(480), sampleRate: 48000 }, p, id);
    p = C.addTake(store.production(p.id), { id: `T-${id}`, lineID: id, part: MOLLY, file, created: 1, frames: 480,
                                            sampleRate: 48000, capture: 'direct', heard: {}, peak: 0.1,
                                            bleed: flagL0006 && id === 'L0006' });
    await store.save(p);
  }
  return { script, store, local: store.production(p.id) };
}

/* ---- Tests ---- */

// MEASURES (feature): two recordings of one play made the same day are told apart on their rows by the time
// IF RED (2): fix before merging; a person cannot tell which recording to open or delete
// SEEN RED: js/plays-share.js: `t !== ms && day(t) === d` -> `false`
test('repeat recordings of one play say their time', () => {
  const noon = Date.UTC(2026, 0, 1, 12);
  eq(S.madeLabel(noon, [noon, noon + 3600e3], 'UTC'), 'Jan 1, 2026, 12:00 PM', 'the time is said');
  eq(S.madeLabel(noon, [noon, noon + 86400e3], 'UTC'), 'Jan 1, 2026', 'control: alone that day');
});

test('the cast sheet is every line in script order, with linePart', () => {
  const script = fixtureScript();
  eq(S.castSheet(script).map(x => x.part), script.lines.map(l => C.linePart(l)), 'parts in script order');
  eq(S.castSheet(script).map(x => x.id), script.lines.map(l => l.id), 'ids in script order');
});

test('the mirror: only my live claim records here; another person\'s claim is open here', () => {
  const script = fixtureScript();
  const local = C.newProduction(script);
  const rec = record({ parts: { ...record().parts, [MOLLY]: { status: 'recording', user_id: THEM, performer: 'Pat' },
                                [FIBBER]: { status: 'done', user_id: THEM, performer: 'Pat' } } });
  const n = S.mirror(local, rec, ME);
  eq(n.parts[MOLLY], { status: 'open' }, 'their claim is open here');
  eq(n.parts[FIBBER], { status: 'done', performer: 'Pat' }, 'done carries the name');
  eq(S.mirror(local, record(), ME).parts[MOLLY], { status: 'recording', performer: 'Me' }, 'my claim records here');
});

test('any open or silent part may be taken, whatever else is held (§2.13)', () => {
  const idle = record({ parts: { ...record().parts, [MOLLY]: { status: 'open' } } });
  ok(S.canClaim(record(), 'role:DOC'), 'an open part is claimable while another part is held');
  ok(!S.canClaim(record(), MOLLY), 'a held part is not');
  ok(S.canClaim(record({ parts: { ...record().parts, sound: { status: 'silent' } } }), 'sound'), 'a silent part is');
  const done = record({ parts: { ...idle.parts, [FIBBER]: { status: 'done', user_id: THEM } } });
  ok(!S.canClaim(done, FIBBER), 'a finished part is not claimable');
});

test('uploads off: nothing is sent', async () => {
  const { script, store, local } = await sharedLocal();
  for (const [where, api, rec] of [
    ['record', stubApi(), record({ uploads: false })],
    ['consent', stubApi({ uploads: false }), record()],
  ]) {
    const r = await S.upload({ api, store, local, script, rec, me: ME });
    eq(r.stopped, 'uploads_off', `stopped by the switch in the ${where}`);
    eq(api.calls.filter(c => c[0] === 'upload').length, 0, `no upload call (${where})`);
  }
  ok(!S.uploadsOpen(record({ uploads: false })), 'uploadsOpen reads the switch');
  ok(S.uploadsOpen(record()), 'open when the store exists');
  eq(S.line({ code: 'storage_not_configured' }), 'Uploads are off.', 'the Worker\'s 503 reads the same');
});

test('uploading to the members asks no consent (Decision 072)', async () => {
  const { script, store, local } = await sharedLocal();
  const api = stubApi();
  const r = await S.upload({ api, store, local, script, rec: record(), me: ME });
  eq(r.sent, 2, 'both takes sent');
  eq(api.calls.filter(c => c[0] === 'agree').length, 0, 'no consent agreed');
});

test('Publish is the director\'s, once complete; the consent is recorded at the Worker\'s version before it queues', async () => {
  const script = fixtureScript();
  const parts = {};
  for (const k of Object.keys(record().parts)) parts[k] = { status: 'done', user_id: ME };
  const chosen = {};
  for (const id of C.speechLineIDs(script)) chosen[id] = `t-${id}`;
  const done = record({ parts, chosen });
  ok(S.complete(done, script), 'the fixture is complete');
  eq(S.canPublish(done, script, ME), true, 'offered to the director of a complete play');
  eq(S.canPublish(done, script, THEM), false, 'never to a member');
  eq(S.canPublish({ ...done, archive: { status: 'pending_owner_account' } }, script, ME), false, 'not twice');
  eq(S.canPublish(record(), script, ME), false, 'not while incomplete');
  const calls = [];
  const api = { agree: async (pid, v) => { calls.push(['agree', pid, v]); }, publish: async (pid) => { calls.push(['publish', pid]); return { status: 'pending_owner_account' }; } };
  await S.publishPlay({ api, pid: 'pid-1', consent: { version: 'cc0-2026-10-29', text: 'words', publishes: true } });
  eq(calls, [['agree', 'pid-1', 'cc0-2026-10-29'], ['publish', 'pid-1']], 'agree at the served version, then publish');
});

test('each performer agrees for their own recording; Publish waits for every one but the director', async () => {
  const script = fixtureScript();
  const parts = {};
  for (const k of Object.keys(record().parts)) parts[k] = { status: 'done', user_id: ME };
  const chosen = {};
  for (const id of C.speechLineIDs(script)) chosen[id] = `t-${id}`;
  const mem = (id, consented, performer = true) => ({ user_id: id, display_name: id, director: id === ME, performer, consented });
  const base = { parts, chosen, members: [mem(ME, false), mem(THEM, false), mem('quiet', false, false)] };
  const open = record(base);
  eq(S.performers(open).map(m => m.user_id), [ME, THEM], 'only those who hold a chosen take');
  eq(S.needsMyConsent(open, script, THEM), true, 'a performer in a complete play is asked');
  eq(S.needsMyConsent(open, script, ME), false, 'the director is asked by Publish, not here');
  eq(S.needsMyConsent(open, script, 'quiet'), false, 'a member who performs nothing is not asked');
  eq(S.needsMyConsent(record({ ...base, members: [mem(ME, false), mem(THEM, true)] }), script, THEM), false, 'not twice');
  eq(S.needsMyConsent(record({ ...base, chosen: {} }), script, THEM), false, 'not before the play is complete');
  eq(S.complete(record({ ...base, parts: record().parts }), script), true, 'complete is every speaking line, whatever a part\'s state');
  eq(S.waitingOn(open).map(m => m.user_id), [THEM], 'Publish waits on the other performer');
  eq(S.waitingOn(record({ ...base, members: [mem(ME, false), mem(THEM, true)] })).length, 0, 'and not on the director');
  const calls = [];
  const api = { agree: async (pid, v) => { calls.push(['agree', pid, v]); } };
  await S.agreeToPublish({ api, pid: 'pid-1', consent: { version: 'cc0-x', text: 'w', publishes: true } });
  eq(calls, [['agree', 'pid-1', 'cc0-x']], 'agreement at the served version, nothing queued');
  let err = null;
  try { await S.agreeToPublish({ api, pid: 'pid-1', consent: { version: 'v', text: 'w', publishes: false } }); } catch (e) { err = e; }
  eq(err && err.code, 'publish_waits', 'nothing is asked while archive.org is unreachable');
});

test('Publish is refused while the Worker cannot reach archive.org, and says so in one line', async () => {
  const calls = [];
  const api = { agree: async () => { calls.push('agree'); }, publish: async () => { calls.push('publish'); } };
  let err = null;
  try { await S.publishPlay({ api, pid: 'pid-1', consent: { version: 'v', text: 'w', publishes: false } }); } catch (e) { err = e; }
  eq(err && err.code, 'publish_waits', 'refused');
  eq(calls, [], 'nothing recorded or queued');
  eq(S.line(err), 'Publishing opens when the Ear Drama archive account is connected.', 'the one essential line');
});

test('a flagged take is never uploaded (§5), and an uploaded one is not sent twice', async () => {
  const { script, store, local } = await sharedLocal({ flagL0006: true });
  const api = stubApi();
  const r = await S.upload({ api, store, local, script, rec: record(), me: ME });
  eq(r.flagged, 1, 'one flagged');
  eq(api.calls.filter(c => c[0] === 'upload').map(c => c[2].lineID), ['L0003'], 'only the clean take');
  ok(api.calls.filter(c => c[0] === 'upload').every(c => c[2].bleed === false), 'no sent take claims bleed');
  const rec2 = record({ takes: [{ id: 'T-L0003' }], chosen: { L0003: 'T-L0003' } });
  eq(S.pending(local, script, rec2, ME).map(t => t.id), ['T-L0006'], 'the uploaded take is not pending');
  eq(S.pending(local, script, record({ parts: { ...record().parts, [MOLLY]: { status: 'done', user_id: ME } } }), ME).map(t => t.id), ['T-L0003', 'T-L0006'],
     'a done part I hold still sends its new takes');
  eq(S.pending(local, script, record({ parts: { ...record().parts, [MOLLY]: { status: 'done', user_id: THEM } } }), ME), [],
     'nothing pending for a part another holds');
});

test('bringing takes home: theirs arrive, my unsent choice stands, a hidden take never plays', async () => {
  const { script, store, local } = await sharedLocal();
  const theirs = { id: 'T-THEM', lineID: 'L0002', part: FIBBER, file: 'x.wav', created: 2, frames: 480, sampleRate: 48000,
                   capture: 'direct', heard: {}, loudness: -20, peak: 0.2, bleed: false, user_id: THEM };
  const rec = record({ takes: [theirs], chosen: { L0002: 'T-THEM' } });
  ok(!S.inStep(local, script, rec, ME), 'out of step before');
  // Nothing is fetched (Decision 082): only a take the pickup delivered arrives; another stays open.
  const n0 = await S.bringHome({ store, localId: local.id, rec, script, me: ME });
  eq(n0, 0, 'nothing arrives that was not delivered');
  const n = await S.bringHome({ store, localId: local.id, rec, script, me: ME, delivered: new Map([['T-THEM', new Uint8Array([1, 2, 3, 4]).buffer]]) });
  eq(n, 1, 'one take arrived');
  const after = store.production(local.id);
  eq(after.chosen.L0002, 'T-THEM', 'their take is chosen here');
  eq(after.chosen.L0003, 'T-L0003', 'my unsent choice stands');
  ok(S.inStep(after, script, rec, ME), 'in step after');
  eq(await store.readTake(local.id, 'm-T-THEM.wav') !== null, true, 'the audio is a file here');
  // They are blocked or reported: the Worker stops showing the take.
  const hidden = record({ takes: [], chosen: {}, hidden_takes: 1 });
  await S.bringHome({ store, localId: local.id, rec: hidden, script, me: ME });
  eq(store.production(local.id).chosen.L0002, undefined, 'a hidden take is no longer chosen here');
});

test('a take handed over before the Worker wrote it still comes home (walk WT-02)', async () => {
  const { script, store, local } = await sharedLocal();
  const take = { id: 'T-RACE', lineID: 'L0002', part: FIBBER, file: 'T-RACE.wav', frames: 480, sampleRate: 48000, capture: 'direct' };
  const stale = record({ takes: [], chosen: {} });
  const written = record({ takes: [{ ...take, created: 2, heard: {}, peak: 0.1, user_id: THEM }], chosen: { L0002: 'T-RACE' } });
  // The old pickup read the record once, at once: the take was not in it, and the bytes were dropped.
  eq(await S.bringHome({ store, localId: local.id, rec: stale, script, me: ME, delivered: new Map([['T-RACE', new Uint8Array([1, 2]).buffer]]) }), 0,
     'a record read before the write has no place for the bytes');
  const reads = [stale, stale, written];
  const rec = await S.receivedTake({ store, localId: local.id, read: async () => reads.shift() || written, take, bytes: new Uint8Array([1, 2, 3]).buffer,
                                     script, me: ME, sleep: async () => {} });
  eq(rec.chosen.L0002, 'T-RACE', 'the record is read again until it chooses the take');
  eq(store.production(local.id).chosen.L0002, 'T-RACE', 'the take is chosen here');
  ok(await store.readTake(local.id, 'm-T-RACE.wav'), 'its audio is a file here');
  // A Worker that never shows it in time: the take is kept as it is about to be written, never dropped.
  const { store: s2, local: l2 } = await sharedLocal();
  await S.receivedTake({ store: s2, localId: l2.id, read: async () => stale, take, bytes: new Uint8Array([1]).buffer, script, me: ME, tries: 3, sleep: async () => {} });
  eq(s2.production(l2.id).chosen.L0002, 'T-RACE', 'kept after the last read');
});

// MEASURES (feature): a take that reached the director's browser is kept when the record cannot be read just then (the network dropped for a few seconds)
// IF RED (3): stop the release; the take's sender has marked it Sent and nothing sends it again
// SEEN RED: js/plays-share.js: `else if (rec || known) rec = { ...(rec || known),` -> `else if (rec) rec = { ...rec,`
test('a take that arrived while the record could not be read is kept, from the record the screen already had', async () => {
  const { script, store, local } = await sharedLocal();
  const take = { id: 'T-BLIP', lineID: 'L0002', part: FIBBER, file: 'T-BLIP.wav', frames: 480, sampleRate: 48000, capture: 'direct' };
  const known = record({ takes: [], chosen: {} });
  const quiet = console.error;
  console.error = () => {};
  const rec = await S.receivedTake({ store, localId: local.id, read: async () => { throw Object.assign(new Error('offline'), { kind: 'offline' }); },
                                     known, take, bytes: new Uint8Array([1, 2, 3]).buffer, script, me: ME, tries: 3, sleep: async () => {} }).catch(() => null);
  console.error = quiet;
  // Thrown, so a failure names this test (tools/testproof.py reads the name beside the failure).
  const assert = require('node:assert');
  assert.strictEqual(store.production(local.id).chosen.L0002, 'T-BLIP', 'the take is chosen here');
  assert.ok(await store.readTake(local.id, 'm-T-BLIP.wav').catch(() => null), 'its audio is a file here');
  assert.strictEqual(rec && rec.chosen.L0002, 'T-BLIP', 'the screen is redrawn with the take');
});

test('invite tokens: both link shapes, and nothing else', () => {
  const tok = 'A'.repeat(20) + '_-' + 'b'.repeat(21);
  eq(S.inviteLink(tok, 'https://eardrama.org/'), `https://eardrama.org/invite#${tok}`, 'the link shape');
  eq(S.inviteToken({ pathname: '/invite', hash: `#${tok}` }), tok, '/invite#token');
  eq(S.inviteToken({ pathname: '/', hash: `#invite=${tok}` }), tok, 'the forwarded #invite=token');
  eq(S.inviteToken({ pathname: '/', hash: `#${tok}` }), null, 'a bare hash elsewhere is not an invite');
  eq(S.inviteToken({ pathname: '/invite', hash: '#short' }), null, 'a short token is refused');
  eq(S.inviteToken({ pathname: '/invite', hash: `#${tok}<script>` }), null, 'junk is refused');
  eq(S.inviteToken({ pathname: '/', hash: '#invite=short' }), null, 'a short forwarded token is refused');
});

test('joining makes the production here once, from the bundle\'s script at its revision', async () => {
  const store = await freshStore();
  const script = fixtureScript();
  const api = stubApi();
  const a = await S.join({ api, store, token: 't', part: FIBBER, displayName: '  Pat ', script });
  eq(api.calls[0], ['join', 't', FIBBER, 'Pat'], 'the claim carries the trimmed name');
  const b = await S.localFor(store, 'pid-join', script);
  eq(a.local.id, b.id, 'the same production on a second open');
  eq(S.scriptFor([script], 'gut-0', 'r1'), script, 'the matching revision');
  eq(S.scriptFor([script], 'gut-0', 'r0'), null, 'another revision is not offered');
  let code = null;
  try { await S.localFor(store, 'pid-other', null); } catch (e) { code = e.code; }
  eq(code, 'revision_mismatch', 'no script, no production');
  eq(S.line({ code }), 'This play has changed since it was cast.', 'and says so');
});

test('a scene\'s production shares as the Worker keeps it: the whole cast sheet, the range, the heading (PLAYS-DESIGN §2.12)', async () => {
  const store = await freshStore();
  const script = fixtureScript();
  const range = { from: 'L0003', to: 'L0005' };
  const p = await store.create(script, { range, heading: 'Scene II' });
  const scoped = await store.script(p);
  eq(scoped.lines.map(l => l.id), ['L0003', 'L0004', 'L0005'], 'the store reads the scene');
  const body = S.makeBody(scoped, p);
  eq(body.cast, S.castSheet(script), 'the whole cast sheet, which the Worker hashes');
  eq([body.range, body.heading], [range, 'Scene II'], 'the range and the heading');
  eq('range' in S.makeBody(script), false, 'control: a whole play sends no range');
  const local = await S.localFor(store, 'pid-scene', script, { range, title: 'Good Grammar, Scene II' });
  eq([local.range, local.title], [range, 'Good Grammar, Scene II'], 'a member\'s copy keeps the range and the title');
  eq(Object.keys(local.parts).sort(), C.castParts(script, range).map(x => x.id).sort(), 'and only the scene\'s parts');
  const plain = await S.localFor(store, 'pid-whole', script, { title: 'Good Grammar' });
  eq('range' in plain, false, 'control: a whole production joins whole');
});

test('Library\'s Ear dramas: this browser\'s, then the shared ones not opened here', async () => {
  const { store, local } = await sharedLocal();
  const solo = await store.create(fixtureScript());
  await store.save({ ...solo, takes: [{ id: 't', lineID: 'L0003', file: 'a.wav' }] });
  const empty = await store.create(fixtureScript());
  const rows = S.libraryRows(store, [{ id: 'pid-1', title: 'Good Grammar', updated_at: 0 },
                                      { id: 'pid-far', title: 'Far Away', updated_at: 5 }]);
  eq(rows.length, 3, 'two here and one remote');
  ok(!rows.some(r => r.local && r.local.id === empty.id), 'a production with no take is not a row (Decision 079)');
  eq(rows.filter(r => r.pid === 'pid-1').map(r => r.local && r.local.id), [local.id], 'a shared one here is listed once');
  eq(rows.filter(r => !r.local).map(r => r.pid), ['pid-far'], 'the remote one');
  ok(rows.some(r => r.local && r.local.id === solo.id && r.pid === null), 'an unshared one with a take stays');
});

test('the served consent words become a lead and a list, none changed', () => {
  const b = S.consentBlocks(CONSENT_TEXT);
  eq(b.filter(x => x.kind === 'lead').length, 1, 'one lead');
  eq(b.filter(x => x.kind === 'item').length, 4, 'four items');
  eq(b[0].kind, 'lead', 'the lead comes first');
  eq(b.map(x => (x.kind === 'item' ? '- ' : '') + x.text).join('\n'), CONSENT_TEXT, 'words unchanged');
  const plain = S.consentBlocks('One thing.\nAnother thing.');
  eq(plain.map(x => x.kind), ['para', 'para'], 'text without "- " lines is paragraphs');
  eq(S.consentBlocks('').length, 0, 'empty text is nothing');
});

test('the archive.org job is told truthfully: waiting, linked, or failed with the Worker\'s reason', () => {
  const at = (a) => S.archiveStatus(record({ archive: a }));
  eq(S.archiveStatus(record()), null, 'no job, no line');
  eq(at({ status: 'queued' }).text, 'Queued for archive.org', 'queued');
  eq(at({ status: 'uploading' }).text, 'Uploading to archive.org', 'uploading');
  eq(at({ status: 'queued' }).kind, 'waiting', 'a quiet line');
  eq(at({ status: 'published', url: 'https://archive.org/details/eardrama-x' }), { kind: 'published', text: 'On archive.org', url: 'https://archive.org/details/eardrama-x' }, 'published links the item');
  eq(at({ status: 'failed', reason: 'archive.org refused the file (403)' }), { kind: 'failed', text: 'archive.org refused the file (403)' }, 'the Worker\'s reason, verbatim');
  eq(at({ status: 'failed', reason: 'script_not_publishable' }), { kind: 'failed', text: 'This play cannot be published.' }, 'a script that may not be published, in words');
  eq(S.canPublishAgain(record({ archive: { status: 'failed' } }), ME), true, 'the director publishes again after a failure');
  eq(S.canPublishAgain(record({ archive: { status: 'failed' } }), THEM), false, 'a member does not');
  eq(S.canPublishAgain(record({ archive: { status: 'published' } }), ME), false, 'not once published');
});

test('replace and remove (P12): a performer\'s own lines, the director\'s every line', () => {
  const script = fixtureScript();
  const chosen = {};
  for (const id of C.speechLineIDs(script)) chosen[id] = `t-${id}`;
  const parts = { [MOLLY]: { status: 'done', performer: 'Me', user_id: ME }, [FIBBER]: { status: 'done', performer: 'Them', user_id: THEM },
                  'role:DOC': { status: 'done', user_id: THEM }, sound: { status: 'silent' }, directions: { status: 'silent' } };
  const pub = record({ parts, chosen, director: THEM, archive: { status: 'published', url: 'u' } });
  const mine = S.changeableLines(pub, script, ME);
  eq(mine.map(i => i.line.id), ['L0003', 'L0006'], 'a performer sees their own lines only');
  ok(mine.every(i => i.replace && !i.reason), 'Replace and Remove, no reason asked');
  const all = S.changeableLines(pub, script, THEM);
  eq(all.length, 4, 'the director sees every spoken line');
  ok(all.filter(i => i.replace).length === 2 && all.filter(i => i.reason).length === 2, 'Replace on their own, a reason for another\'s');
  eq(S.changeableLines({ ...pub, archive: { status: 'queued' } }, script, ME), [], 'nothing before the item is published');
  eq(S.changeableLines(pub, script, 'stranger'), [], 'a stranger changes nothing');
  eq(S.ownParts(pub, ME), [MOLLY], 'a finished part is theirs to send again once published');
  eq(S.ownParts({ ...pub, archive: null }, ME), [MOLLY], 'and before it is published too');
});

test('a replacement take is sent and the Worker\'s old choice does not overwrite it', async () => {
  const { script, store, local } = await sharedLocal();
  const chosen = {};
  for (const id of C.speechLineIDs(script)) chosen[id] = `t-${id}`;
  const parts = { ...record().parts, [MOLLY]: { status: 'done', performer: 'Me', user_id: ME } };
  const rec = record({ parts, chosen, archive: { status: 'published', url: 'u' } });
  const api = stubApi({ rec });
  const todo = S.pending(local, script, rec, ME);
  ok(todo.length > 0, 'the new takes are pending on a finished part');
  const r = await S.upload({ api, store, local, script, rec, me: ME });
  ok(r.sent > 0 && !r.error, 'sent');
  const merged = S.mergedChosen(store.production(local.id), script, rec, ME);
  eq(merged['L0003'], store.production(local.id).chosen['L0003'], 'this person\'s new choice stands until uploaded');
});

// MEASURES (function): a sound the person recorded or brought never goes with a publish, and a performed cue goes up first
// IF RED (3): stop the release; a person's own recording would leave their device
// SEEN RED: js/plays-share.js: `const sounds = [];` -> `const sounds = (store.production(local.id).sound.slots[0].sounds || []).filter(x => x.src.own);`
test('publishing sends the sound without own sounds, and sends a performed cue first (§11.5a)', async () => {
  const { script, store, local } = await sharedLocal();
  const file = await store.writeTake({ samples: new Float32Array(480), sampleRate: 48000 }, local, 'L0003');
  const p = { ...local, takes: [...local.takes, { id: 'K1', lineID: 'L0003', part: 'sound', cue: 'S1', file, created: 1, frames: 480,
    sampleRate: 48000, capture: 'room', heard: {}, peak: 0.1, bleed: false }] };
  p.sound = { v: 1, lanes: {}, slots: [{ id: 'S1', line: 'L0003', piece: null, added: true, silent: false, sounds: [
    { id: 'A', src: { own: 'MINE-1', name: 'My clock' }, at: 'before' },
    { id: 'B', src: { pack: 'eardrama-sounds-1', cue: 'doors-door-open' }, at: 'before' },
    { id: 'C', src: { take: 'K1' }, at: 'after' }] }] };
  await store.save(p);
  const calls = [];
  const api = { agree: async () => {}, publish: async (pid, body) => { calls.push(['publish', body]); },
    upload: async (pid, id, bytes, meta) => { calls.push(['upload', id, meta.part, meta.cue]); } };
  const args = { api, store, local: store.production(p.id), pid: 'pid-1', script, rec: record(), packCue: async (id) => ({ id, title: 'Door' }),
    consent: { version: 'v', text: 'w', publishes: true } };
  await S.publishPlay(args);
  eq(calls.map(c => c[0]), ['upload', 'publish'], 'the cue goes up before the job is queued');
  eq(calls[0].slice(1), ['K1', 'sound', 'S1'], 'as a take of the Sound part on its slot');
  eq(calls[1][1].sound.slots[0].sounds.map(x => x.id), ['B', 'C'], 'the own sound stays on the device');
  ok(!JSON.stringify(calls[1][1]).includes('MINE-1') && !JSON.stringify(calls[1][1]).includes('My clock'), 'not even its name');
  eq(calls[1][1].cues.map(c => c.id), ['doors-door-open'], 'with each pack cue\'s row');
  // A Worker from before published sound refuses the cue: the play goes out without it.
  calls.length = 0;
  api.upload = async () => { throw Object.assign(new Error('old'), { code: 'line_is_another_part' }); };
  await S.publishPlay(args);
  eq(calls[0][1].sound.slots[0].sounds.map(x => x.id), ['B'], 'the refused cue is left out');
});

// MEASURES (function): a published drama gets every line and performed cue, so it does not stay "Uploading to archive.org"
// IF RED (2): fix before merging; a performed cue would be missing from the published drama
// SEEN RED: js/plays-share.js: `if (t.cue) todo.push(` -> `if (!t) todo.push(`
test('the publishing device sends every chosen line and performed cue, waiting while the item is laid out (§11.5a)', async () => {
  const { script, store, local } = await sharedLocal();
  const p = { ...local, takes: [...local.takes, { ...local.takes[0], id: 'K1', cue: 'S1', part: 'sound' }] };
  await store.save(p);
  const sent = [];
  let waits = 0;
  const api = { sendFile: async (pid, name) => {
    if (!waits) { waits += 1; throw Object.assign(new Error('wait'), { code: 'not_ready' }); }
    sent.push(name);
  } };
  eq(await S.sendFiles({ api, store, localId: p.id, script, pid: 'pid-1', sleep: async () => {} }), null, 'done');
  eq(sent, ['L0003', 'L0006', 'cue:K1'], 'lines in script order, then the cue');
});

test('refusals read as one line each', () => {
  eq(S.line({ code: 'not_open' }), 'This part is taken.', 'not_open');
  eq(S.line({ code: 'invite_not_found' }), 'This invite does not work.', 'invite_not_found');
  eq(S.line({ code: 'lines_missing', detail: ['a', 'b'] }), '2 lines still need a take.', 'lines_missing');
  eq(S.line({ code: 'another_part_is_recording', detail: MOLLY }), `${C.partTitle(MOLLY)} is still recording.`, 'recording');
  eq(S.line({ kind: 'offline' }), 'You are offline.', 'offline');
});

test('a finished drama\'s audio: a whole-play MP3, else the numbered line files in order, never a private file', () => {
  const f = (name, format, extra = {}) => ({ name, format, ...extra });
  const line1 = [f('0002-OAK.wav', 'WAV'), f('0001-EBEN.wav', 'WAV'), f('0001-EBEN.flac', 'Flac'), f('0001-EBEN.mp3', 'VBR MP3'),
                 f('0003-X.wav', 'WAV', { private: true }), f('history/files/0004-Y.wav~1~', 'WAV')];
  const got = S.pickAudio(line1, 'item');
  eq(got.lines.map(u => u.split('/').pop()), ['0001-EBEN.mp3', '0002-OAK.wav'], 'numbered files in order, best format each, no private or old revision');
  eq(got.seqs, [1, 2], 'each file carries its line number (the line\'s place in the script)');
  ok(!got.whole, 'a numbered MP3 is never the whole play');
  const whole = S.pickAudio([...line1, f('play_64kb.mp3', '64Kbps MP3'), f('play.mp3', 'VBR MP3')], 'item');
  eq(whole.whole, 'https://archive.org/download/item/play.mp3', 'a whole-play MP3 wins, in the catalog\'s order');
  eq(S.pickAudio([f('item_meta.xml', 'Metadata')], 'item'), null, 'nothing playable yet is null');
  eq(S.pickAudio([f('play.mp3', 'VBR MP3', { private: true })], 'item'), null, 'a private file is never picked');
});

(async () => {
  for (const [name, fn] of results) {
    current = name;
    try { await fn(); } catch (e) { failures++; console.log(`FAIL ${name}: ${e.stack || e}`); }
  }
  console.log(`${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
