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
add("recordRefusal", [{ ...adultClaimed, recorded: true }, cast, adultMembers[1], "l4"], "a take still waiting after the room left Record");
add("recordRefusal", [adultRecord, cast, adultMembers[3], "l4"], "a screen records nothing");
add("recordRefusal", [adultRecord, cast, adultMembers[0], "l3"], "the receiver records into its own device");
add("recordRefusal", [record, cast, classMembers[1], "l4"], "a seat records a line in its range, not only the cursor's");
add("recordRefusal", [record, cast, classMembers[1], "l8"], "not past the seat's range");
add("recordRefusal", [{ ...record, ended: true }, cast, classMembers[1], "l2"], "an ended room takes nothing");
add("recordRefusal", [record, cast, classMembers[1], "zz"], "no such line");
add("joinSnapshot", [{ ...adultRecord, leader: "ann" }, cast, named, "bob", T + 1000], "names travel with members, and the receiver is the leader");
add("joinSnapshot", [{ ...record, leader: "d2" }, cast, classMembers, "teacher", T + 1000], "the teacher receives while a seat leads");

// Everyone (PLAYS-DESIGN §12.3 mode 0, bible B21).
const crowdCast = [["c1", "role:LUCY"], ["c2", "role:ALL"], ["c3", "role:TOM"], ["c4", "role:ALL"]];
const crowd = { ...P.newRoom({ code: "ALL123", kind: "adult", script_id: "gut-1", script_revision: "r1" }, crowdCast, "host", T).room, claims: { "role:LUCY": "ann", "role:TOM": "host", "role:ALL": "bob" } };
const marked = { ...crowd, everyone: ["role:ALL"] };
const recording = { ...marked, mode: "record", cursor: "c1" };
for (const [who, m] of [["host", adultMembers[0]], ["ann", adultMembers[1]], ["bob", adultMembers[2]], ["the screen", adultMembers[3]]]) {
  add("nextMine", [marked, crowdCast, m, "c2"], `an Everyone line is next for each reader: ${who}`);
}
add("whoReads", [marked, crowdCast, adultMembers, "c2", T + 1000], "held by none");
add("whoReads", [recording, crowdCast, adultMembers, "c2", T + 1000], "in Record the receiving device reads it");
add("whoReads", [{ ...marked, mode: "record", kind: "class", owner: "host", assignments: [] }, crowdCast, adultMembers, "c4", T + 1000], "a class's teacher receives it");
add("nextMine", [recording, crowdCast, adultMembers[2], "c2"], "a reader records no Everyone line");
add("nextMine", [recording, crowdCast, adultMembers[0], "c2"], "the receiver does");
add("recordRefusal", [recording, crowdCast, adultMembers[2], "c2"], "no reader sends an Everyone take");
const crowdWorld = { room: crowd, cast: crowdCast, members: adultMembers };
const say = (w, who, on, part = "role:ALL") => add("applyMessage", [w, who, { type: "everyone", part, on }, T + 1000], `everyone ${part} ${on} by ${who}, ${w.room.mode}`);
say(crowdWorld, "host", true);
say(crowdWorld, "ann", true);
say(crowdWorld, "host", true, "role:LUCY");
say({ ...crowdWorld, room: recording }, "host", false);
say({ ...crowdWorld, room: marked }, "host", false);
add("applyMessage", [{ ...crowdWorld, room: recording }, "host", { type: "line-done", line: "c1", base: 0 }, T + 1000], "not the receiver's line: refused");
add("applyMessage", [{ ...crowdWorld, room: { ...recording, cursor: "c2", claims: {} } }, "host", { type: "line-done", line: "c2", base: 0 }, T + 1000], "the receiver ends an Everyone line");
add("applyMessage", [{ ...crowdWorld, room: { ...recording, claims: { "role:LUCY": "ann" } } }, "ann", { type: "line-done", line: "c1", base: 0 }, T + 1000], "an Everyone line is not skipped though nobody claimed it");
add("joinSnapshot", [marked, crowdCast, adultMembers, "ann", T + 1000], "the snapshot names Everyone parts");

// The Sound seat (PLAYS-DESIGN §12.2, bible B22).
const sounding = { ...adultClaimed, sound_by: "ann", pads: ["doors-door-open", "bells-school"] };
const noScreen = adultMembers.filter((x) => x.role !== "screen");
add("scenePads", [["weather-thunder", "own/1", null, "doors-door-open", "weather-thunder"], ["doors-door-open", "bells-school"]], "placed first, then added; pack ids only, each once");
add("scenePads", [Array.from({ length: 9 }, (_, i) => `p-${i}`), Array.from({ length: 9 }, (_, i) => `a-${i}`)], "twelve a scene at most");
add("soundRefusal", [adultClaimed, adultMembers, "bob", T + 1000], "any reader takes a free Sound seat");
add("soundRefusal", [sounding, adultMembers, "bob", T + 1000], "one holder at a time");
add("soundRefusal", [{ ...sounding, sound_by: "ann" }, adultMembers, "bob", T + 3 * MIN], "a holder gone two minutes has given it up");
add("soundRefusal", [adultClaimed, adultMembers, "tv", T + 1000], "a screen holds nothing");
add("soundRefusal", [{ ...adultClaimed, mode: "record" }, adultMembers, "bob", T + 1000], "not in Record");
add("pressRefusal", [sounding, adultMembers, "ann", "doors-door-open", T + 1000], "the holder presses a pad");
add("pressRefusal", [sounding, adultMembers, "ann", null, T + 1000], "Stop");
add("pressRefusal", [sounding, adultMembers, "host", "doors-door-open", T + 1000], "only the holder, the leader included");
add("pressRefusal", [sounding, noScreen, "ann", "doors-door-open", T + 1000], "no screen, no sound");
add("pressRefusal", [sounding, adultMembers, "ann", "weather-rain", T + 1000], "a cue the screen was not given");
add("pressRefusal", [{ ...sounding, mode: "record" }, adultMembers, "ann", "doors-door-open", T + 1000], "never during a take");
add("soundsAfter", [[{ n: 3, cue: "bells-school", at: T }, { n: 4, cue: null, at: T }], 3], "only what has not been played");
add("applyMessage", [world(adultClaimed, adultMembers), "bob", { type: "sound", take: true }, T + 1000], "a reader takes Sound");
add("applyMessage", [world(sounding, adultMembers), "bob", { type: "sound", take: true }, T + 1000], "Sound is taken");
add("applyMessage", [world(sounding, adultMembers), "ann", { type: "sound", take: false }, T + 1000], "Done frees it");
add("applyMessage", [world({ ...sounding, pads: [] }, adultMembers), "ann", { type: "pads", cues: ["doors-door-open"] }, T + 1000], "the holder gives the screen the scene's pads");
add("applyMessage", [world(sounding, adultMembers), "ann", { type: "pads", cues: ["own/1"] }, T + 1000], "an own sound never travels");
add("applyMessage", [world(sounding, adultMembers), "ann", { type: "pad", cue: "bells-school" }, T + 1000], "a press is numbered for the screen");
add("applyMessage", [world({ ...sounding, sound_n: 4, heard: [{ n: 4, cue: "bells-school", at: T }] }, adultMembers), "ann", { type: "pad", cue: null }, T + 20_000], "Stop, and an old press is dropped");
add("applyMessage", [world({ ...sounding, sound_n: 1, heard: [{ n: 1, cue: "bells-school", at: T }] }, adultMembers), "host", { type: "mode", mode: "record" }, T + 1000], "Record silences the screen");
add("applyMessage", [world(sounding, adultMembers), "ann", { type: "leave" }, T + 1000], "leaving frees Sound");
add("joinSnapshot", [{ ...sounding, sound_n: 2, heard: [{ n: 1, cue: "bells-school", at: T - 20_000 }, { n: 2, cue: null, at: T }] }, cast, adultMembers, "tv", T + 1000], "a screen reads the holder, the pads, and the recent presses");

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
  MAX_PADS: P.MAX_PADS,
  HEARD_MS: P.HEARD_MS,
  MAX_HEARD: P.MAX_HEARD,
};

const sha = createHash("sha256").update(readFileSync(protocolPath)).digest("hex");
writeFileSync(out, JSON.stringify({ protocol_sha256: sha, constants, cases }, null, 1) + "\n");
console.log(`wrote ${cases.length} cases to ${out}`);
