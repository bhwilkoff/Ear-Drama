// Seat cards (PLAYS-DESIGN §12.4 and §12.12 item 11; headline H7 of 1.3, 2026-12-19: children
// first; the teacher decides). A class's code alone lists nothing and opens nothing; a seat opens
// to the code and its own 4-digit PIN, kept as a salted hash and shown once. Wrong PINs close the
// card door for the class, at one D1 write each. Older clients keep the Code and name way in, and
// against a Seat cards class read a refusal they already know ("Joining is locked.").
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { call, env, installProviderKeys, signIn } from "./helpers.js";
import { drawPin, pinLock, PIN_DAY_FAILS, PIN_WINDOW_FAILS, PIN_WINDOW_MS } from "../src/plays-seats.js";
import { MAX_SEATS } from "../src/read-protocol.js";
import { sha256Hex } from "../src/jwt.js";

beforeEach(() => {
  installProviderKeys();
});
afterEach(() => vi.restoreAllMocks());

let n = 0;
const person = (label) => signIn(`card-${label}-${n++}`);
const LABELS = ["Lucy", "Tom", "Ana"];

async function cardClass(teacher, { access = "card", under13 = false, labels = LABELS } = {}) {
  const r = await call("POST", "/v1/plays/classes", { token: teacher.access_token, body: { name: "Room 9", under13, ...(access ? { access } : {}) } });
  expect(r.status, await r.clone().text()).toBe(201);
  const c = await r.json();
  const s = await call("POST", `/v1/plays/classes/${c.id}/seats`, { token: teacher.access_token, body: { labels } });
  expect(s.status).toBe(201);
  const out = await s.json();
  const seats = Object.fromEntries(out.seats.map((x) => [x.label, x.id]));
  const pins = Object.fromEntries(out.seats.map((x) => [x.label, out.pins[x.id]]));
  return { ...c, seats, pins };
}

const join = (code, pin, opts = {}) => call("POST", "/v1/plays/seat/join", { body: { code, ...(pin === undefined ? {} : { pin }) }, ...opts });
const seatHome = (key) => call("GET", "/v1/plays/seat", { headers: { "x-seat-key": key } });
const wrongPins = (c, count) => {
  const used = new Set(Object.values(c.pins));
  const out = [];
  for (let i = 0; out.length < count; i++) {
    const p = String(i).padStart(4, "0");
    if (!used.has(p)) out.push(p);
  }
  return out;
};

/** The D1 statements a request writes (INSERT, UPDATE, DELETE), counted through a wrapped binding. */
function counting() {
  const writes = [];
  const DB = new Proxy(env.DB, {
    get(t, k) {
      if (k === "prepare") return (sql) => { if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql)) writes.push(sql); return t.prepare(sql); };
      const v = t[k];
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  return { DB, writes };
}

describe("seat cards: the code alone lists nothing and opens nothing", () => {
  it("a Seat cards class answers its code with no name, and opens a seat only to the right PIN", async () => {
    const t = await person("door");
    const c = await cardClass(t);
    expect(c.access).toBe("card");
    for (const path of ["list", "claim"]) {
      const r = await call("POST", `/v1/plays/seat/${path}`, { body: { code: c.code, seat: c.seats.Lucy } });
      expect(r.status).toBe(403);
      const text = await r.text();
      expect(JSON.parse(text).error).toBe("joining_locked");
      for (const l of LABELS) expect(text).not.toContain(l);
    }
    const bare = await join(c.code);
    expect(bare.status).toBe(400);
    expect((await bare.json()).error).toBe("seat_pin_required");
    const [bad] = wrongPins(c, 1);
    const wrong = await join(c.code.toLowerCase(), bad);
    expect(wrong.status).toBe(403);
    const wrongText = await wrong.text();
    expect(JSON.parse(wrongText).error).toBe("seat_pin_wrong");
    for (const l of LABELS) expect(wrongText).not.toContain(l);
    const right = await join(c.code, c.pins.Tom);
    expect(right.status).toBe(201);
    const got = await right.json();
    expect(got.seat).toEqual({ id: c.seats.Tom, label: "Tom" });
    expect(got.class).toMatchObject({ id: c.id, name: "Room 9", under13: false });
    expect((await seatHome(got.seat_key)).status).toBe(200);
    // A second device with the same card is refused, and names nobody.
    const again = await join(c.code, c.pins.Tom);
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe("seat_in_use");
    expect((await join("ZZZZZZZZ", c.pins.Ana)).status).toBe(404);
  });

  it("a PIN is four digits, different in the class, kept only as a salted hash, and in no roster or export", async () => {
    for (let i = 0; i < 200; i++) expect(drawPin()).toMatch(/^[0-9]{4}$/);
    const t = await person("hash");
    const labels = Array.from({ length: MAX_SEATS }, (_, i) => `Seat ${i}`);
    const c = await cardClass(t, { labels });
    const pins = Object.values(c.pins);
    expect(pins).toHaveLength(MAX_SEATS);
    expect(new Set(pins).size).toBe(MAX_SEATS);
    const row = await env.DB.prepare("SELECT pin_salt, pin_hash FROM play_class_seats WHERE class_id = ?1 AND id = ?2").bind(c.id, c.seats["Seat 0"]).first();
    expect(row.pin_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.pin_hash).not.toBe(await sha256Hex(c.pins["Seat 0"]));
    expect(row.pin_hash).toBe(await sha256Hex(`${row.pin_salt}:${c.pins["Seat 0"]}`));
    const other = await env.DB.prepare("SELECT pin_salt FROM play_class_seats WHERE class_id = ?1 AND id = ?2").bind(c.id, c.seats["Seat 1"]).first();
    expect(other.pin_salt).not.toBe(row.pin_salt);
    const klass = await (await call("GET", `/v1/plays/classes/${c.id}`, { token: t.access_token })).text();
    const exp = await (await call("GET", `/v1/plays/classes/${c.id}/export`, { token: t.access_token })).text();
    for (const body of [klass, exp]) {
      expect(body).not.toContain(row.pin_hash);
      expect(body).not.toContain(row.pin_salt);
    }
    expect(JSON.parse(klass).seats[0]).toMatchObject({ pin: true, claimed: false });
    expect(JSON.parse(klass).access).toBe("card");
  });
});

describe("the teacher decides the way in", () => {
  it("a class made with no access is Code and name (a 1.2 client); an under-13 class is always Seat cards", async () => {
    const t = await person("ways");
    const old = await cardClass(t, { access: null });
    expect(old.access).toBe("name");
    const seated = await join(old.code, old.pins.Lucy);
    expect(seated.status).toBe(409);
    expect((await seated.json()).error).toBe("seat_required");
    const kid = await cardClass(t, { access: null, under13: true });
    expect(kid.access).toBe("card");
    const refused = await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Room 3", under13: true, access: "name" } });
    expect(refused.status).toBe(422);
    expect((await refused.json()).error).toBe("seat_cards_required");
    expect((await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Room 4", access: "door" } })).status).toBe(400);
    const listed = await (await call("GET", "/v1/plays/classes", { token: t.access_token })).json();
    expect(Object.fromEntries(listed.teaching.map((x) => [x.id, x.access]))).toMatchObject({ [old.id]: "name", [kid.id]: "card" });
  });

  it("PATCH { access } switches a class, its teacher alone, never an under-13 class to Code and name", async () => {
    const t = await person("patch");
    const stranger = await person("patch-x");
    const c = await cardClass(t, { access: null });
    expect((await call("PATCH", `/v1/plays/classes/${c.id}`, { token: stranger.access_token, body: { access: "card" } })).status).toBe(403);
    const r = await call("PATCH", `/v1/plays/classes/${c.id}`, { token: t.access_token, body: { access: "card" } });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id: c.id, access: "card" });
    expect((await call("POST", "/v1/plays/seat/list", { body: { code: c.code } })).status).toBe(403);
    expect((await join(c.code, c.pins.Ana)).status).toBe(201);
    expect((await call("PATCH", `/v1/plays/classes/${c.id}`, { token: t.access_token, body: { access: "name" } })).status).toBe(200);
    expect((await call("POST", "/v1/plays/seat/list", { body: { code: c.code } })).status).toBe(200);
    // The end date still changes through the same route.
    const end = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    expect((await call("PATCH", `/v1/plays/classes/${c.id}`, { token: t.access_token, body: { ends_on: end } })).status).toBe(200);
    const kid = await cardClass(t, { access: null, under13: true });
    const no = await call("PATCH", `/v1/plays/classes/${kid.id}`, { token: t.access_token, body: { access: "name" } });
    expect(no.status).toBe(422);
    expect((await no.json()).error).toBe("seat_cards_required");
  });
});

describe("wrong PINs close the card door briefly, one write each", () => {
  it(`${PIN_WINDOW_FAILS} wrong PINs close it, even to a right one; a missing PIN and a closed door write nothing; New code opens it`, async () => {
    const t = await person("lock");
    const c = await cardClass(t);
    const missing = counting();
    expect((await join(c.code, undefined, { envOverride: { DB: missing.DB } })).status).toBe(400);
    expect(missing.writes).toEqual([]);
    const bad = wrongPins(c, PIN_WINDOW_FAILS);
    for (const [i, p] of bad.entries()) {
      const w = counting();
      const r = await join(c.code, p, { envOverride: { DB: w.DB } });
      expect(r.status, `wrong PIN ${i + 1}`).toBe(403);
      expect(w.writes, `wrong PIN ${i + 1} writes once`).toHaveLength(1);
    }
    const closed = counting();
    const locked = await join(c.code, c.pins.Lucy, { envOverride: { DB: closed.DB } });
    expect(locked.status).toBe(429);
    const body = await locked.json();
    expect(body.error).toBe("seat_pin_locked");
    expect(body.detail).toBeGreaterThan(0);
    expect(body.detail).toBeLessThanOrEqual(PIN_WINDOW_MS / 1000);
    expect(closed.writes).toEqual([]);
    const rotated = await (await call("POST", `/v1/plays/classes/${c.id}/rotate-code`, { token: t.access_token })).json();
    expect((await join(c.code, c.pins.Lucy)).status).toBe(404);
    const open = counting();
    expect((await join(rotated.code, c.pins.Lucy, { envOverride: { DB: open.DB } })).status).toBe(201);
    expect(open.writes).toHaveLength(1);
  });

  it(`the window passes after ${PIN_WINDOW_MS / 60000} minutes; ${PIN_DAY_FAILS} in a day close it until the next day`, () => {
    const now = Date.UTC(2026, 11, 19, 15, 0, 0);
    const day = Math.floor(now / 86400000);
    const base = { pin_window_at: 0, pin_window_fails: 0, pin_day: 0, pin_day_fails: 0 };
    expect(pinLock(base, now)).toBe(0);
    expect(pinLock({ ...base, pin_window_at: now - 60000, pin_window_fails: PIN_WINDOW_FAILS - 1 }, now)).toBe(0);
    expect(pinLock({ ...base, pin_window_at: now - 60000, pin_window_fails: PIN_WINDOW_FAILS }, now)).toBe(now - 60000 + PIN_WINDOW_MS);
    expect(pinLock({ ...base, pin_window_at: now - PIN_WINDOW_MS - 1, pin_window_fails: PIN_WINDOW_FAILS }, now)).toBe(0);
    expect(pinLock({ ...base, pin_day: day, pin_day_fails: PIN_DAY_FAILS }, now)).toBe((day + 1) * 86400000);
    expect(pinLock({ ...base, pin_day: day - 1, pin_day_fails: PIN_DAY_FAILS }, now)).toBe(0);
    expect(pinLock({ ...base, pin_day: day, pin_day_fails: PIN_DAY_FAILS - 1 }, now)).toBe(0);
  });

  it("the day's count is kept across windows and closes the door on the route", async () => {
    const t = await person("day");
    const c = await cardClass(t);
    const day = Math.floor(Date.now() / 86400000);
    await env.DB.prepare("UPDATE play_classes SET pin_day = ?2, pin_day_fails = ?3 WHERE id = ?1").bind(c.id, day, PIN_DAY_FAILS - 1).run();
    expect((await join(c.code, wrongPins(c, 1)[0])).status).toBe(403);
    expect((await join(c.code, c.pins.Ana)).status).toBe(429);
  });
});

describe("the teacher unlocks the card door", () => {
  const unlock = (c, who) => call("POST", `/v1/plays/classes/${c.id}/unlock`, { token: who.access_token });
  const klass = async (c, who) => (await call("GET", `/v1/plays/classes/${c.id}`, { token: who.access_token })).json();

  it("the class page says it is locked; Unlock opens it with the same code and cards, the teacher's alone", async () => {
    const t = await person("unlock");
    const stranger = await person("unlock-x");
    const c = await cardClass(t);
    expect((await klass(c, t)).pin_locked).toBe(false);
    const day = Math.floor(Date.now() / 86400000);
    await env.DB.prepare("UPDATE play_classes SET pin_day = ?2, pin_day_fails = ?3, pin_window_at = ?4, pin_window_fails = ?5 WHERE id = ?1")
      .bind(c.id, day, PIN_DAY_FAILS, Date.now(), PIN_WINDOW_FAILS)
      .run();
    expect((await klass(c, t)).pin_locked).toBe(true);
    expect((await unlock(c, stranger)).status).toBe(403);
    expect((await join(c.code, c.pins.Lucy)).status).toBe(429);
    expect((await unlock(c, t)).status).toBe(204);
    expect((await klass(c, t)).pin_locked).toBe(false);
    expect((await join(c.code, c.pins.Lucy)).status).toBe(201);
  });
});

describe("New PIN and Print seat cards", () => {
  it("New PIN: the old card opens nothing, the device holding the seat is let go, the new PIN opens it; the teacher's alone", async () => {
    const t = await person("reissue");
    const stranger = await person("reissue-x");
    const c = await cardClass(t);
    const first = (await (await join(c.code, c.pins.Lucy)).json()).seat_key;
    expect((await call("POST", `/v1/plays/classes/${c.id}/seats/${c.seats.Lucy}/pin`, { token: stranger.access_token })).status).toBe(403);
    expect((await call("POST", `/v1/plays/classes/${c.id}/seats/nope/pin`, { token: t.access_token })).status).toBe(404);
    const r = await call("POST", `/v1/plays/classes/${c.id}/seats/${c.seats.Lucy}/pin`, { token: t.access_token });
    expect(r.status).toBe(200);
    const { seat, pin } = await r.json();
    expect(seat).toEqual({ id: c.seats.Lucy, label: "Lucy" });
    expect(pin).toMatch(/^[0-9]{4}$/);
    expect(pin).not.toBe(c.pins.Lucy);
    expect(Object.values(c.pins)).not.toContain(pin);
    expect((await seatHome(first)).status).toBe(401);
    expect((await join(c.code, c.pins.Lucy)).status).toBe(403);
    expect((await join(c.code, pin)).status).toBe(201);
  });

  it("Print seat cards: a new PIN for each seat on no device; earlier cards stop working; a seat on a device keeps its key", async () => {
    const t = await person("cards");
    const stranger = await person("cards-x");
    const c = await cardClass(t);
    const tom = (await (await join(c.code, c.pins.Tom)).json()).seat_key;
    expect((await call("POST", `/v1/plays/classes/${c.id}/cards`, { token: stranger.access_token })).status).toBe(403);
    const r = await call("POST", `/v1/plays/classes/${c.id}/cards`, { token: t.access_token });
    expect(r.status).toBe(200);
    const out = await r.json();
    expect(out.class).toEqual({ id: c.id, name: "Room 9", code: c.code });
    expect(out.cards.map((x) => x.label)).toEqual(["Lucy", "Ana"]);
    const fresh = Object.fromEntries(out.cards.map((x) => [x.label, x.pin]));
    expect(fresh.Lucy).not.toBe(c.pins.Lucy);
    expect(fresh.Ana).not.toBe(c.pins.Ana);
    expect(new Set([fresh.Lucy, fresh.Ana, c.pins.Tom]).size).toBe(3);
    expect((await join(c.code, c.pins.Lucy)).status).toBe(403);
    expect((await seatHome(tom)).status).toBe(200);
    expect((await join(c.code, fresh.Ana)).status).toBe(201);
  });
});

describe("what a 1.2.x client sees", () => {
  it("a Code and name class answers the old calls as before; a Seat cards class answers them joining_locked, and a held seat goes on", async () => {
    const t = await person("old");
    // The calls 1.2.x makes (js/api.js seatList/seatClaim; ReadClass.swift and ReadClass.kt the same), unchanged.
    const old = await cardClass(t, { access: null });
    const list = await (await call("POST", "/v1/plays/seat/list", { body: { code: old.code } })).json();
    expect(list.seats.map((s) => s.label)).toEqual(LABELS);
    const claimed = await call("POST", "/v1/plays/seat/claim", { body: { code: old.code, seat: old.seats.Lucy } });
    expect(claimed.status).toBe(201);
    const key = (await claimed.json()).seat_key;
    // The teacher switches the class to cards from a 1.3 client: the old door says it is locked; Lucy's device goes on.
    expect((await call("PATCH", `/v1/plays/classes/${old.id}`, { token: t.access_token, body: { access: "card" } })).status).toBe(200);
    const locked = await call("POST", "/v1/plays/seat/list", { body: { code: old.code } });
    expect(locked.status).toBe(403);
    expect((await locked.json()).error).toBe("joining_locked");
    expect((await seatHome(key)).status).toBe(200);
  });
});
