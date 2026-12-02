// Read rooms, protocol v2 (B41-read-together.md §5.2): readers turn the page,
// the leader holds, casts, goes around the room and hands the lead, and one
// device is the voice. Expectations here are written by hand, not taken from
// the protocol (the goldens are), so each rule was seen to fail before it was
// built. The transports carry the new messages like any other (§6).
import { describe, expect, it } from "vitest";
import { call } from "./helpers.js";
import { cast as realCast, script } from "./plays-helpers.js";
import * as P from "../src/read-protocol.js";

const T = 1_763_500_000_000;
const cast = [
  ["l1", "directions"],
  ["l2", "role:LUCY"],
  ["l3", "role:LUCY"],
  ["l4", "role:TOM"],
  ["l5", "sound"],
  ["l6", "role:TOM"],
  ["l7", "role:NURSE"],
  ["l8", "role:LUCY"],
  ["l9", "directions"],
  ["l10", "role:TOM"],
];
const m = (id, joined, role = "reader", extra = {}) => ({ id, role, seat: null, name: null, joined_at: T + joined, seen_at: T + 2000, ...extra });
const members = [m("host", 0), m("ann", 1000, "reader", { name: "Ann" }), m("bob", 2000, "reader", { name: "Bob" }), m("tv", 500, "screen")];
const adult = () => ({
  ...P.newRoom({ code: "ABC123", kind: "adult", script_id: "s", script_revision: "r", owner_name: "Ben" }, cast, "host", T).room,
  claims: { "role:LUCY": "ann", "role:TOM": "host" },
});
const at = (room, line, gen) => ({ ...room, cursor: line, cursor_gen: gen });
const NOW = T + 3000;
const send = (room, who, msg, ms = members) => P.applyMessage({ room, cast, members: ms }, who, msg, NOW);

describe("protocol v2: what a room starts with", () => {
  it("is version 2, and its snapshot says so", () => {
    expect(P.PROTOCOL_VERSION).toBe(2);
    expect(P.joinSnapshot(adult(), cast, members, "ann", NOW).v).toBe(2);
  });

  it("readers turn the page in an adult room; the teacher turns it in a class", () => {
    expect(adult().readers_turn).toBe(true);
    const k = P.newRoom({ code: "K", kind: "class", class_id: "C", script_id: "s", script_revision: "r", seats: [{ id: "s1", label: "A" }] }, cast, "t", T).room;
    expect(k.readers_turn).toBe(false);
    expect([adult().held, adult().held_by, adult().round]).toEqual([false, null, null]);
  });

  it("the snapshot carries readers_turn, held, held_by, round and voice", () => {
    const s = P.joinSnapshot(adult(), cast, members, "ann", NOW);
    expect([s.readers_turn, s.held, s.held_by, s.round, s.voice]).toEqual([true, false, null, null, null]);
  });

  it("a room made before v2 reads as one with nothing on", () => {
    const old = adult();
    for (const k of ["readers_turn", "held", "held_by", "round", "turned"]) delete old[k];
    const s = P.joinSnapshot(old, cast, members, "ann", NOW);
    expect([s.readers_turn, s.held, s.held_by, s.round, s.voice]).toEqual([false, false, null, null, null]);
    expect(send(at(old, "l2", 0), "ann", { type: "turn", line: "l2", base: 0 }).error).toBe("readers_turn_off");
  });
});

describe("protocol v2: turn (readers turn the page)", () => {
  it("the line's reader turns it, and the cursor moves to the next line someone holds", () => {
    const r = send(at(adult(), "l2", 0), "ann", { type: "turn", line: "l2", base: 0 });
    expect([r.room.cursor, r.room.cursor_gen, r.changed]).toEqual(["l3", 1, true]);
    expect(r.room.generation).toBe(adult().generation + 1);
  });

  it("lines nobody holds are skipped: the sound effect and the open part", () => {
    expect(send(at(adult(), "l4", 2), "host", { type: "turn", line: "l4", base: 2 }).room.cursor).toBe("l6");
    expect(send(at(adult(), "l6", 3), "host", { type: "turn", line: "l6", base: 3 }).room.cursor).toBe("l8");
  });

  it("someone else's line is not yours to turn", () => {
    expect(send(at(adult(), "l2", 0), "bob", { type: "turn", line: "l2", base: 0 }).error).toBe("not_your_line");
  });

  it("the leader may turn any line, a direction nobody holds too", () => {
    expect(send(at(adult(), "l1", 0), "host", { type: "turn", line: "l1", base: 0 }).room.cursor).toBe("l2");
    expect(send(at(adult(), "l1", 0), "ann", { type: "turn", line: "l1", base: 0 }).error).toBe("not_your_line");
  });

  it("a turn from an old generation is stale, with the generation now", () => {
    expect(send(at(adult(), "l2", 3), "ann", { type: "turn", line: "l2", base: 2 })).toEqual({ error: "stale", detail: 3 });
  });

  it("a turn of a line that is not the cursor is stale", () => {
    expect(send(at(adult(), "l3", 1), "ann", { type: "turn", line: "l2", base: 1 })).toEqual({ error: "stale", detail: 1 });
  });

  it("a retried turn is a repeat that changes nothing, not a stale refusal", () => {
    const once = send(at(adult(), "l2", 0), "ann", { type: "turn", line: "l2", base: 0 });
    const twice = send(once.room, "ann", { type: "turn", line: "l2", base: 0 });
    expect(twice.error).toBeUndefined();
    expect([twice.changed, twice.room.cursor, twice.room.cursor_gen]).toEqual([false, "l3", 1]);
  });

  it("with readers_turn off only the leader paces", () => {
    const room = { ...at(adult(), "l2", 0), readers_turn: false };
    expect(send(room, "ann", { type: "turn", line: "l2", base: 0 }).error).toBe("readers_turn_off");
  });

  it("the leader switches readers_turn; nobody else does", () => {
    const off = send(adult(), "host", { type: "readers-turn", on: false });
    expect([off.room.readers_turn, off.changed]).toEqual([false, true]);
    expect(send(adult(), "ann", { type: "readers-turn", on: false }).error).toBe("leader_only");
    expect(send(adult(), "host", { type: "readers-turn", on: "no" }).error).toBe("bad_message");
  });

  it("a turn of a line not in the script is refused", () => {
    expect(send(adult(), "ann", { type: "turn", line: "zz", base: 0 }).error).toBe("no_such_line");
  });
});

describe("protocol v2: the voice device", () => {
  const open = () => ({ ...adult(), read_open: true });
  it("is the earliest-joined live screen while Read open parts is on", () => {
    const two = [...members, m("tv2", 100, "screen")];
    expect(P.voiceOf(open(), two, NOW)).toBe("tv2");
    expect(P.voiceOf(adult(), two, NOW)).toBeNull();
  });

  it("is the leader when no screen is present, and nobody when the leader is gone too", () => {
    const noTv = members.filter((x) => x.id !== "tv");
    expect(P.voiceOf(open(), noTv, NOW)).toBe("host");
    const goneTv = members.map((x) => (x.id === "tv" ? { ...x, seen_at: T - P.MEMBER_GONE_MS - 1 } : x));
    expect(P.voiceOf(open(), goneTv, NOW)).toBe("host");
    const gone = noTv.map((x) => (x.id === "host" ? { ...x, seen_at: NOW - P.MEMBER_GONE_MS - 1 } : x));
    expect(P.voiceOf(open(), gone, NOW)).toBeNull();
  });

  it("an open part the voice reads is not skipped, and the voice turns it when its stand-in ends", () => {
    const r = send(at(open(), "l6", 3), "host", { type: "turn", line: "l6", base: 3 });
    expect(r.room.cursor).toBe("l7");
    expect(send(r.room, "tv", { type: "turn", line: "l7", base: 4 }).room.cursor).toBe("l8");
    expect(send(r.room, "bob", { type: "turn", line: "l7", base: 4 }).error).toBe("not_your_line");
  });

  it("the voice never turns a line a reader holds", () => {
    expect(send(at(open(), "l8", 4), "tv", { type: "turn", line: "l8", base: 4 }).error).toBe("not_your_line");
  });

  it("the snapshot names the voice", () => {
    expect(P.joinSnapshot(open(), cast, members, "ann", NOW).voice).toBe("tv");
  });
});

describe("protocol v2: hold", () => {
  it("the leader holds: turns and line-done are refused, and the snapshot names who holds", () => {
    const h = send(at(adult(), "l2", 0), "host", { type: "hold", on: true });
    expect([h.room.held, h.changed]).toEqual([true, true]);
    expect(send(h.room, "ann", { type: "turn", line: "l2", base: 0 }).error).toBe("held");
    const rec = { ...h.room, mode: "record" };
    expect(send(rec, "ann", { type: "line-done", line: "l2", base: 0 }).error).toBe("held");
    const s = P.joinSnapshot(h.room, cast, members, "ann", NOW);
    expect([s.held, s.held_by]).toEqual([true, "Ben"]);
  });

  it("the leader still moves the cursor while holding (a jump for a note)", () => {
    const h = send(at(adult(), "l2", 0), "host", { type: "hold", on: true });
    expect(send(h.room, "host", { type: "cursor", line: "l7", base: 0 }).room.cursor).toBe("l7");
  });

  it("only the leader or the owner holds; a held room lets go", () => {
    expect(send(adult(), "ann", { type: "hold", on: true }).error).toBe("leader_only");
    const led = { ...adult(), leader: "ann" };
    const byOwner = send(led, "host", { type: "hold", on: true });
    expect(byOwner.room.held).toBe(true);
    const s = P.joinSnapshot(send(led, "ann", { type: "hold", on: true }).room, cast, members, "bob", NOW);
    expect(s.held_by).toBe("Ann");
    expect(send(byOwner.room, "ann", { type: "hold", on: false }).room.held).toBe(false);
    expect(send(adult(), "host", { type: "hold", on: 1 }).error).toBe("bad_message");
  });

  it("a hold ends when whoever held leaves", () => {
    const led = { ...adult(), leader: "ann" };
    const h = send(led, "ann", { type: "hold", on: true });
    const out = send(h.room, "ann", { type: "leave" });
    expect([out.room.held, out.room.held_by]).toEqual([false, null]);
  });
});

describe("protocol v2: cast (the leader gives a part)", () => {
  it("gives an open part to a reader, and overrides a claim", () => {
    const r = send(adult(), "host", { type: "cast", part: "role:NURSE", to: "bob" });
    expect(r.room.claims["role:NURSE"]).toBe("bob");
    expect(send(adult(), "host", { type: "cast", part: "role:LUCY", to: "bob" }).room.claims["role:LUCY"]).toBe("bob");
  });

  it("opens a part with to: null", () => {
    const r = send(adult(), "host", { type: "cast", part: "role:LUCY", to: null });
    expect(r.room.claims).toEqual({ "role:TOM": "host" });
  });

  it("is the leader's alone, in an adult room, to a live reader", () => {
    expect(send(adult(), "ann", { type: "cast", part: "role:NURSE", to: "bob" }).error).toBe("leader_only");
    expect(send(adult(), "host", { type: "cast", part: "role:NURSE", to: "tv" }).error).toBe("readers_only");
    expect(send(adult(), "host", { type: "cast", part: "role:NURSE", to: "nobody" }).error).toBe("no_such_member");
    expect(send(adult(), "host", { type: "cast", part: "role:KING", to: "bob" }).error).toBe("no_such_part");
    const gone = members.map((x) => (x.id === "bob" ? { ...x, seen_at: NOW - P.MEMBER_GONE_MS - 1 } : x));
    expect(send(adult(), "host", { type: "cast", part: "role:NURSE", to: "bob" }, gone).error).toBe("no_such_member");
    const k = { ...adult(), kind: "class", claims: {} };
    expect(send(k, "host", { type: "cast", part: "role:NURSE", to: "bob" }).error).toBe("class_assignments_only");
  });
});

describe("protocol v2: going around the room (each speech)", () => {
  it("the leader turns it on: the readers present in join order, from the cursor; screens are not in it", () => {
    const r = send(at(adult(), "l1", 0), "host", { type: "round", on: true });
    expect(r.room.round).toEqual({ order: ["host", "ann", "bob"], from: "l1" });
    expect(P.joinSnapshot(r.room, cast, members, "ann", NOW).round).toEqual({ order: ["host", "ann", "bob"], from: "l1" });
  });

  it("each speech goes to the next reader, whatever its part; a sound between two lines of one part is one speech", () => {
    const room = send(at(adult(), "l1", 0), "host", { type: "round", on: true }).room;
    const reader = (line) => P.whoReads(room, cast, members, line, NOW).members[0];
    expect(["l2", "l3", "l4", "l6", "l7", "l8", "l10"].map(reader)).toEqual(["host", "host", "ann", "ann", "bob", "host", "ann"]);
    expect(P.nextMine(room, cast, members[1], "l1")).toEqual({ line: "l4", in: 3 });
  });

  it("lines before the round began keep their claims", () => {
    const room = send(at(adult(), "l4", 2), "host", { type: "round", on: true }).room;
    expect(P.whoReads(room, cast, members, "l2", NOW).members).toEqual(["ann"]);
    expect(P.whoReads(room, cast, members, "l4", NOW).members).toEqual(["host"]);
  });

  it("a turn under the round goes by the round, not the claims", () => {
    const room = send(at(adult(), "l2", 0), "host", { type: "round", on: true }).room;
    expect(send(room, "ann", { type: "turn", line: "l2", base: 0 }).error).toBe("not_your_line");
    const a = send(room, "host", { type: "turn", line: "l2", base: 0 });
    expect(a.room.cursor).toBe("l3");
  });

  it("the leader's own order, of readers in the room", () => {
    const r = send(adult(), "host", { type: "round", on: true, order: ["bob", "ann"] });
    expect(r.room.round.order).toEqual(["bob", "ann"]);
    expect(P.whoReads(r.room, cast, members, "l2", NOW).members).toEqual(["bob"]);
    for (const order of [["tv"], ["bob", "bob"], ["zed"], [], "bob"]) {
      expect(send(adult(), "host", { type: "round", on: true, order }).error).toBe("bad_order");
    }
  });

  it("only the leader goes around, and turns it off", () => {
    expect(send(adult(), "ann", { type: "round", on: true }).error).toBe("leader_only");
    const on = send(adult(), "host", { type: "round", on: true }).room;
    expect(send(on, "host", { type: "round", on: false }).room.round).toBeNull();
  });

  it("a reader who leaves drops out at the next line: their own speech goes to the next reader", () => {
    const room = send(at(adult(), "l1", 0), "host", { type: "round", on: true }).room;
    const out = send(at(room, "l4", 2), "ann", { type: "leave" });
    expect(out.room.round).toEqual({ order: ["bob", "host"], from: "l4" });
    expect(P.whoReads(out.room, cast, out.members, "l4", NOW).members).toEqual(["bob"]);
  });

  it("a reader who leaves on someone else's speech: that reader keeps it, and the order closes up", () => {
    const room = send(at(adult(), "l1", 0), "host", { type: "round", on: true }).room;
    const out = send(at(room, "l2", 1), "bob", { type: "leave" });
    expect(out.room.round).toEqual({ order: ["host", "ann"], from: "l2" });
    expect(["l2", "l4", "l7"].map((l) => P.whoReads(out.room, cast, out.members, l, NOW).members[0])).toEqual(["host", "ann", "host"]);
  });

  it("a reader in the round is not forgotten while away", () => {
    const room = send(adult(), "host", { type: "round", on: true }).room;
    const later = T + 40 * 60 * 1000;
    const away = members.map((x) => (x.id === "host" ? { ...x, seen_at: later } : x));
    const s = P.settle({ ...room, claims: {} }, away, later);
    expect(s.members.map((x) => x.id)).toEqual(["host", "ann", "bob"]);
  });
});

describe("protocol v2: hand the lead", () => {
  it("the leader hands the lead to a reader; the snapshot shows it", () => {
    const r = send(adult(), "host", { type: "lead", to: "ann" });
    const s = P.joinSnapshot(r.room, cast, r.members, "ann", NOW);
    expect([s.leader, s.you.leads, s.leader_name]).toEqual(["ann", true, "Ann"]);
  });
});

/* ---- Both transports ---- */

const NO_DO = { READ_ROOMS: undefined };
const read = (method, path, { key, body: b, envOverride } = {}) => call(method, `/v1/read${path}`, { body: b, envOverride, headers: key ? { "x-read-key": key } : {} });
const speaking = [...new Set(realCast.map((l) => l[1]).filter((p) => p.startsWith("role:")))];

async function openRoom(opts) {
  const r = await read("POST", "", { body: { script_id: script.id, script_revision: script.revision, cast: realCast.map(([id, part]) => ({ id, part })), owner_name: "Ben" }, ...opts });
  expect(r.status, await r.clone().text()).toBe(200);
  return r.json();
}
async function join(code, name, opts) {
  const r = await read("POST", `/${code}/join`, { body: { name }, ...opts });
  expect(r.status).toBe(200);
  return r.json();
}

describe("protocol v2 over both transports", () => {
  for (const [label, opts] of [["the Durable Object", {}], ["D1 polling", { envOverride: NO_DO }]]) {
    it(`${label}: a reader's turn reaches the leader, a hold refuses it (409), and the lead is handed`, async () => {
      const h = await openRoom(opts);
      const ann = await join(h.code, "Ann", opts);
      const first = realCast.findIndex((l) => l[1] === speaking[0]);
      expect((await read("POST", `/${h.code}/send`, { key: ann.member_key, body: { type: "claim", part: speaking[0] }, ...opts })).status).toBe(200);
      let s = await (await read("POST", `/${h.code}/send`, { key: h.member_key, body: { type: "cursor", line: realCast[first][0], base: 0 }, ...opts })).json();
      expect(s.readers_turn).toBe(true);
      const turned = await read("POST", `/${h.code}/send`, { key: ann.member_key, body: { type: "turn", line: realCast[first][0], base: s.cursor_gen }, ...opts });
      expect(turned.status).toBe(200);
      s = await (await read("GET", `/${h.code}`, { key: h.member_key, ...opts })).json();
      expect(s.cursor).not.toBe(realCast[first][0]);
      expect(s.cursor_gen).toBe(2);
      expect((await read("POST", `/${h.code}/send`, { key: h.member_key, body: { type: "hold", on: true }, ...opts })).status).toBe(200);
      const held = await read("POST", `/${h.code}/send`, { key: ann.member_key, body: { type: "turn", line: s.cursor, base: s.cursor_gen }, ...opts });
      expect([held.status, (await held.json()).error]).toEqual([409, "held"]);
      const seen = await (await read("GET", `/${h.code}`, { key: ann.member_key, ...opts })).json();
      expect([seen.held, seen.held_by]).toEqual([true, "Ben"]);
      const off = await read("POST", `/${h.code}/send`, { key: h.member_key, body: { type: "readers-turn", on: false }, ...opts });
      expect(off.status).toBe(200);
      const refused = await read("POST", `/${h.code}/send`, { key: ann.member_key, body: { type: "turn", line: s.cursor, base: s.cursor_gen }, ...opts });
      expect([refused.status, (await refused.json()).error]).toEqual([409, "readers_turn_off"]);
      const bad = await read("POST", `/${h.code}/send`, { key: h.member_key, body: { type: "round", on: true, order: ["nobody"] }, ...opts });
      expect([bad.status, (await bad.json()).error]).toEqual([422, "bad_order"]);
      expect((await read("POST", `/${h.code}/send`, { key: h.member_key, body: { type: "lead", to: ann.you.id }, ...opts })).status).toBe(200);
      const led = await (await read("GET", `/${h.code}`, { key: ann.member_key, ...opts })).json();
      expect([led.you.leads, led.leader_name]).toEqual([true, "Ann"]);
    });
  }

  it("the Durable Object and D1 polling end in the same state after the same v2 script", async () => {
    async function run(opts) {
      const h = await openRoom(opts);
      const ann = await join(h.code, "Ann", opts);
      const bob = await join(h.code, "Bob", opts);
      const ids = { [h.you.id]: "host", [ann.you.id]: "ann", [bob.you.id]: "bob" };
      const k = { host: h.member_key, ann: ann.member_key, bob: bob.member_key };
      const id = { host: h.you.id, ann: ann.you.id, bob: bob.you.id };
      const steps = [
        ["host", { type: "cast", part: speaking[0], to: id.ann }],
        ["ann", { type: "cast", part: speaking[1], to: id.ann }],
        ["host", { type: "round", on: true, order: [id.bob, id.ann] }],
        ["host", { type: "read-open", open: true }],
        ["host", { type: "hold", on: true }],
        ["bob", { type: "hold", on: false }],
        ["host", { type: "hold", on: false }],
        ["host", { type: "lead", to: id.bob }],
        ["bob", { type: "readers-turn", on: false }],
      ];
      const statuses = [];
      for (const [who, msg] of steps) {
        const r = await read("POST", `/${h.code}/send`, { key: k[who], body: msg, ...opts });
        statuses.push([r.status, r.status === 200 ? null : (await r.json()).error]);
      }
      const f = await (await read("GET", `/${h.code}`, { key: k.ann, ...opts })).json();
      const n = (x) => ids[x] || x;
      return {
        statuses,
        state: {
          leader: n(f.leader),
          claims: Object.fromEntries(Object.entries(f.claims).map(([p, x]) => [p, n(x)])),
          round: f.round && { order: f.round.order.map(n), from: f.round.from },
          held: f.held,
          readers_turn: f.readers_turn,
          voice: n(f.voice),
          v: f.v,
        },
      };
    }
    const a = await run({});
    const b = await run({ envOverride: NO_DO });
    expect(a).toEqual(b);
    expect(a.statuses.map((s) => s[1])).toEqual([null, "leader_only", null, null, null, "leader_only", null, null, null]);
    expect(a.state).toMatchObject({ leader: "bob", round: { order: ["bob", "ann"] }, held: false, readers_turn: false, voice: "bob", v: 2 });
  });
});
