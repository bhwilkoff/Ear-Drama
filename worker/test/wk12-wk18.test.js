// The December 2026 audit's last Worker items (docs/audit/2026-12/gap-worker-catalog.md): WK-12 the guess lockout,
// WK-14 seen_at, WK-16 the leave route, WK-18 the 1.2.9 replay's two watched cases. WK-12, WK-14 and WK-16 are each
// seen to fail on the code before them (the mutations are in test/mutations.mjs); WK-18 changes no source, so its
// cases pin today's answers and the mutations prove they can fail.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { call, env, installProviderKeys, signIn } from "./helpers.js";
import { cast, claim, claimByInvite, createBody, createProduction, firstPart, invite, linesFor, order, partAction, record, relayed, script, secondPart, upload } from "./plays-helpers.js";
import { isSpeaking } from "../src/plays-relay.js";
import { GUESS_MAX, GUESS_WINDOW_MS, sweepGuesses } from "../src/join-guard.js";
import migration from "../migrations/0017_join_guesses_and_seen_at.sql?raw";

beforeEach(async () => {
  installProviderKeys();
  await env.DB.prepare("DELETE FROM join_guesses").run();
});
afterEach(() => vi.restoreAllMocks());

let n = 0;
const person = (label) => signIn(`wk-${label}-${n++}`);
let addr = 1;
const fresh = () => `203.0.113.${addr++}`;
const NO_LIMITS = { ROOM_JOIN_LIMITER: undefined, READ_JOIN_LIMITER: undefined, SEAT_JOIN_LIMITER: undefined, PLAY_JOIN_LIMITER: undefined, USER_LIMITER: undefined, ROOM_LIMITER: undefined, ROOM_CREATE_LIMITER: undefined, READ_CREATE_LIMITER: undefined, PLAY_UPLOAD_LIMITER: undefined };
const STATE = { episode_id: "suspense|1948-03-11", archive_id: "OTRR_Suspense_Singles", file: "Suspense 48-03-11 The Lodger.mp3", position: 1, playing: false, rate: 1 };

/** Codes that name nothing: all of one letter in the alphabet is never issued twice in a row, so these stay misses. */
const miss = (i) => `ZZ${String(i).padStart(4, "0").replace(/[ILOU]/g, "7")}`.slice(0, 6);

async function misses(doJoin, count) {
  for (let i = 0; i < count; i++) {
    const r = await doJoin(miss(i));
    expect([404, 400]).toContain(r.status);
  }
}

describe("WK-12: an address that keeps missing codes is locked out, a hit included", () => {
  const roomJoin = (ip) => (code) => call("POST", `/v1/rooms/${code}/join`, { ip, envOverride: NO_LIMITS });
  const readJoin = (ip, over = {}) => (code) => call("POST", `/v1/read/${code}/join`, { ip, body: {}, envOverride: { ...NO_LIMITS, ...over } });
  const seatList = (ip) => (code) => call("POST", "/v1/plays/seat/list", { ip, body: { code }, envOverride: NO_LIMITS });

  it("Listen Together: thirty misses, then the real code is refused with join_locked, and another address still joins", async () => {
    const host = await call("POST", "/v1/rooms", { body: { state: STATE }, envOverride: NO_LIMITS });
    const { code } = await host.json();
    const ip = fresh();
    await misses(roomJoin(ip), GUESS_MAX - 1);
    expect((await roomJoin(ip)(code)).status).toBe(200); // CONTROL: one under the line still gets in
    await misses(roomJoin(ip), 1);
    const locked = await roomJoin(ip)(code);
    expect(locked.status).toBe(429);
    expect(await locked.json()).toMatchObject({ error: "join_locked" });
    expect((await roomJoin(fresh())(code)).status).toBe(200);
  });

  it("reading rooms: the same, over the Durable Object and over the D1 polling fallback", async () => {
    for (const over of [{}, { READ_ROOMS: undefined }]) {
      const made = await call("POST", "/v1/read", {
        body: { script_id: script.id, script_revision: script.revision, cast: cast.map(([id, part]) => ({ id, part })) },
        envOverride: { ...NO_LIMITS, ...over },
      });
      expect(made.status, await made.clone().text()).toBe(200);
      const { code } = await made.json();
      const ip = fresh();
      await misses(readJoin(ip, over), GUESS_MAX);
      const locked = await readJoin(ip, over)(code);
      expect(locked.status).toBe(429);
      expect(await locked.json()).toMatchObject({ error: "join_locked" });
      expect((await readJoin(fresh(), over)(code)).status).toBe(200);
    }
  });

  it("a class code: misses on the no-account door lock the real code, and the account door counts the same address", async () => {
    const teacher = await person("cls");
    const c = await (await call("POST", "/v1/plays/classes", { token: teacher.access_token, body: { name: "Room 7" } })).json();
    await call("POST", `/v1/plays/classes/${c.id}/seats`, { token: teacher.access_token, body: { labels: ["Ana"] } });
    const ip = fresh();
    await misses(seatList(ip), GUESS_MAX);
    expect((await seatList(ip)(c.code)).status).toBe(429);
    expect((await seatList(fresh())(c.code)).status).toBe(200);
    const student = await person("stu");
    const via = await call("POST", "/v1/plays/classes/join", { token: student.access_token, ip, body: { code: c.code }, envOverride: NO_LIMITS });
    expect(via.status).toBe(429);
    const other = await call("POST", "/v1/plays/classes/join", { token: student.access_token, ip: fresh(), body: { code: c.code }, envOverride: NO_LIMITS });
    expect(other.status).toBe(200);
  });

  it("misses made at the account door count against the no-account door", async () => {
    const teacher = await person("cls2");
    const c = await (await call("POST", "/v1/plays/classes", { token: teacher.access_token, body: { name: "Room 8" } })).json();
    const student = await person("stu2");
    const ip = fresh();
    for (let i = 0; i < GUESS_MAX; i++) {
      const r = await call("POST", "/v1/plays/classes/join", { token: student.access_token, ip, body: { code: miss(i) }, envOverride: NO_LIMITS });
      expect(r.status).toBe(404);
    }
    expect((await seatList(ip)(c.code)).status).toBe(429);
  });

  it("a window that has passed forgives, and a hit never counts as a miss", async () => {
    const host = await call("POST", "/v1/rooms", { body: { state: STATE }, envOverride: NO_LIMITS });
    const { code } = await host.json();
    const ip = fresh();
    for (let i = 0; i < 12; i++) expect((await roomJoin(ip)(code)).status).toBe(200); // hits only; none is a miss
    await misses(roomJoin(ip), GUESS_MAX);
    expect((await roomJoin(ip)(code)).status).toBe(429);
    await env.DB.prepare("UPDATE join_guesses SET window_start = window_start - ?1").bind(GUESS_WINDOW_MS + 1).run();
    expect((await roomJoin(ip)(code)).status).toBe(200);
    await misses(roomJoin(ip), 1);
    expect((await env.DB.prepare("SELECT misses FROM join_guesses").first()).misses).toBe(1);
  });

  it("the sweep forgets a finished window and keeps an open one, and no address is stored", async () => {
    const ip = fresh();
    await misses(roomJoin(ip), 2);
    const row = await env.DB.prepare("SELECT key, window_start FROM join_guesses").first();
    expect(row.key).not.toContain(ip);
    await sweepGuesses(env, row.window_start + 1000);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM join_guesses").first()).n).toBe(1);
    await sweepGuesses(env, row.window_start + GUESS_WINDOW_MS + 1);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM join_guesses").first()).n).toBe(0);
  });
});

describe("WK-14: the migration backfills a NULL seen_at (sign-in already sets it for every account made since 0010)", () => {
  it("the backfill statement in 0017 fills a NULL seen_at from created_at and leaves a set one and the deleted-account row alone", async () => {
    const code = migration.split("\n").filter((l) => !l.startsWith("--")).join("\n");
    const sql = code.split(";").map((x) => x.trim()).find((x) => /^UPDATE users SET seen_at/.test(x));
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, created_at, seen_at) VALUES ('wk14-null', 111, NULL)"),
      env.DB.prepare("INSERT INTO users (id, created_at, seen_at) VALUES ('wk14-set', 222, 999)"),
      env.DB.prepare("INSERT OR REPLACE INTO users (id, created_at, seen_at) VALUES ('deleted-account', 0, NULL)"),
    ]);
    await env.DB.prepare(sql).run();
    const get = (id) => env.DB.prepare("SELECT seen_at FROM users WHERE id = ?1").bind(id).first().then((r) => r.seen_at);
    expect(await get("wk14-null")).toBe(111);
    expect(await get("wk14-set")).toBe(999);
    expect(await get("deleted-account")).toBeNull();
  });
});

describe("WK-16: a member leaves a production and takes only their own work", () => {
  const leave = (s, pid) => call("POST", `/v1/plays/productions/${pid}/leave`, { token: s.access_token });

  async function twoMade(label) {
    const director = await person(`${label}-d`);
    const zoe = await person(`${label}-z`);
    const p = await createProduction(director, { display_name: "Pat" });
    expect((await claim(director, p.id, firstPart)).status).toBe(200);
    const inv = await invite(director, p.id);
    expect((await claimByInvite(zoe, inv.token, secondPart, { display_name: "Zoe" })).status).toBe(200);
    return { director, zoe, p };
  }

  it("a member's takes, part, invites and place go; the director's work and the play stay", async () => {
    const { director, zoe, p } = await twoMade("mem");
    const [own] = await relayed(director, zoe, p.id, linesFor(secondPart)[0]);
    expect(own.status).toBe(201);
    expect((await upload(director, p.id, linesFor(firstPart)[0])).status).toBe(201);
    const zoeInvite = await call("POST", `/v1/plays/productions/${p.id}/invites`, { token: zoe.access_token, body: {} });
    expect([201, 403]).toContain(zoeInvite.status);
    expect((await leave(zoe, p.id)).status).toBe(204);
    const rec = await record(director, p.id);
    expect(rec.takes.map((t) => t.user_id ?? "")).not.toContain(zoe.user_id);
    expect(rec.takes.length).toBe(1);
    expect(rec.parts[secondPart]).toEqual({ status: "open" });
    expect(rec.parts[firstPart].status).toBe("recording");
    expect((await call("GET", `/v1/plays/productions/${p.id}`, { token: zoe.access_token })).status).toBe(404);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM play_members WHERE production_id = ?1").bind(p.id).first()).n).toBe(1);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM play_consents WHERE production_id = ?1 AND user_id = ?2").bind(p.id, zoe.user_id).first()).n).toBe(0);
    expect((await leave(zoe, p.id)).status).toBe(404);
  });

  it("the director leaving hands the play to the member who joined first; alone, they are told to delete", async () => {
    const { director, zoe, p } = await twoMade("dir");
    expect((await leave(director, p.id)).status).toBe(204);
    expect((await env.DB.prepare("SELECT user_id FROM play_productions WHERE id = ?1").bind(p.id).first()).user_id).toBe(zoe.user_id);
    expect((await record(zoe, p.id)).director).toBe(zoe.user_id);
    const solo = await person("solo");
    const q = await createProduction(solo);
    const r = await leave(solo, q.id);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "only_member" });
    expect((await call("GET", `/v1/plays/productions/${q.id}`, { token: solo.access_token })).status).toBe(200);
  });

  it("a submitted production and a class's production are not left", async () => {
    const { director, zoe, p } = await twoMade("sub");
    const now = Date.now();
    await env.DB.prepare("INSERT INTO play_archive_jobs (production_id, user_id, status, take_ids, created_at, updated_at) VALUES (?1, ?2, 'queued', '[]', ?3, ?3)").bind(p.id, director.user_id, now).run();
    const r = await leave(zoe, p.id);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "submitted" });
    const teacher = await person("cl");
    const c = await (await call("POST", "/v1/plays/classes", { token: teacher.access_token, body: { name: "R" } })).json();
    const cp = await call("POST", `/v1/plays/classes/${c.id}/productions`, { token: teacher.access_token, body: createBody({ display_name: "Ms O" }) });
    expect(cp.status).toBe(201);
    const left = await leave(teacher, (await cp.json()).id);
    expect(left.status).toBe(409);
    expect(await left.json()).toEqual({ error: "class_production" });
  });
});

describe("WK-18: the two cases the 1.2.9 replay watches", () => {
  it("a sound part the director left silent can be taken by a newcomer, and the record draws it as held", async () => {
    const quiet = order.find((x) => !isSpeaking(x));
    const director = await person("sil-d");
    const newcomer = await person("sil-n");
    const p = await createProduction(director, { display_name: "Pat" });
    expect((await partAction(director, p.id, quiet, "silent")).status).toBe(200);
    expect((await record(director, p.id)).parts[quiet].status).toBe("silent");
    const inv = await invite(director, p.id);
    const view = await call("POST", "/v1/plays/invites/view", { token: newcomer.access_token, body: { token: inv.token } });
    expect((await view.json()).parts.find((x) => x.id === quiet).status).toBe("silent");
    const taken = await claimByInvite(newcomer, inv.token, quiet, { display_name: "New" });
    expect(taken.status).toBe(200);
    expect((await taken.json()).parts[quiet]).toMatchObject({ status: "recording", performer: "New", user_id: newcomer.user_id });
  });

  it("a part finished by its last take is reopened by its holder or the director, and a stranger's reopen is a 409 not_your_part", async () => {
    const director = await person("re-d");
    const holder = await person("re-h");
    const stranger = await person("re-s");
    const p = await createProduction(director, { display_name: "Pat" });
    const inv = await invite(director, p.id);
    expect((await claimByInvite(holder, inv.token, secondPart, { display_name: "Holder" })).status).toBe(200);
    expect((await claimByInvite(stranger, inv.token, firstPart, { display_name: "Stranger" })).status).toBe(200);
    for (const line of linesFor(secondPart)) expect((await relayed(director, holder, p.id, line, { envOverride: NO_LIMITS }))[0].status).toBe(201);
    expect((await record(director, p.id)).parts[secondPart].status).toBe("done");
    const refused = await partAction(stranger, p.id, secondPart, "reopen");
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "not_your_part" });
    expect((await partAction(holder, p.id, secondPart, "reopen")).status).toBe(200);
    expect((await partAction(holder, p.id, secondPart, "done")).status).toBe(200);
    expect((await partAction(director, p.id, secondPart, "reopen")).status).toBe(200);
  });
});
