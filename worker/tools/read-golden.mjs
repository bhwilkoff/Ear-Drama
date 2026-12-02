// Writes the read room golden cases (worker/test/read-golden.json): every
// expected answer below comes from worker/src/read-protocol.js itself, so the
// web, Swift and Kotlin ports (T3, T4) are held to the Worker's rules, not to a
// re-derivation. One file for every stack. Run after any change to the protocol:
//
//   node worker/tools/read-golden.mjs
//
// The file records the SHA-256 of read-protocol.js; the Worker's test fails
// when the protocol changes and this has not been run again.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as P from "../src/read-protocol.js";

const here = dirname(fileURLToPath(import.meta.url));
const protocolPath = join(here, "../src/read-protocol.js");
const out = join(here, "../test/read-golden.json");

const T = 1_763_500_000_000;
const MIN = 60_000;

const cast = [
  ["l1", "directions"],
  ["l2", "role:LUCY"],
  ["l3", "role:TOM"],
  ["l4", "role:LUCY"],
  ["l5", "sound"],
  ["l6", "role:TOM"],
  ["l7", "role:NURSE"],
  ["l8", "role:LUCY"],
];
const m = (id, joined, seen, role = "reader", seat = null) => ({ id, role, seat, joined_at: T + joined, seen_at: T + seen });

const adult = P.newRoom({ code: "ABC123", kind: "adult", script_id: "gut-1", script_revision: "r1" }, cast, "host", T).room;
const adultClaimed = { ...adult, claims: { "role:LUCY": "ann", "role:TOM": "host" } };
const adultMembers = [m("host", 0, 0), m("ann", 1000, 1000), m("bob", 2000, 2000), m("tv", 500, 500, "screen")];

const seats = [
  { id: "s1", label: "Lucy" },
  { id: "s2", label: "Tom" },
  { id: "s3", label: "Group 3" },
];
const assignments = [
  { part: "role:LUCY", seat: "s1", from: "l2", to: "l4" },
  { part: "role:LUCY", seat: "s3", from: "l8", to: "l8" },
  { part: "role:TOM", seat: "s2" },
];
const klass = P.newRoom({ code: "KLS456", kind: "class", class_id: "C1", script_id: "gut-1", script_revision: "r1", seats, assignments }, cast, "teacher", T).room;
const classMembers = [m("teacher", 0, 0), m("d1", 100, 100, "reader", "s1"), m("d2", 200, 200, "reader", "s2"), m("d3", 300, 300, "reader", "s3"), m("tv", 50, 50, "screen")];

const record = { ...klass, mode: "record", cursor: "l2", cursor_gen: 0 };

const cases = [];
const add = (fn, args, note) => cases.push({ fn, note, args, expect: JSON.parse(JSON.stringify(P[fn](...args))) });

// Codes and the clock (copied from room-protocol.js; a test holds the two equal).
for (const typed of ["abc-123", "o0il1z", "ABCDE", "ABCDEFG", "ab cd ef", "ABCDEU"]) add("normalizeCode", [typed], "spellings land on one code");
add("codeFromBytes", [[0, 31, 32, 63, 200, 255]], "b % 32");
add("clockOffset", [[{ t0: 0, server_time: 1100, t1: 200 }, { t0: 1000, server_time: 2060, t1: 1040 }, { t0: 5, server_time: 9, t1: 1 }]], "smallest round trip wins");
add("clockOffset", [[]], "no samples");

// Rooms.
add("newRoom", [{ code: "ABC123", kind: "adult", script_id: "gut-1", script_revision: "r1" }, cast, "host", T], "an adult room opens on the first line, its creator leading");
add("newRoom", [{ code: "KLS456", kind: "class", class_id: "C1", script_id: "gut-1", script_revision: "r1", seats, assignments }, cast, "teacher", T], "a class room with seats and a split part");
add("newRoom", [{ code: "X", kind: "class", class_id: "C1", seats, assignments: [{ part: "role:LUCY", seat: "s1" }, { part: "role:LUCY", seat: "s3", from: "l8", to: "l8" }] }, cast, "t", T], "two assignments may not cover one line");
add("newRoom", [{ code: "X", kind: "class", class_id: "C1", seats, assignments: [{ part: "role:LUCY", seat: "s1", from: "l3", to: "l4" }] }, cast, "t", T], "a range starts on its own part's line");
add("newRoom", [{ code: "X", kind: "adult", seats }, cast, "t", T], "adult rooms have no seats");
add("newRoom", [{ code: "X", kind: "adult", mode: "sing" }, cast, "t", T], "three modes only");

// Leading.
add("canLead", [adult, "host"], "the leader leads");
add("canLead", [adult, "ann"], "a reader does not");

// Parts and lines.
add("partsOf", [adultClaimed, adultMembers[1]], "an adult's claimed parts");
add("partsOf", [klass, classMembers[1]], "a seat's assignment with its range");
add("partsOf", [klass, classMembers[4]], "a screen holds nothing");
add("whoReads", [adultClaimed, cast, adultMembers, "l4", T + 3000], "the claimant reads");
add("whoReads", [adultClaimed, cast, adultMembers, "l7", T + 3000], "nobody holds the nurse");
add("whoReads", [adultClaimed, cast, adultMembers, "l2", T + 3 * MIN], "a holder gone 2 minutes is not present");
add("whoReads", [klass, cast, classMembers, "l8", T + 1000], "a split part: the later scene's seat reads");
add("whoReads", [klass, cast, classMembers, "l2", T + 1000], "the first scene's seat reads");
add("whoReads", [klass, cast, classMembers, "zz", T], "no such line");
add("nextMine", [klass, cast, classMembers[1], "l1"], "Next: you, in 1 line");
add("nextMine", [klass, cast, classMembers[1], "l4"], "on the line now");
add("nextMine", [klass, cast, classMembers[1], "l5"], "past the seat's range: nothing left");
add("nextMine", [klass, cast, classMembers[3], "l1"], "the later seat's first line");
add("nextMine", [adultClaimed, cast, adultMembers[0], "l4"], "an adult's next line");

// The leader gone.
add("leaderGone", [klass, classMembers.map((x) => (x.id === "teacher" ? x : { ...x, seen_at: T + 5 * MIN })), T + 5 * MIN], "a class holds still for its teacher");
add("leaderGone", [adult, adultMembers.map((x) => (x.id === "host" ? x : { ...x, seen_at: T + 3 * MIN })), T + 3 * MIN], "an adult room hands to the longest present reader, never the screen");
add("leaderGone", [adult, adultMembers.map((x) => ({ ...x, seen_at: T + MIN })), T + 2 * MIN], "a leader gone under 2 minutes keeps the lead");
add("leaderGone", [adult, [m("host", 0, 0), m("tv", 1, 3 * MIN, "screen")], T + 3 * MIN], "only a screen left: the room waits");

// Claims.
add("claimInRoom", [adultClaimed, cast, adultMembers[2], "role:LUCY"], "first claim wins");
add("claimInRoom", [adultClaimed, cast, adultMembers[2], "role:NURSE"], "an open part is taken");
add("claimInRoom", [adultClaimed, cast, adultMembers[1], "role:LUCY"], "claiming your own part again changes nothing");
add("claimInRoom", [klass, cast, classMembers[1], "role:NURSE"], "a class claims only through assignments");
add("claimInRoom", [adult, cast, adultMembers[3], "role:NURSE"], "a screen holds no part");

// Joining.
add("joinRefusal", [adult, Array.from({ length: 40 }, (_, i) => m(`p${i}`, i, 0)), { role: "reader" }, T + 1000], "This reading is full");
add("joinRefusal", [adult, Array.from({ length: 39 }, (_, i) => m(`p${i}`, i, 0)), { role: "reader" }, T + 1000], "the fortieth member joins");
add("joinRefusal", [{ ...adult, locked: true }, adultMembers, { role: "reader" }, T], "joining locked");
add("joinRefusal", [klass, classMembers, { role: "reader" }, T], "a class reader needs a seat");
add("joinRefusal", [klass, classMembers, { role: "reader", seat: "s1" }, T], "a seat joins");
add("joinRefusal", [klass, classMembers, { role: "screen" }, T], "a screen joins a class without a seat");
add("takeSeat", [klass, [...classMembers, m("d9", 400, 400)], "d9", "s1", false, T + 500], "two devices, one seat");
add("takeSeat", [klass, [...classMembers, m("d9", 400, 400)], "d9", "s1", true, T + 500], "Move here");

// The cursor.
add("applyCursor", [adult, cast, "host", { line: "l2", base: 0 }, T + 10], "the leader moves the cursor");
add("applyCursor", [adult, cast, "ann", { line: "l2", base: 0 }, T + 10], "a reader cannot");
add("applyCursor", [{ ...adult, cursor: "l2", cursor_gen: 1 }, cast, "host", { line: "l2", base: 0 }, T + 20], "a retried Next is a repeat, not a second move");
add("applyCursor", [{ ...adult, cursor: "l2", cursor_gen: 1 }, cast, "host", { line: "l3", base: 0 }, T + 20], "a move from an old generation is stale");
add("applyCursor", [adult, cast, "host", { line: "nope", base: 0 }, T], "no such line");

// The arbiter.
const world = (room, members) => ({ room, cast, members });
add("applyMessage", [world(record, classMembers), "d1", { type: "line-done", line: "l2", base: 0 }, T + 1000], "record: a reader ends their line and the cursor moves on");
add("applyMessage", [world({ ...record, cursor: "l6", cursor_gen: 3 }, classMembers), "d2", { type: "line-done", line: "l6", base: 3 }, T + 1000], "lines nobody holds are skipped");
add("applyMessage", [world(record, classMembers), "d2", { type: "line-done", line: "l2", base: 0 }, T + 1000], "only the line's reader ends it");
add("applyMessage", [world({ ...record, cursor: "l3", cursor_gen: 1, done: ["l2"] }, classMembers), "d1", { type: "line-done", line: "l2", base: 0 }, T + 1000], "a repeated line-done changes nothing");
add("applyMessage", [world({ ...record, cursor: "l1", cursor_gen: 2 }, classMembers), "d1", { type: "line-done", line: "l2", base: 1 }, T + 1000], "a take that ends after the leader moved the cursor away marks its line done; the cursor stays (T7c)");
add("applyMessage", [world({ ...record, cursor: "l2", cursor_gen: 3 }, classMembers), "d1", { type: "line-done", line: "l2", base: 1 }, T + 1000], "the line at the cursor from an old generation is stale");
add("applyMessage", [world({ ...record, cursor: "l3", cursor_gen: 1, done: ["l2"] }, classMembers), "teacher", { type: "again", line: "l2", base: 1 }, T + 1000], "Again re-arms a line");
add("applyMessage", [world(klass, classMembers), "teacher", { type: "lead", to: "d1" }, T + 1000], "a teacher hands the lead to a seat");
add("applyMessage", [world(klass, classMembers), "teacher", { type: "lead", to: "tv" }, T + 1000], "a screen never leads");
add("applyMessage", [world({ ...klass, leader: "d1" }, classMembers), "teacher", { type: "lead", to: "teacher" }, T + 1000], "the teacher takes the lead back");
add("applyMessage", [world(adultClaimed, adultMembers), "ann", { type: "mode", mode: "record" }, T + 1000], "only the leader changes the mode");
add("applyMessage", [world(adultClaimed, adultMembers), "host", { type: "mode", mode: "rehearse" }, T + 1000], "the leader changes the mode");
add("applyMessage", [world(adultClaimed, adultMembers), "ann", { type: "release", part: "role:LUCY" }, T + 1000], "a reader releases their part");
add("applyMessage", [world(adultClaimed, adultMembers), "bob", { type: "ping", t0: 42 }, T + 1000], "a ping is a clock sample and changes nothing");
add("applyMessage", [world(adultClaimed, adultMembers), "host", { type: "lock", locked: true }, T + 1000], "Lock joining");
// Remove and leave (App Store 1.2, PLAYS-DESIGN §12.13).
for (const [who, room] of [["host", adultClaimed], ["ann", adultClaimed], ["teacher", klass], ["d1", { ...klass, leader: "d1" }], [null, adult]]) add("canRemove", [room, who], "an adult room's leader or opener; a class's teacher alone");
add("applyMessage", [world(adultClaimed, adultMembers), "host", { type: "remove", member: "ann" }, T + 1000], "the leader removes a reader: out, their part open, joining locked");
add("applyMessage", [world(adultClaimed, adultMembers), "bob", { type: "remove", member: "ann" }, T + 1000], "a reader removes nobody");
add("applyMessage", [world({ ...adultClaimed, leader: "ann" }, adultMembers), "ann", { type: "remove", member: "host" }, T + 1000], "the opener is never removed");
add("applyMessage", [world({ ...adultClaimed, leader: "ann" }, adultMembers), "host", { type: "remove", member: "ann" }, T + 1000], "the opener removes a leader and leads again");
add("applyMessage", [world(adultClaimed, adultMembers), "host", { type: "remove", member: "nobody" }, T + 1000], "no such member");
add("applyMessage", [world({ ...klass, leader: "d1" }, classMembers), "d1", { type: "remove", member: "d2" }, T + 1000], "a student who leads removes nobody");
add("applyMessage", [world({ ...klass, leader: "d1" }, classMembers), "teacher", { type: "remove", member: "d1" }, T + 1000], "the teacher removes a student who leads; the lead comes back");
add("applyMessage", [world(adultClaimed, adultMembers), "ann", { type: "leave" }, T + 1000], "leaving opens the parts they held");
add("applyMessage", [world(klass, classMembers), "teacher", { type: "leave" }, T + 1000], "a class's teacher keeps their place");
add("applyMessage", [world(adult, [m("host", 0, 0), m("tv", 500, 500, "screen")]), "host", { type: "leave" }, T + 1000], "the last reader to leave ends the room");
add("applyMessage", [world(adultClaimed, adultMembers), "host", { type: "read-open", open: true }, T + 1000], "the leader turns Read open parts on");
add("applyMessage", [world(adultClaimed, adultMembers), "ann", { type: "read-open", open: true }, T + 1000], "only the leader turns Read open parts on");
add("applyMessage", [world(adultClaimed, adultMembers), "host", { type: "read-open", open: "yes" }, T + 1000], "read-open takes a boolean");

// Settling and the snapshot.
add("settle", [adult, adultMembers.map((x) => (x.id === "host" ? x : { ...x, seen_at: T + 3 * MIN })), T + 3 * MIN], "an adult room's lead moves after 2 minutes");
add("settle", [klass, classMembers.map((x) => (x.id === "d3" ? x : { ...x, seen_at: T + 40 * MIN })), T + 40 * MIN], "a device gone 30 minutes is forgotten; its seat stays assigned");
add("settle", [klass, classMembers.map((x) => (x.id === "d3" ? x : { ...x, seen_at: T + 10 * MIN })), T + 10 * MIN], "a device gone 10 minutes keeps its place, so its key rejoins");
add("joinSnapshot", [klass, cast, classMembers, "d3", T + 1000], "a late joiner's snapshot: cursor, parts, next line");
add("joinSnapshot", [adultClaimed, cast, adultMembers, "ann", T + 1000], "an adult reader's snapshot");
add("joinSnapshot", [{ ...adultClaimed, owner: "host", owner_name: "Ben", read_open: true }, cast, adultMembers, "ann", T + 1000], "the leader's name and Read open parts travel in the snapshot");
add("joinSnapshot", [{ ...klass, leader: "d2" }, cast, classMembers, "d1", T + 1000], "a seat that leads is named by its label");

// T5: names on join, the paired screen, Record in the room.
const named = adultMembers.map((x) => (x.id === "ann" ? { ...x, name: "Ann" } : x.id === "bob" ? { ...x, name: "Bob" } : x));
add("cleanName", [adult, "  Ann  "], "an adult's name, trimmed");
add("cleanName", [adult, "   "], "a blank name is none");
add("cleanName", [adult, "x".repeat(41)], "a name past 40 characters is refused");
add("cleanName", [adult, "Ann\u0007"], "a control character is refused");
add("cleanName", [klass, "Ann"], "a class room's names are its seats");
add("joinRefusal", [{ ...adult, locked: true }, adultMembers, { role: "screen", paired: true }, T], "a paired screen joins a locked room");
add("joinRefusal", [{ ...adult, locked: true }, adultMembers, { role: "reader", paired: true }, T], "a pairing lets only a screen past the lock");
add("leaderName", [{ ...adult, leader: "ann" }, named], "an adult who leads is named by the name they gave");
add("leaderName", [{ ...adult, leader: "host", owner_name: "Ben" }, named], "the owner's own name first");
add("receiverOf", [{ ...klass, leader: "d1" }], "a class's takes go to its teacher whoever leads");
add("receiverOf", [{ ...adult, leader: "ann" }], "an adult room's takes go to its leader");
const adultRecord = { ...adultClaimed, mode: "record" };
add("recordRefusal", [adultRecord, cast, adultMembers[1], "l4"], "a reader records a line of their part");
add("recordRefusal", [adultRecord, cast, adultMembers[1], "l3"], "not another part's line");
add("recordRefusal", [adultClaimed, cast, adultMembers[1], "l4"], "only in Record mode");
add("recordRefusal", [adultRecord, cast, adultMembers[3], "l4"], "a screen records nothing");
add("recordRefusal", [adultRecord, cast, adultMembers[0], "l3"], "the receiver records into its own device");
add("recordRefusal", [record, cast, classMembers[1], "l4"], "a seat records a line in its range, not only the cursor's");
add("recordRefusal", [record, cast, classMembers[1], "l8"], "not past the seat's range");
add("recordRefusal", [{ ...record, ended: true }, cast, classMembers[1], "l2"], "an ended room takes nothing");
add("recordRefusal", [record, cast, classMembers[1], "zz"], "no such line");
add("joinSnapshot", [{ ...adultRecord, leader: "ann" }, cast, named, "bob", T + 1000], "names travel with members, and the receiver is the leader");
add("joinSnapshot", [{ ...record, leader: "d2" }, cast, classMembers, "teacher", T + 1000], "the teacher receives while a seat leads");

// Protocol v2 (B41-read-together.md §5.2): readers turn the page, hold, cast, going around the room, the voice device.
const v2 = { ...adultClaimed, owner_name: "Ben", cursor: "l2", cursor_gen: 0 };
const v2Open = { ...v2, read_open: true };
const noTv = adultMembers.filter((x) => x.id !== "tv");
add("newRoom", [{ code: "ABC123", kind: "adult", script_id: "gut-1", script_revision: "r1" }, cast, "host", T], "v2: an adult room's readers turn the page; nothing held, no round");
add("applyMessage", [world(v2, adultMembers), "ann", { type: "turn", line: "l2", base: 0 }, T + 1000], "v2: the line's reader turns it; the cursor goes to the next line someone holds");
add("applyMessage", [world({ ...v2, cursor: "l4", cursor_gen: 2 }, adultMembers), "ann", { type: "turn", line: "l4", base: 2 }, T + 1000], "v2: a sound and an open part are skipped");
add("applyMessage", [world({ ...v2, cursor: "l3", cursor_gen: 1, turned: { line: "l2", base: 0 } }, adultMembers), "ann", { type: "turn", line: "l2", base: 0 }, T + 1000], "v2: a retried turn is a repeat");
add("applyMessage", [world({ ...v2, cursor: "l2", cursor_gen: 3 }, adultMembers), "ann", { type: "turn", line: "l2", base: 2 }, T + 1000], "v2: a turn from an old generation is stale");
add("applyMessage", [world(v2, adultMembers), "bob", { type: "turn", line: "l2", base: 0 }, T + 1000], "v2: another reader's line is not yours to turn");
add("applyMessage", [world({ ...v2, cursor: "l1" }, adultMembers), "host", { type: "turn", line: "l1", base: 0 }, T + 1000], "v2: the leader turns a direction nobody holds");
add("applyMessage", [world({ ...klass, cursor: "l2" }, classMembers), "d1", { type: "turn", line: "l2", base: 0 }, T + 1000], "v2: a class's teacher turns the page unless it says otherwise");
add("applyMessage", [world({ ...v2Open, cursor: "l6", cursor_gen: 3 }, adultMembers), "host", { type: "turn", line: "l6", base: 3 }, T + 1000], "v2: an open part the voice reads is not skipped");
add("applyMessage", [world({ ...v2Open, cursor: "l7", cursor_gen: 4 }, adultMembers), "tv", { type: "turn", line: "l7", base: 4 }, T + 1000], "v2: the voice turns the open line when its stand-in ends");
add("applyMessage", [world({ ...v2Open, cursor: "l8", cursor_gen: 5 }, adultMembers), "tv", { type: "turn", line: "l8", base: 5 }, T + 1000], "v2: the voice never turns a reader's line");
add("applyMessage", [world(v2, adultMembers), "host", { type: "readers-turn", on: false }, T + 1000], "v2: the leader paces instead");
add("applyMessage", [world({ ...v2, readers_turn: false }, adultMembers), "ann", { type: "turn", line: "l2", base: 0 }, T + 1000], "v2: with readers_turn off a reader's turn is refused");
add("applyMessage", [world(v2, adultMembers), "host", { type: "hold", on: true }, T + 1000], "v2: the leader holds");
add("applyMessage", [world(v2, adultMembers), "ann", { type: "hold", on: true }, T + 1000], "v2: only the leader or the owner holds");
add("applyMessage", [world({ ...v2, held: true, held_by: "host" }, adultMembers), "ann", { type: "turn", line: "l2", base: 0 }, T + 1000], "v2: held: a turn is refused");
add("applyMessage", [world({ ...v2, held: true, held_by: "host" }, adultMembers), "host", { type: "cursor", line: "l6", base: 0 }, T + 1000], "v2: held: the leader still moves the cursor");
add("applyMessage", [world({ ...adultRecord, cursor: "l2", held: true, held_by: "host" }, adultMembers), "ann", { type: "line-done", line: "l2", base: 0 }, T + 1000], "v2: held: line-done is refused");
add("applyMessage", [world({ ...v2, leader: "ann", held: true, held_by: "ann" }, adultMembers), "ann", { type: "leave" }, T + 1000], "v2: a hold ends when whoever held leaves");
add("applyMessage", [world(v2, adultMembers), "host", { type: "cast", part: "role:LUCY", to: "bob" }, T + 1000], "v2: the leader's cast overrides a claim");
add("applyMessage", [world(v2, adultMembers), "host", { type: "cast", part: "role:LUCY", to: null }, T + 1000], "v2: cast to null opens a part");
add("applyMessage", [world(v2, adultMembers), "host", { type: "cast", part: "role:NURSE", to: "tv" }, T + 1000], "v2: a screen is never cast");
add("applyMessage", [world(v2, adultMembers), "ann", { type: "cast", part: "role:NURSE", to: "bob" }, T + 1000], "v2: only the leader casts");
add("applyMessage", [world(klass, classMembers), "teacher", { type: "cast", part: "role:NURSE", to: "d1" }, T + 1000], "v2: a class casts on its board");
add("applyMessage", [world({ ...v2, cursor: "l1" }, adultMembers), "host", { type: "round", on: true }, T + 1000], "v2: going around: the readers present in join order, from the cursor");
add("applyMessage", [world(v2, adultMembers), "host", { type: "round", on: true, order: ["bob", "ann"] }, T + 1000], "v2: going around in the leader's order");
add("applyMessage", [world(v2, adultMembers), "host", { type: "round", on: true, order: ["tv"] }, T + 1000], "v2: a round of readers present only");
add("applyMessage", [world({ ...klass, cursor: "l1" }, [...classMembers, m("aide", 600, 600)]), "teacher", { type: "round", on: true }, T + 1000], "v2: a class goes around its seated readers");
const going = { ...v2, cursor: "l1", round: { order: ["host", "ann", "bob"], from: "l1" } };
for (const line of ["l2", "l3", "l4", "l6", "l7", "l8"]) add("whoReads", [going, cast, adultMembers, line, T + 3000], `v2: going around, each speech: ${line}`);
add("whoReads", [{ ...going, round: { order: ["host", "ann"], from: "l4" } }, cast, adultMembers, "l2", T + 3000], "v2: a line before the round keeps its claim");
add("nextMine", [going, cast, adultMembers[1], "l1"], "v2: going around: my next speech");
add("nextMine", [going, cast, adultMembers[2], "l1"], "v2: going around: whatever my part");
add("applyMessage", [world({ ...going, cursor: "l2", cursor_gen: 1 }, adultMembers), "host", { type: "turn", line: "l2", base: 1 }, T + 1000], "v2: a turn under the round goes by the round");
add("applyMessage", [world({ ...going, cursor: "l3", cursor_gen: 2 }, adultMembers), "ann", { type: "leave" }, T + 1000], "v2: a reader who leaves on their speech: the next reader takes it");
add("applyMessage", [world({ ...going, cursor: "l2", cursor_gen: 1 }, adultMembers), "bob", { type: "leave" }, T + 1000], "v2: a reader who leaves on another's speech: the order closes up");
add("settle", [{ ...going, claims: {} }, adultMembers.map((x) => (x.id === "host" ? { ...x, seen_at: T + 40 * MIN } : x)), T + 40 * MIN], "v2: a reader in the round is not forgotten while away");
add("recordRefusal", [{ ...going, mode: "record" }, cast, adultMembers[1], "l7"], "v2: going around, a reader records their turn's line");
// A speech is one part's lines until another part speaks; a sound between two of one part's lines does not end it.
const speechCast = [["l1", "directions"], ["l2", "role:LUCY"], ["l3", "role:LUCY"], ["l4", "role:TOM"], ["l5", "sound"], ["l6", "role:TOM"], ["l7", "role:NURSE"], ["l8", "role:LUCY"]];
for (const line of ["l3", "l6", "l7", "l8"]) add("whoReads", [going, speechCast, adultMembers, line, T + 3000], `v2: going around, one part's lines are one speech: ${line}`);
add("applyMessage", [world(v2, adultMembers), "ann", { type: "round", on: true }, T + 1000], "v2: only the leader goes around");
add("applyMessage", [world(v2, adultMembers), "host", { type: "round", on: true, order: ["ann", "bob", "ann"] }, T + 1000], "v2: a reader is in the round once");
add("applyMessage", [world(v2, adultMembers), "ann", { type: "readers-turn", on: false }, T + 1000], "v2: only the leader switches readers_turn");
add("applyMessage", [world(v2, adultMembers.map((x) => (x.id === "bob" ? { ...x, seen_at: T } : x))), "host", { type: "cast", part: "role:NURSE", to: "bob" }, T + 3 * MIN], "v2: a part is cast only to a reader present");
add("voiceOf", [v2Open, adultMembers, T + 3000], "v2: the voice is the screen while Read open parts is on");
add("voiceOf", [v2Open, noTv, T + 3000], "v2: no screen: the leader is the voice");
add("voiceOf", [v2, adultMembers, T + 3000], "v2: Read open parts off: no voice");
add("voiceOf", [v2Open, [...adultMembers, m("tv2", 1500, 1500, "screen")], T + 3000], "v2: two screens: the one that joined first");
add("voiceOf", [v2Open, noTv.map((x) => ({ ...x, seen_at: T })), T + 3 * MIN], "v2: nobody present to speak");
add("joinSnapshot", [{ ...going, read_open: true, held: true, held_by: "host" }, cast, adultMembers, "ann", T + 1000], "v2: the snapshot carries readers_turn, held, held_by, round and voice");
add("joinSnapshot", [{ ...going, cursor: "l3" }, cast, adultMembers, "bob", T + 1000], "v2: a late joiner's next speech under the round");
const { readers_turn: _rt, held: _h, held_by: _hb, round: _r, turned: _t, ...oldRoom } = adultClaimed;
add("joinSnapshot", [oldRoom, cast, adultMembers, "ann", T + 1000], "v2: a room made before v2 has nothing on");

const constants = {
  PROTOCOL_VERSION: P.PROTOCOL_VERSION,
  CODE_ALPHABET: P.CODE_ALPHABET,
  CODE_LENGTH: P.CODE_LENGTH,
  MAX_MEMBERS: P.MAX_MEMBERS,
  MEMBER_GONE_MS: P.MEMBER_GONE_MS,
  LEADER_GONE_MS: P.LEADER_GONE_MS,
  MEMBER_FORGET_MS: P.MEMBER_FORGET_MS,
  SEEN_REFRESH_MS: P.SEEN_REFRESH_MS,
  ROOM_IDLE_MS: P.ROOM_IDLE_MS,
  POLL_MS: P.POLL_MS,
  MODES: P.MODES,
  KINDS: P.KINDS,
  ROLES: P.ROLES,
  MAX_SEATS: P.MAX_SEATS,
};

const sha = createHash("sha256").update(readFileSync(protocolPath)).digest("hex");
writeFileSync(out, JSON.stringify({ protocol_sha256: sha, constants, cases }, null, 1) + "\n");
console.log(`wrote ${cases.length} cases to ${out}`);
