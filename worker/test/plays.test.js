import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createExecutionContext, createScheduledController, waitOnExecutionContext } from "cloudflare:test";
import worker from "../src/index.js";
import { call, env, installProviderKeys, signIn } from "./helpers.js";
import relaySource from "../src/plays-relay.js?raw";
import MANIFEST from "../src/castable-manifest.json";
import { CASTABLE_BUCKETS, FORMAT, KEPT_REVISIONS, ROW_FORMAT, manifestFor, validRow } from "../src/plays-manifest.js";
import GOLDEN from "../../catalog/tests/golden/part_states.json";
import * as Relay from "../src/plays-relay.js";
import { CLAIM_TTL_MS, DIRECTIONS, SOUND, isSpeaking } from "../src/plays-relay.js";
import { CONSENT_TEXT, CONSENT_VERSION, MAX_TAKES_PER_LINE, consentApproved, normalizeClassCode } from "../src/plays.js";
import { nameRefusal } from "../src/plays-names.js";
import { MAX_TAKE_BYTES, MAX_TAKE_SECONDS, readTakeAudio } from "../src/plays-audio.js";
import { SEND_WAIT_MS } from "../src/take-relay.js";
import {
  cast,
  catalog,
  claim,
  claimByInvite,
  consent,
  createBody,
  createProduction,
  firstPart,
  flac,
  invite,
  linesFor,
  newTakeId,
  order,
  partAction,
  record,
  script,
  secondPart,
  receive,
  relayed,
  seedChosen,
  upload,
  waitForReceiver,
  wav,
} from "./plays-helpers.js";

const IA_KEYS = { IA_S3_ACCESS_KEY: "test-ia-access", IA_S3_SECRET_KEY: "test-ia-secret" };

let fetchSpy;
beforeEach(() => {
  fetchSpy = installProviderKeys();
});
afterEach(() => vi.restoreAllMocks());

let n = 0;
const person = (label) => signIn(`plays-${label}-${n++}`);

/** A production with its director holding the first part and consented. */
async function recording(label = "dir") {
  const director = await person(label);
  const p = await createProduction(director, { display_name: "Director" });
  expect((await claim(director, p.id, firstPart)).status).toBe(200);
  expect((await consent(director, p.id)).status).toBe(204);
  return { director, p };
}

/** A second person brought in by invite, holding `part`, consented. */
async function castMember(director, pid, part, label = "actor", name = "Actor") {
  const actor = await person(label);
  const inv = await invite(director, pid);
  const r = await claimByInvite(actor, inv.token, part, { display_name: name });
  expect(r.status, await r.clone().text()).toBe(200);
  expect((await consent(actor, pid)).status).toBe(204);
  return actor;
}

async function finishFirstPart(director, pid) {
  await seedChosen(pid, director.user_id, linesFor(firstPart), firstPart);
  expect((await partAction(director, pid, firstPart, "done")).status).toBe(200);
}

const runSweep = async () => {
  const ctx = createExecutionContext();
  await worker.scheduled(createScheduledController(), env, ctx);
  await waitOnExecutionContext(ctx);
};

describe("the castable manifest (PLAYS-DESIGN §8 rule 1)", () => {
  it("matches the catalog's castable file; rebuild it with node tools/castable-manifest.mjs", async () => {
    expect(await manifestFor(catalog, MANIFEST), "the bundle changed: run node worker/tools/castable-manifest.mjs and deploy the Worker").toEqual(MANIFEST);
  });

  it("holds only whole rows, each revision once, and every bundled play may be published", () => {
    for (const [id, rows] of Object.entries(MANIFEST.scripts)) {
      for (const row of rows) expect(validRow({ format: ROW_FORMAT, id, ...row }, id), id).toEqual({ format: ROW_FORMAT, id, ...row });
      expect(new Set(rows.map((r) => r.revision)).size, id).toBe(rows.length);
      expect(rows[0].publishable, id).toBe(true);
    }
  });

  it("a rebuild keeps the revisions it held, newest first and bounded, while the play is in the bundle", async () => {
    const script = (revision, role) => ({
      id: "gut-1",
      revision,
      title: "T",
      source: { url: "https://example.org/1" },
      rights: { bucket: CASTABLE_BUCKETS[0], evidence: [{ claim: "c", src: "s" }] },
      lines: [{ id: "L1", kind: "speech", role }],
    });
    const a = await manifestFor({ format: 1, scripts: [script("a".repeat(12), "ANNA")] });
    expect(a.format).toBe(FORMAT);
    const b = await manifestFor({ format: 1, scripts: [script("b".repeat(12), "BEN")] }, a);
    expect(b.scripts["gut-1"].map((r) => r.revision[0])).toEqual(["b", "a"]);
    expect(b.scripts["gut-1"][1]).toEqual(a.scripts["gut-1"][0]);
    expect(b.scripts["gut-1"][0].cast).not.toBe(b.scripts["gut-1"][1].cast);
    expect(await manifestFor({ format: 1, scripts: [script("b".repeat(12), "BEN")] }, b)).toEqual(b);
    let m = b;
    for (const r of "cdef0123") m = await manifestFor({ format: 1, scripts: [script(r.repeat(12), "C")] }, m);
    expect(m.scripts["gut-1"].length).toBe(KEPT_REVISIONS);
    expect((await manifestFor({ format: 1, scripts: [] }, m)).scripts).toEqual({});
    const own = await manifestFor({ format: 1, scripts: [{ ...script("a".repeat(12), "X"), rights: { bucket: "own", evidence: [] } }] });
    expect(own.scripts["gut-1"][0].publishable).toBe(false);
  });

  it("CONTROL: a production is made from a manifest script, its revision, and its cast sheet", async () => {
    const s = await person("make");
    const r = await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody() });
    expect(r.status).toBe(201);
    const p = await r.json();
    expect(p).toMatchObject({ scriptID: script.id, scriptRevision: script.revision, title: script.title, takes: [], chosen: {}, roomTone: [], listenedThrough: false });
    expect(p.director).toBe(s.user_id);
  });

  it("refuses a script that is not in the manifest", async () => {
    const s = await person("unknown");
    const r = await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody({ script_id: "gut-0-not-castable" }) });
    expect(r.status).toBe(422);
    expect((await r.json()).error).toBe("not_castable");
    const proto = await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody({ script_id: "__proto__" }) });
    expect(proto.status).toBe(422);
  });

  it("refuses another revision, and names the current one", async () => {
    const s = await person("rev");
    vi.restoreAllMocks();
    installProviderKeys({ extra: () => new Response(null, { status: 404 }) }); // the library does not hold it at this revision
    const r = await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody({ script_revision: "000000000000" }) });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "revision_mismatch", detail: script.revision });
  });

  it("refuses a cast sheet that is not the script's: a line moved to another part, or lines reordered", async () => {
    const s = await person("cast");
    const moved = cast.map(([id, part], i) => ({ id, part: i === 0 ? (part === DIRECTIONS ? SOUND : DIRECTIONS) : part }));
    const r = await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody({ cast: moved }) });
    expect(r.status).toBe(422);
    expect((await r.json()).error).toBe("cast_mismatch");
    const swapped = cast.map(([id, part]) => ({ id, part }));
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    expect((await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody({ cast: swapped }) })).status).toBe(422);
  });
});

describe("the production record (production.json field names)", () => {
  it("has every production.json field, parts in the cast, and Foundation dates", async () => {
    const s = await person("rec");
    const p = await createProduction(s);
    for (const k of ["id", "scriptID", "scriptRevision", "title", "created", "parts", "takes", "chosen", "roomTone", "listenedThrough"]) {
      expect(p, k).toHaveProperty(k);
    }
    expect(Object.keys(p.parts).sort()).toEqual([...order].sort());
    for (const st of Object.values(p.parts)) expect(st).toEqual({ status: "open" });
    expect(Math.abs(p.created - (Date.now() / 1000 - 978307200))).toBeLessThan(60);
    expect(p.next).toBe(firstPart);
  });

  it("merges every member's takes, line by line, with the take's fields", async () => {
    const { director, p } = await recording("merge");
    const line = linesFor(firstPart)[0];
    const a = await upload(director, p.id, line, { meta: { heard: { L0: "standin" }, capture: "aec" } });
    expect(a.status).toBe(201);
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const [b] = await relayed(director, actor, p.id, linesFor(secondPart)[0]);
    expect(b.status).toBe(201);
    for (const viewer of [director, actor]) {
      const rec = await record(viewer, p.id);
      const ids = rec.takes.map((t) => t.id);
      expect(ids).toContain(a.takeId);
      expect(ids).toContain(b.takeId);
      expect(rec.chosen[linesFor(secondPart)[0]]).toBe(b.takeId);
      const t = rec.takes.find((x) => x.id === a.takeId);
      expect(t).toMatchObject({ lineID: line, part: firstPart, frames: 48000, sampleRate: 48000, capture: "aec", heard: { L0: "standin" }, bleed: false });
      expect(rec.parts[secondPart]).toMatchObject({ status: "recording", performer: "Actor", user_id: actor.user_id });
    }
  });

  it("is seen only by members: anyone else gets not found", async () => {
    const s = await person("own");
    const stranger = await person("stranger");
    const p = await createProduction(s);
    expect((await call("GET", `/v1/plays/productions/${p.id}`, { token: stranger.access_token })).status).toBe(404);
    expect((await call("GET", `/v1/plays/productions/${p.id}`, { token: s.access_token })).status).toBe(200);
    const list = await (await call("GET", "/v1/plays/productions", { token: stranger.access_token })).json();
    expect(list.productions).toEqual([]);
  });
});

describe("invite links", () => {
  it("are 256 random bits, returned once and stored only as a hash", async () => {
    const s = await person("inv");
    const p = await createProduction(s);
    const a = await invite(s, p.id);
    const b = await invite(s, p.id);
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.token).not.toBe(b.token);
    const rows = (await env.DB.prepare("SELECT * FROM play_invites WHERE production_id = ?1").bind(p.id).all()).results;
    expect(JSON.stringify(rows)).not.toContain(a.token);
    const rec = await record(s, p.id);
    expect(rec.invites.map((i) => i.id).sort()).toEqual([a.id, b.id].sort());
    expect(JSON.stringify(rec)).not.toContain(a.token);
  });

  it("show the cast sheet and let a signed-in person claim the next part", async () => {
    const s = await person("inv-view");
    const p = await createProduction(s);
    const inv = await invite(s, p.id);
    const actor = await person("inv-actor");
    const view = await (await call("POST", "/v1/plays/invites/view", { token: actor.access_token, body: { token: inv.token } })).json();
    expect(view.parts.map((x) => x.id)).toEqual(order);
    expect(view).toMatchObject({ next: firstPart, member: false, title: script.title });
    const r = await claimByInvite(actor, inv.token, firstPart);
    expect(r.status).toBe(200);
    expect((await r.json()).parts[firstPart]).toMatchObject({ status: "recording", user_id: actor.user_id });
  });

  it("only the director makes or revokes them", async () => {
    const { director, p } = await recording("inv-dir");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    expect((await call("POST", `/v1/plays/productions/${p.id}/invites`, { token: actor.access_token, body: {} })).status).toBe(403);
    const inv = await invite(director, p.id);
    expect((await call("DELETE", `/v1/plays/productions/${p.id}/invites/${inv.id}`, { token: actor.access_token })).status).toBe(403);
  });

  it("stop working when revoked", async () => {
    const s = await person("inv-rev");
    const p = await createProduction(s);
    const inv = await invite(s, p.id);
    const actor = await person("inv-rev-actor");
    const view = () => call("POST", "/v1/plays/invites/view", { token: actor.access_token, body: { token: inv.token } });
    expect((await view()).status).toBe(200);
    expect((await call("DELETE", `/v1/plays/productions/${p.id}/invites/${inv.id}`, { token: s.access_token })).status).toBe(204);
    expect((await view()).status).toBe(404);
    expect((await claimByInvite(actor, inv.token, firstPart)).status).toBe(404);
  });

  it("stop working when they expire, and last 1 to 30 days", async () => {
    const s = await person("inv-exp");
    const p = await createProduction(s);
    expect((await call("POST", `/v1/plays/productions/${p.id}/invites`, { token: s.access_token, body: { expires_in_days: 31 } })).status).toBe(400);
    const inv = await invite(s, p.id, { expires_in_days: 1 });
    expect(inv.expires_at - Date.now()).toBeGreaterThan(23 * 3600_000);
    expect(inv.expires_at - Date.now()).toBeLessThanOrEqual(24 * 3600_000);
    const actor = await person("inv-exp-actor");
    await env.DB.prepare("UPDATE play_invites SET expires_at = ?2 WHERE id = ?1").bind(inv.id, Date.now() - 1).run();
    expect((await claimByInvite(actor, inv.token, firstPart)).status).toBe(404);
    await runSweep();
    expect(await env.DB.prepare("SELECT id FROM play_invites WHERE id = ?1").bind(inv.id).first()).not.toBeNull();
    await env.DB.prepare("UPDATE play_invites SET expires_at = ?2 WHERE id = ?1").bind(inv.id, Date.now() - 31 * 24 * 3600_000).run();
    await runSweep();
    expect(await env.DB.prepare("SELECT id FROM play_invites WHERE id = ?1").bind(inv.id).first()).toBeNull();
  });

  it("a made-up token opens nothing", async () => {
    const actor = await person("inv-guess");
    const r = await call("POST", "/v1/plays/invites/view", { token: actor.access_token, body: { token: "A".repeat(43) } });
    expect(r.status).toBe(404);
  });
});

describe("the relay order (C7 as amended by Decision 098: any order, largest suggested, parts held and never locked)", () => {
  it("any open part may be claimed, and the largest stays the suggestion", async () => {
    const s = await person("order");
    const p = await createProduction(s);
    expect(p.next).toBe(firstPart);
    const r = await claim(s, p.id, secondPart);
    expect(r.status).toBe(200);
    expect((await r.json()).parts[secondPart]).toMatchObject({ status: "recording", user_id: s.user_id });
  });

  it("a part that is not open cannot be claimed", async () => {
    const { director, p } = await recording("not-open");
    await seedChosen(p.id, director.user_id, linesFor(firstPart), firstPart);
    expect((await partAction(director, p.id, firstPart, "done")).status).toBe(200);
    const r = await claim(director, p.id, firstPart);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "not_open" });
  });

  it("two members claiming the same open part at once: one wins, the loser is told not_open (WK-02)", async () => {
    const { director, p } = await recording("race");
    const [a, b] = [await signIn("race-a"), await signIn("race-b")];
    for (const s of [a, b]) await env.DB.prepare("INSERT INTO play_members (production_id, user_id, display_name, joined_at) VALUES (?1, ?2, 'R', 1)").bind(p.id, s.user_id).run();
    const both = await Promise.all([claim(a, p.id, secondPart), claim(b, p.id, secondPart)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const loser = both.find((r) => r.status === 409);
    expect(await loser.json()).toEqual({ error: "not_open" });
    const holder = (await env.DB.prepare("SELECT user_id FROM play_parts WHERE production_id = ?1 AND part = ?2").bind(p.id, secondPart).first()).user_id;
    const winner = [a, b][both.findIndex((r) => r.status === 200)];
    expect(holder).toBe(winner.user_id);
  });

  it("a second member claims while the first holds a part, by invite and as a member, and the suggestion never goes quiet", async () => {
    const { director, p } = await recording("busy");
    const third = order[2];
    expect((await record(director, p.id)).next).toBe(secondPart);
    const inv = await invite(director, p.id);
    const open = await call("GET", "/v1/plays/open/invite", { headers: { "x-invite": inv.token } });
    expect((await open.json()).next).toBe(secondPart);
    const actor = await person("busy-actor");
    const view = await call("POST", "/v1/plays/invites/view", { token: actor.access_token, body: { token: inv.token } });
    expect((await view.json()).next).toBe(secondPart);
    const r = await claimByInvite(actor, inv.token, secondPart, { display_name: "Actor" });
    expect(r.status, await r.clone().text()).toBe(200);
    const rec = await r.json();
    expect(rec.parts[firstPart]).toMatchObject({ status: "recording", user_id: director.user_id });
    expect(rec.parts[secondPart]).toMatchObject({ status: "recording", user_id: actor.user_id });
    expect(rec.next).toBe(third);
    // A member may hold several, and a held part is refused to everyone, its holder included.
    expect((await claim(actor, p.id, third)).status).toBe(200);
    for (const who of [director, actor]) {
      const taken = await claim(who, p.id, secondPart);
      expect(taken.status).toBe(409);
      expect(await taken.json()).toEqual({ error: "not_open" });
    }
  });

  it("a part taken with every line already in is done at once; a silent part is taken", async () => {
    const { director, p } = await recording("all-in");
    await seedChosen(p.id, director.user_id, linesFor(secondPart), secondPart);
    const r = await claim(director, p.id, secondPart);
    expect(r.status).toBe(200);
    expect((await r.json()).parts[secondPart]).toEqual({ status: "done", performer: "Director", user_id: director.user_id });
    const quiet = order.find((x) => !isSpeaking(x));
    expect((await partAction(director, p.id, quiet, "silent")).status).toBe(200);
    const taken = await claim(director, p.id, quiet);
    expect(taken.status).toBe(200);
    expect((await taken.json()).parts[quiet]).toMatchObject({ status: "recording", user_id: director.user_id });
  });

  it("a speaking part is done only when every one of its lines has a take", async () => {
    const { director, p } = await recording("done");
    const lines = linesFor(firstPart);
    await seedChosen(p.id, director.user_id, lines.slice(1), firstPart);
    const r = await partAction(director, p.id, firstPart, "done");
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ error: "lines_missing", detail: [lines[0]] });
    expect((await upload(director, p.id, lines[0])).status).toBe(201);
    const ok = await partAction(director, p.id, firstPart, "done");
    expect(ok.status).toBe(200);
    expect((await ok.json()).next).toBe(secondPart);
  });

  it("a speaking part cannot be left silent; sound and directions can (C6)", async () => {
    const s = await person("silent");
    const p = await createProduction(s);
    expect((await partAction(s, p.id, firstPart, "silent")).status).toBe(409);
    const quiet = order.filter((x) => !isSpeaking(x));
    expect(quiet.length).toBeGreaterThan(0);
    for (const part of order.filter(isSpeaking)) {
      await env.DB.prepare("INSERT INTO play_parts (production_id, part, status, user_id, claimed_at) VALUES (?1, ?2, 'done', ?3, ?4)")
        .bind(p.id, part, s.user_id, Date.now())
        .run();
    }
    expect((await partAction(s, p.id, quiet[0], "silent")).status).toBe(200);
  });

  it("a finished part reopens whatever else is held, and only for its performer or the director", async () => {
    const { director, p } = await recording("reopen");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const r = await partAction(actor, p.id, firstPart, "reopen");
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe("not_your_part");
    const own = await partAction(director, p.id, firstPart, "reopen");
    expect(own.status).toBe(200);
    const rec = await own.json();
    expect(rec.parts[firstPart].status).toBe("recording");
    expect(rec.parts[secondPart].status).toBe("recording");
    const open = await partAction(director, p.id, order[2], "reopen");
    expect(open.status).toBe(409);
    expect((await open.json()).error).toBe("not_finished");
  });

  it("sound is left silent while a part is held", async () => {
    const { director, p } = await recording("silent-held");
    const quiet = order.find((x) => !isSpeaking(x));
    const r = await partAction(director, p.id, quiet, "silent");
    expect(r.status, await r.clone().text()).toBe(200);
    expect((await r.json()).parts[quiet].status).toBe("silent");
  });

  it("done twice is 200 both times, and the second changes nothing", async () => {
    const { director, p } = await recording("done-twice");
    await seedChosen(p.id, director.user_id, linesFor(firstPart), firstPart);
    const row = () => env.DB.prepare("SELECT status, user_id, claimed_at FROM play_parts WHERE production_id = ?1 AND part = ?2").bind(p.id, firstPart).first();
    expect((await partAction(director, p.id, firstPart, "done")).status).toBe(200);
    await env.DB.prepare("UPDATE play_parts SET claimed_at = 5 WHERE production_id = ?1 AND part = ?2").bind(p.id, firstPart).run();
    const again = await partAction(director, p.id, firstPart, "done");
    expect(again.status, await again.clone().text()).toBe(200);
    expect((await again.json()).parts[firstPart]).toEqual({ status: "done", performer: "Director", user_id: director.user_id });
    expect(await row()).toEqual({ status: "done", user_id: director.user_id, claimed_at: 5 });
    // Not for someone else's done part.
    const actor = await castMember(director, p.id, secondPart);
    const other = await partAction(actor, p.id, firstPart, "done");
    expect(other.status).toBe(409);
    expect((await other.json()).error).toBe("not_your_claim");
  });

  it("a claim lapses after seven days, and the sweep reopens the part", async () => {
    const { director, p } = await recording("lapse");
    const other = await person("lapse-other");
    const inv = await invite(director, p.id);
    await env.DB.prepare("UPDATE play_parts SET claimed_at = ?2 WHERE production_id = ?1")
      .bind(p.id, Date.now() - CLAIM_TTL_MS + 60_000)
      .run();
    expect((await claimByInvite(other, inv.token, firstPart)).status).toBe(409);
    await env.DB.prepare("UPDATE play_parts SET claimed_at = ?2 WHERE production_id = ?1").bind(p.id, Date.now() - CLAIM_TTL_MS - 1).run();
    expect((await record(director, p.id)).parts[firstPart]).toEqual({ status: "open" });
    expect((await upload(director, p.id, linesFor(firstPart)[0])).status).toBe(403);
    await runSweep();
    expect(await env.DB.prepare("SELECT 1 FROM play_parts WHERE production_id = ?1").bind(p.id).first()).toBeNull();
    expect((await claimByInvite(other, inv.token, firstPart)).status).toBe(200);
  });

  it("a held part is put down by its holder or the director, by nobody else, and its takes stay", async () => {
    const { director, p } = await recording("release");
    const actor = await castMember(director, p.id, secondPart);
    const third = await person("release-third");
    await env.DB.prepare("INSERT INTO play_members (production_id, user_id, joined_at) VALUES (?1, ?2, ?3)").bind(p.id, third.user_id, Date.now()).run();
    expect((await upload(director, p.id, linesFor(firstPart)[0])).status).toBe(201);
    for (const [who, part] of [[third, firstPart], [third, secondPart], [actor, firstPart]]) {
      const r = await partAction(who, p.id, part, "release");
      expect(r.status).toBe(409);
      expect((await r.json()).error).toBe("not_your_claim");
    }
    // The director, on a member's part.
    const put = await partAction(director, p.id, secondPart, "release");
    expect(put.status, await put.clone().text()).toBe(200);
    expect((await put.json()).parts[secondPart]).toEqual({ status: "open" });
    // The holder, on their own; the take stays and is still the line's chosen one.
    const own = await partAction(director, p.id, firstPart, "release");
    expect(own.status).toBe(200);
    const rec = await own.json();
    expect(rec.parts[firstPart]).toEqual({ status: "open" });
    expect(rec.takes.length).toBe(1);
    expect(rec.chosen[linesFor(firstPart)[0]]).toBe(rec.takes[0].id);
    expect(rec.next).toBe(firstPart);
    // Neither an open part nor a done one is put down.
    expect((await partAction(director, p.id, firstPart, "release")).status).toBe(409);
    await seedChosen(p.id, director.user_id, linesFor(firstPart), firstPart);
    expect((await (await claim(director, p.id, firstPart)).json()).parts[firstPart].status).toBe("done");
    const done = await partAction(director, p.id, firstPart, "release");
    expect(done.status).toBe(409);
    expect((await done.json()).error).toBe("not_your_claim");
  });
});

/* ---- Decision 098: catalog/tests/golden/part_states.json, shared with the web, Swift and Kotlin ---- */

/** One golden case through plays-relay.js, composed as plays.js composes it: `{ refused }` or `{ parts, next }`. */
function runGolden(c) {
  const now = 1_000_000;
  const cast = GOLDEN.script.lines.map((l) => [l.id, Relay.partOfLine(l)]);
  const rows = {};
  for (const [part, s] of Object.entries(c.production.parts)) {
    if (s.status !== "open") rows[part] = { status: s.status, user_id: s.by || GOLDEN.director, claimed_at: now };
  }
  const takes = Object.fromEntries(c.production.takes.map((t) => [t.id, t]));
  const chosen = new Set(Object.entries(c.production.chosen).filter(([, id]) => !takes[id].bleed).map(([line]) => line));
  const settle = (part) => {
    if (Relay.settled(cast, rows, part, chosen, now)) rows[part].status = "done";
  };
  let refusal = null;
  if (c.op === "take") {
    refusal = Relay.claimRefusal(cast, rows, c.part, now);
    if (!refusal) {
      rows[c.part] = { status: "recording", user_id: c.by, claimed_at: now };
      settle(c.part);
    }
  } else if (c.op === "putDown") {
    refusal = Relay.releaseRefusal(rows, c.part, c.by, GOLDEN.director, now);
    if (!refusal) delete rows[c.part];
  } else if (c.op === "leaveSilent") {
    refusal = Relay.silentRefusal(cast, rows, c.part, c.by, now);
    if (!refusal) rows[c.part] = { status: "silent", user_id: c.by, claimed_at: now };
  } else if (c.op === "addTake" || c.op === "choose") {
    const line = c.op === "addTake" ? c.take.lineID : takes[c.takeID].lineID;
    if (!Relay.isHolder(rows, Relay.partOf(cast, line), c.by, now)) refusal = { error: "not_your_claim" };
    else {
      chosen.add(line);
      settle(Relay.partOf(cast, line));
    }
  } else if (c.op !== "next") throw new Error(`the Worker has no ${c.op}`);
  if (refusal) return { refused: refusal.error };
  const parts = {};
  for (const { id } of Relay.castParts(cast)) {
    const status = Relay.statusOf(rows, id, now);
    parts[id] = ["recording", "done"].includes(status) ? { status, by: rows[id].user_id } : { status };
  }
  return { parts, next: Relay.next(cast, rows, now) };
}

describe("parts held, put down and done: the golden every platform runs (part_states.json)", () => {
  const cases = GOLDEN.cases.filter((c) => c.only !== "device");

  it("has the script's cast, and cases for the Worker", () => {
    const cast = GOLDEN.script.lines.map((l) => [l.id, Relay.partOfLine(l)]);
    expect(Relay.castParts(cast).map((p) => [p.id, p.lineCount])).toEqual(GOLDEN.cast);
    expect(cases.length).toBeGreaterThan(25);
    expect(cases.filter((c) => c.mutant).length).toBeGreaterThan(2);
  });

  for (const c of cases) {
    it(c.name, () => {
      const got = runGolden(c);
      if (c.want.refused || c.want.workerRefused) {
        expect(got).toEqual({ refused: c.want.workerRefused || GOLDEN.refusals.worker[c.want.refused] });
      } else if (c.op === "next") expect(got.next).toBe(c.want.next);
      else expect(got.parts).toEqual(c.want.parts);
    });
  }

  it("the Worker's states and refusals are the file's, and nothing here locks a part", () => {
    const codes = new Set([...relaySource.matchAll(/error: "(\w+)"/g)].map((m) => m[1]));
    const want = [...Object.values(GOLDEN.refusals.worker), ...GOLDEN.refusals.workerOnly];
    expect([...codes].sort()).toEqual(want.sort());
    for (const gone of GOLDEN.refusals.retired.worker) expect(relaySource).not.toContain(gone);
    for (const move of GOLDEN.retiredMoves) expect(Relay[move]).toBeUndefined();
    expect(relaySource).not.toContain(GOLDEN.retiredPhrase);
  });
});

describe("takes", () => {
  it("are uploaded only by the part's claimant", async () => {
    const { director, p } = await recording("t-claim");
    const inv = await invite(director, p.id);
    const other = await person("t-other");
    await call("POST", "/v1/plays/invites/view", { token: other.access_token, body: { token: inv.token } });
    expect((await claimByInvite(other, inv.token, firstPart)).status).toBe(409);
    expect((await upload(director, p.id, linesFor(firstPart)[0])).status).toBe(201);
  });

  it("a member who is not the claimant cannot upload", async () => {
    const { director, p } = await recording("t-member");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const r = await upload(director, p.id, linesFor(secondPart)[0]);
    expect(r.status).toBe(403);
    expect((await relayed(director, actor, p.id, linesFor(secondPart)[0]))[0].status).toBe(201);
  });

  it("go only on a line of the claimed part", async () => {
    const { director, p } = await recording("t-line");
    const r = await upload(director, p.id, linesFor(secondPart)[0]);
    expect(r.status).toBe(403);
    const named = await upload(director, p.id, linesFor(secondPart)[0], { meta: { part: firstPart } });
    expect(named.status).toBe(422);
    expect((await upload(director, p.id, "no-such-line")).status).toBe(422);
  });

  it("need no CC0 consent, since only the members hear them (Decision 072)", async () => {
    const s = await person("t-consent");
    const p = await createProduction(s);
    await claim(s, p.id, firstPart);
    expect(await env.DB.prepare("SELECT 1 FROM play_consents WHERE user_id = ?1").bind(s.user_id).first()).toBeNull();
    const r = await upload(s, p.id, linesFor(firstPart)[0]);
    expect(r.status, await r.clone().text()).toBe(201);
    expect((await consent(s, p.id, "cc0-old")).status).toBe(409);
  });

  it("are refused when the bleed check found the device voice in them", async () => {
    const { director, p } = await recording("t-bleed");
    const r = await upload(director, p.id, linesFor(firstPart)[0], { meta: { bleed: true } });
    expect(r.status).toBe(422);
    expect((await r.json()).error).toBe("bleed_flagged");
  });

  it("are measured from their own header: too long is refused, whatever the client says", async () => {
    const { director, p } = await recording("t-long");
    const rate = 8000;
    const over = (MAX_TAKE_SECONDS + 1) * rate;
    const r = await upload(director, p.id, linesFor(firstPart)[0], { bytes: wav(over, { rate, bits: 16 }), meta: { sampleRate: rate, frames: undefined } });
    expect(r.status).toBe(413);
    expect((await r.json()).error).toBe("take_too_long");
    const under = (MAX_TAKE_SECONDS - 1) * rate;
    expect((await upload(director, p.id, linesFor(firstPart)[0], { bytes: wav(under, { rate, bits: 16 }), meta: { sampleRate: rate, frames: under } })).status).toBe(201);
  });

  it("whose declared length disagrees with the audio are refused", async () => {
    const { director, p } = await recording("t-mismatch");
    const r = await upload(director, p.id, linesFor(firstPart)[0], { bytes: wav(48000), meta: { frames: 96000 } });
    expect(r.status).toBe(422);
    expect((await r.json()).detail).toBe("frames");
    const lying = wav(4800, { claim: 48000 * 3 * 200 });
    expect((await upload(director, p.id, linesFor(firstPart)[0], { bytes: lying, meta: { frames: undefined } })).status).toBe(415);
  });

  it("over the size limit are refused", async () => {
    const { director, p } = await recording("t-big");
    const r = await upload(director, p.id, linesFor(firstPart)[0], { bytes: new Uint8Array(MAX_TAKE_BYTES + 1) });
    expect(r.status).toBe(413);
    expect((await r.json()).error).toBe("too_large");
  });

  it("are mono WAV or FLAC only", async () => {
    const { director, p } = await recording("t-format");
    const line = linesFor(firstPart)[0];
    expect((await upload(director, p.id, line, { bytes: new TextEncoder().encode("not audio at all, really not") })).status).toBe(415);
    expect((await upload(director, p.id, line, { bytes: wav(48000, { channels: 2 }) })).status).toBe(415);
    const f = await upload(director, p.id, line, { bytes: flac(96000), meta: { frames: 96000 } });
    expect(f.status).toBe(201);
    expect(await f.json()).toMatchObject({ frames: 96000, sampleRate: 48000 });
    expect(readTakeAudio(flac(123456, { rate: 44100 }))).toMatchObject({ frames: 123456, sampleRate: 44100, type: "audio/flac" });
  });

  it("are immutable: a second upload with the same id is refused and the first take's fields stay", async () => {
    const { director, p } = await recording("t-immutable");
    const line = linesFor(firstPart)[0];
    const id = newTakeId();
    const first = wav(4800);
    expect((await upload(director, p.id, line, { id, bytes: first, meta: { frames: 4800 } })).status).toBe(201);
    const again = await upload(director, p.id, line, { id, bytes: wav(9600), meta: { frames: 9600 } });
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe("take_exists");
    const row = await env.DB.prepare("SELECT bytes, frames FROM play_takes WHERE production_id = ?1 AND id = ?2").bind(p.id, id).first();
    expect(row).toEqual({ bytes: first.length, frames: 4800 });
  });

  it("the newest becomes the line's chosen take, the older stays, and the claimant can choose it back", async () => {
    const { director, p } = await recording("t-choose");
    const line = linesFor(firstPart)[0];
    const a = await upload(director, p.id, line);
    const b = await upload(director, p.id, line);
    let rec = await record(director, p.id);
    expect(rec.chosen[line]).toBe(b.takeId);
    expect(rec.takes.map((t) => t.id)).toEqual([a.takeId, b.takeId]);
    const r = await call("POST", `/v1/plays/productions/${p.id}/chosen`, { token: director.access_token, body: { take_id: a.takeId } });
    expect(r.status).toBe(200);
    rec = await r.json();
    expect(rec.chosen[line]).toBe(a.takeId);
  });

  it("the take that fills a part's last line makes the part done in the same write, its holder and claim time kept", async () => {
    const { director, p } = await recording("t-fills");
    const lines = linesFor(firstPart);
    await seedChosen(p.id, director.user_id, lines.slice(1), firstPart);
    await env.DB.prepare("UPDATE play_parts SET claimed_at = ?3 WHERE production_id = ?1 AND part = ?2").bind(p.id, firstPart, Date.now() - 5000).run();
    const row = () => env.DB.prepare("SELECT status, user_id, claimed_at FROM play_parts WHERE production_id = ?1 AND part = ?2").bind(p.id, firstPart).first();
    const before = await row();
    expect(before.status).toBe("recording");
    expect((await upload(director, p.id, lines[0])).status).toBe(201);
    expect(await row()).toEqual({ ...before, status: "done" });
    const rec = await record(director, p.id);
    expect(rec.parts[firstPart]).toEqual({ status: "done", performer: "Director", user_id: director.user_id });
    expect(rec.next).toBe(secondPart);
    // A member's, through the relay; a take that does not fill the part leaves it held.
    const actor = await castMember(director, p.id, secondPart);
    const theirs = linesFor(secondPart);
    await seedChosen(p.id, actor.user_id, theirs.slice(2), secondPart);
    expect((await relayed(director, actor, p.id, theirs[0]))[0].status).toBe(201);
    expect((await record(actor, p.id)).parts[secondPart].status).toBe("recording");
    expect((await relayed(director, actor, p.id, theirs[1]))[0].status).toBe(201);
    expect((await record(actor, p.id)).parts[secondPart]).toEqual({ status: "done", performer: "Actor", user_id: actor.user_id });
  });

  it("the holder of a done part sends another take and chooses an older one; nobody else does", async () => {
    const { director, p } = await recording("t-done-holder");
    const lines = linesFor(firstPart);
    await seedChosen(p.id, director.user_id, lines.slice(1), firstPart);
    const a = await upload(director, p.id, lines[0]);
    expect((await record(director, p.id)).parts[firstPart].status).toBe("done");
    const b = await upload(director, p.id, lines[0]);
    expect(b.status, await b.clone().text()).toBe(201);
    let rec = await record(director, p.id);
    expect(rec.parts[firstPart].status).toBe("done");
    expect(rec.chosen[lines[0]]).toBe(b.takeId);
    const r = await call("POST", `/v1/plays/productions/${p.id}/chosen`, { token: director.access_token, body: { take_id: a.takeId } });
    expect(r.status, await r.clone().text()).toBe(200);
    rec = await r.json();
    expect(rec.chosen[lines[0]]).toBe(a.takeId);
    expect(rec.parts[firstPart].status).toBe("done");
    const actor = await castMember(director, p.id, secondPart);
    expect((await upload(actor, p.id, lines[0])).status).toBe(403);
    const other = await call("POST", `/v1/plays/productions/${p.id}/chosen`, { token: actor.access_token, body: { take_id: b.takeId } });
    expect(other.status).toBe(403);
    expect((await other.json()).error).toBe("not_your_claim");
  });

  it(`stop at ${MAX_TAKES_PER_LINE} a line`, async () => {
    const { director, p } = await recording("t-many");
    const line = linesFor(firstPart)[0];
    for (let i = 0; i < MAX_TAKES_PER_LINE; i++) expect((await upload(director, p.id, line, { bytes: wav(480), meta: { frames: 480 } })).status).toBe(201);
    const r = await upload(director, p.id, line, { bytes: wav(480), meta: { frames: 480 } });
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe("too_many_takes");
  });

  it("say whether takes can pass through, in the record and the consent, so a client can say so before recording", async () => {
    const { director, p } = await recording("t-switch");
    const off = { token: director.access_token, envOverride: { TAKE_RELAY: undefined } };
    expect((await record(director, p.id)).uploads).toBe(true);
    expect((await (await call("GET", `/v1/plays/productions/${p.id}`, off)).json()).uploads).toBe(false);
    expect((await (await call("GET", "/v1/plays/consent", off)).json()).uploads).toBe(false);
  });

  it("have no audio route: the Worker keeps no take audio to serve (Decision 082)", async () => {
    const { director, p } = await recording("t-audio");
    const up = await upload(director, p.id, linesFor(firstPart)[0]);
    expect(up.status).toBe(201);
    expect((await call("GET", `/v1/plays/productions/${p.id}/takes/${up.takeId}/audio`, { token: director.access_token })).status).toBe(404);
    expect((await record(director, p.id)).takes[0].audio).toBeUndefined();
  });
});

describe("takes pass through to the director's device (Decision 082)", () => {
  it("a member's take reaches the waiting director byte for byte, with its fields, and only its fields are written", async () => {
    const { director, p } = await recording("pt-ok");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const line = linesFor(secondPart)[0];
    const bytes = wav(9600);
    const [sent, got] = await relayed(director, actor, p.id, line, { bytes, meta: { frames: 9600 } });
    expect(sent.status, await sent.clone().text()).toBe(201);
    expect((await sent.json()).delivered).toBe(true);
    expect(got.status).toBe(200);
    expect(got.bytes).toEqual(bytes);
    expect(got.take).toMatchObject({ id: sent.takeId, lineID: line, part: secondPart, frames: 9600, sampleRate: 48000 });
    const cols = (await env.DB.prepare("PRAGMA table_info(play_takes)").all()).results.map((c) => c.name);
    expect(cols).not.toContain("object_key");
    expect((await env.DB.prepare("SELECT bytes FROM play_takes WHERE id = ?1").bind(sent.takeId).first()).bytes).toBe(bytes.length);
  });

  it("two members sending takes at once both arrive (Decision 098: parts are recorded in parallel)", async () => {
    const { director, p } = await recording("pt-two");
    const one = await castMember(director, p.id, secondPart, "pt-two-a", "One");
    const two = await castMember(director, p.id, order[2], "pt-two-b", "Two");
    const pickups = [receive(director, p.id), receive(director, p.id)];
    await waitForReceiver(p.id, 2);
    const [a, b] = await Promise.all([
      upload(one, p.id, linesFor(secondPart)[0], { bytes: wav(9600), meta: { frames: 9600 } }),
      upload(two, p.id, linesFor(order[2])[0], { bytes: wav(4800), meta: { frames: 4800 } }),
    ]);
    expect(a.status, await a.clone().text()).toBe(201);
    expect(b.status, await b.clone().text()).toBe(201);
    const got = await Promise.all(pickups);
    expect(got.map((g) => g.status)).toEqual([200, 200]);
    expect(got.map((g) => g.take.id).sort()).toEqual([a.takeId, b.takeId].sort());
    expect(got.find((g) => g.take.id === a.takeId).bytes).toEqual(wav(9600));
    expect(got.find((g) => g.take.id === b.takeId).bytes).toEqual(wav(4800));
    expect((await record(director, p.id)).takes.map((t) => t.id).sort()).toEqual([a.takeId, b.takeId].sort());
  });

  it("a reused take id is refused before any audio is read, receiver or not", async () => {
    const { director, p } = await recording("pt-reuse");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const [first] = await relayed(director, actor, p.id, linesFor(secondPart)[0]);
    expect(first.status).toBe(201);
    const again = await upload(actor, p.id, linesFor(secondPart)[0], { id: first.takeId });
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe("take_exists");
  });

  it("is refused with 409 when nobody is receiving, and nothing is written", async () => {
    const { director, p } = await recording("pt-none");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const t0 = Date.now();
    const r = await upload(actor, p.id, linesFor(secondPart)[0]);
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe("nobody_receiving");
    // At once: a sender waits for the director only while the director's device was just there.
    expect(Date.now() - t0).toBeLessThan(SEND_WAIT_MS / 2);
    expect((await record(director, p.id)).takes.filter((t) => t.part === secondPart)).toEqual([]);
  });

  it("only the director's device receives", async () => {
    const { director, p } = await recording("pt-dir");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    expect((await call("GET", `/v1/plays/productions/${p.id}/takes/inbox`, { token: actor.access_token })).status).toBe(403);
  });

  it("the director's own take is checked and recorded, never relayed", async () => {
    const { director, p } = await recording("pt-own");
    const r = await upload(director, p.id, linesFor(firstPart)[0]);
    expect(r.status).toBe(201);
    expect((await r.json()).delivered).toBe(false);
  });

  it("a body that runs short of its Content-Length is not delivered and not written", async () => {
    const { director, p } = await recording("pt-short");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const bytes = wav(9600);
    const short = bytes.slice(0, bytes.length - 100);
    const [sent, got] = await relayed(director, actor, p.id, linesFor(secondPart)[0], {
      bytes: short,
      meta: { frames: undefined },
      headers: { "content-length": String(bytes.length) },
    });
    expect(sent.status).toBe(502);
    expect((await sent.json()).error).toBe("not_delivered");
    expect(got.bytes).toBeNull();
    expect((await record(director, p.id)).takes.filter((t) => t.part === secondPart)).toEqual([]);
  });

  it("are refused without a Content-Length, which a take must declare to be checked from its head", async () => {
    const { director, p } = await recording("pt-length");
    const r = await upload(director, p.id, linesFor(firstPart)[0], { headers: { "content-length": "" } });
    expect([400, 411]).toContain(r.status);
  });
});

/*
 * The 1.2.9 replay (Decision 098; BUILD-LEDGER "Verdict on the Worker and the versions in the stores").
 * The calls iOS and Mac 1.2.9 make, in their order, read from the client at e7cd5e40 (the commit that
 * set 1.2.9): SharedPlays.swift `share`, `join`, `act`, `upload`, `refresh`; PlaysShare.swift `upload`
 * (GET /consent, one PUT a pending take, GET the record, POST /chosen for each line of a part it still
 * holds where its own choice differs). js/plays-share.js and Android's PlaysShare.kt make the same calls.
 * That client takes a part only while none records, so the director finishes before the member joins.
 */
describe("the 1.2.9 replay: a shipped client's calls against this Worker", () => {
  const speaking = order.filter(isSpeaking);
  const small = (min, not) => speaking.filter((x) => x !== not && linesFor(x).length >= min).sort((x, y) => linesFor(x).length - linesFor(y).length)[0];
  const theirs = small(3);
  const directors = small(1, theirs);

  it("every answer is 2xx and the final record is what 1.2.9 draws", async () => {
    expect(linesFor(theirs).length).toBeLessThanOrEqual(20);
    const ok = async (r, status = 200) => {
      expect(r.status, `${r.url} ${await r.clone().text()}`).toBe(status);
      return r.status === 204 ? null : r.json();
    };
    const get = (s, pid) => call("GET", `/v1/plays/productions/${pid}`, { token: s.access_token });
    const consentWords = (s) => call("GET", "/v1/plays/consent", { token: s.access_token });
    const choose = (s, pid, take) => call("POST", `/v1/plays/productions/${pid}/chosen`, { token: s.access_token, body: { take_id: take } });
    /** PlaysShare.upload: the consent, each take, the record, then "my choice wins" on the parts it still holds. */
    const uploadBatch = async (s, pid, me, lines, local, send) => {
      expect((await ok(await consentWords(s))).uploads).toBe(true);
      for (const line of lines) local[line] = (await send(line)).takeId;
      const fresh = await ok(await get(s, pid));
      for (const [part, state] of Object.entries(fresh.parts)) {
        if (state.status !== "recording" || state.user_id !== me) continue;
        for (const line of linesFor(part)) {
          if (local[line] && fresh.chosen[line] !== local[line] && fresh.takes.some((t) => t.id === local[line])) await ok(await choose(s, pid, local[line]));
        }
      }
      return ok(await get(s, pid));
    };

    // The director: share, take a part, upload each take, Done with This Part.
    const director = await person("replay-dir");
    const made = await ok(await call("POST", "/v1/plays/productions", { token: director.access_token, body: createBody({ display_name: "Director" }) }), 201);
    const pid = made.id;
    await ok(await claim(director, pid, directors));
    const dLocal = {};
    const direct = async (line) => {
      const r = await upload(director, pid, line);
      await ok(r.clone(), 201);
      return r;
    };
    await uploadBatch(director, pid, director.user_id, linesFor(directors), dLocal, direct);
    let rec = await ok(await partAction(director, pid, directors, "done"));
    expect(rec.parts[directors]).toEqual({ status: "done", performer: "Director", user_id: director.user_id });
    await ok(await consent(director, pid), 204);

    // The member: the invitation, Take Part, then takes sent while the director's app is open.
    const inv = await ok(await call("POST", `/v1/plays/productions/${pid}/invites`, { token: director.access_token, body: {} }), 201);
    const member = await person("replay-member");
    const view = await ok(await call("POST", "/v1/plays/invites/view", { token: member.access_token, body: { token: inv.token } }));
    expect(view.parts.find((x) => x.id === theirs).status).toBe("open");
    rec = await ok(await claimByInvite(member, inv.token, theirs, { display_name: "Member" }));
    expect(rec.parts[theirs]).toMatchObject({ status: "recording", performer: "Member", user_id: member.user_id });
    const lines = linesFor(theirs);
    const local = {};
    const sent = async (line) => {
      const [r, got] = await relayed(director, member, pid, line);
      await ok(r.clone(), 201);
      expect(got.take.id).toBe(r.takeId);
      return r;
    };
    // Two lines, then the first again, then the older take of it chosen back while a line is still missing.
    rec = await uploadBatch(member, pid, member.user_id, lines.slice(0, 2), local, sent);
    expect(rec.parts[theirs].status).toBe("recording");
    const first = local[lines[0]];
    await uploadBatch(member, pid, member.user_id, [lines[0]], local, sent);
    local[lines[0]] = first;
    rec = await uploadBatch(member, pid, member.user_id, lines.slice(1, 2), local, sent);
    expect(rec.chosen[lines[0]]).toBe(first);
    expect(rec.parts[theirs].status).toBe("recording");
    // The rest. The part is done with its last take; 1.2.9's own Done, pressed in that race, still succeeds.
    rec = await uploadBatch(member, pid, member.user_id, lines.slice(2), local, sent);
    expect(rec.parts[theirs]).toEqual({ status: "done", performer: "Member", user_id: member.user_id });
    rec = await ok(await partAction(member, pid, theirs, "done"));
    expect(rec.parts[theirs].status).toBe("done");

    // Open Part, one line again, Done with This Part.
    rec = await ok(await partAction(member, pid, theirs, "reopen"));
    expect(rec.parts[theirs]).toMatchObject({ status: "recording", user_id: member.user_id });
    rec = await uploadBatch(member, pid, member.user_id, [lines[1]], local, sent);
    rec = await ok(await partAction(member, pid, theirs, "done"));

    expect(rec.parts[theirs]).toEqual({ status: "done", performer: "Member", user_id: member.user_id });
    expect(rec.parts[directors]).toEqual({ status: "done", performer: "Director", user_id: director.user_id });
    for (const line of lines) expect(rec.chosen[line]).toBe(local[line]);
    for (const line of linesFor(directors)) expect(rec.chosen[line]).toBe(dLocal[line]);
    expect(rec.takes.length).toBe(linesFor(directors).length + lines.length + 3);
    expect(Object.values(rec.parts).filter((x) => x.status === "recording")).toEqual([]);
    expect(rec.next).toBe(order.find((x) => x !== theirs && x !== directors));
    expect(rec).toMatchObject({ roomTone: [], listenedThrough: false, director: director.user_id, uploads: true });
  });
});

describe("blocks and reports (App Store guideline 1.2)", () => {
  it("a block hides the blocked person's takes from the blocker only", async () => {
    const { director, p } = await recording("b-hide");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const [up] = await relayed(director, actor, p.id, linesFor(secondPart)[0]);
    expect((await record(director, p.id)).takes.map((t) => t.id)).toContain(up.takeId);
    expect((await call("POST", "/v1/plays/blocks", { token: director.access_token, body: { user_id: actor.user_id } })).status).toBe(204);
    const rec = await record(director, p.id);
    expect(rec.takes.map((t) => t.id)).not.toContain(up.takeId);
    expect(rec.chosen[linesFor(secondPart)[0]]).toBeUndefined();
    expect(rec.hidden_takes).toBe(1);
    expect((await record(actor, p.id)).takes.map((t) => t.id)).toContain(up.takeId);
    expect((await call("GET", "/v1/plays/blocks", { token: director.access_token })).json()).resolves.toEqual({ blocked: [actor.user_id] });
    await call("DELETE", `/v1/plays/blocks/${actor.user_id}`, { token: director.access_token });
    expect((await record(director, p.id)).takes.map((t) => t.id)).toContain(up.takeId);
  });

  it("a person cannot be invited by someone they blocked, nor invite someone they blocked", async () => {
    const a = await person("b-a");
    const b = await person("b-b");
    const c = await person("b-c");
    expect((await call("POST", "/v1/plays/blocks", { token: a.access_token, body: { user_id: b.user_id } })).status).toBe(204);
    const bp = await createProduction(b);
    const bInv = await invite(b, bp.id);
    expect((await claimByInvite(a, bInv.token, firstPart)).status).toBe(404);
    const ap = await createProduction(a);
    const aInv = await invite(a, ap.id);
    expect((await call("POST", "/v1/plays/invites/view", { token: b.access_token, body: { token: aInv.token } })).status).toBe(404);
    // CONTROL: the same links work for someone with no block.
    expect((await claimByInvite(c, bInv.token, firstPart)).status).toBe(200);
    expect((await call("POST", "/v1/plays/invites/view", { token: c.access_token, body: { token: aInv.token } })).status).toBe(200);
  });

  it("blocking an account that does not exist answers the same and stores nothing", async () => {
    const a = await person("b-ghost");
    expect((await call("POST", "/v1/plays/blocks", { token: a.access_token, body: { user_id: "no-such-user" } })).status).toBe(204);
    expect((await call("POST", "/v1/plays/blocks", { token: a.access_token, body: { user_id: a.user_id } })).status).toBe(400);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM play_blocks WHERE user_id = ?1").bind(a.user_id).first()).n).toBe(0);
  });

  it("a reported take is hidden from its reporter at once and stays for everyone else", async () => {
    const { director, p } = await recording("r-take");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const [up] = await relayed(director, actor, p.id, linesFor(secondPart)[0]);
    const r = await call("POST", "/v1/plays/reports", {
      token: director.access_token,
      body: { production_id: p.id, take_id: up.takeId, reason: "offensive", note: "shouting a slur" },
    });
    expect(r.status).toBe(201);
    expect((await record(director, p.id)).takes.map((t) => t.id)).not.toContain(up.takeId);
    expect((await record(actor, p.id)).takes.map((t) => t.id)).toContain(up.takeId);
    const row = await env.DB.prepare("SELECT * FROM play_reports WHERE id = ?1").bind((await r.json()).id).first();
    expect(row).toMatchObject({ user_id: director.user_id, target_user_id: actor.user_id, take_id: up.takeId, reason: "offensive", status: "open" });
  });

  it("a member can be reported by another member, and only from inside the production", async () => {
    const { director, p } = await recording("r-member");
    await finishFirstPart(director, p.id);
    const actor = await castMember(director, p.id, secondPart);
    const stranger = await person("r-stranger");
    const body = { production_id: p.id, user_id: actor.user_id, reason: "harassment" };
    expect((await call("POST", "/v1/plays/reports", { token: stranger.access_token, body })).status).toBe(404);
    expect((await call("POST", "/v1/plays/reports", { token: director.access_token, body: { ...body, reason: "because" } })).status).toBe(400);
    expect((await call("POST", "/v1/plays/reports", { token: actor.access_token, body })).status).toBe(404);
    expect((await call("POST", "/v1/plays/reports", { token: director.access_token, body })).status).toBe(201);
  });
});

describe("display names (the deny list)", () => {
  it("refuses denied words, their look-alikes, links, and the service's own name", () => {
    for (const bad of ["fuck", "Sh1t Head", "5h!t", "F.U.C.K.", "Rape", "Shithead", "ass", "Mr Ass", "www.example", "see https://x", "Ear Drama", "EarDrama Staff", "x".repeat(41)]) {
      expect(nameRefusal(bad), bad).not.toBeNull();
    }
  });

  it("CONTROL: passes ordinary names, including ones that contain a short denied word", () => {
    for (const ok of ["Pat", "Cassandra", "Hancock", "Dick Whittington", "Draper", "Raper", "Grape", "Scrape", "Mrs. Draper", "Drapery", "Essex", "Zoë", "Mrs. Malaprop", "", undefined]) {
      expect(nameRefusal(ok), ok).toBeNull();
    }
  });

  it("is enforced on every name the Worker stores", async () => {
    const s = await person("n-routes");
    expect((await call("POST", "/v1/plays/productions", { token: s.access_token, body: createBody({ display_name: "sh1t" }) })).status).toBe(422);
    const p = await createProduction(s);
    const inv = await invite(s, p.id);
    const actor = await person("n-actor");
    expect((await claimByInvite(actor, inv.token, firstPart, { display_name: "fvck you a55" })).status).toBe(422);
    expect((await call("POST", "/v1/plays/classes", { token: s.access_token, body: { name: "fuck class" } })).status).toBe(422);
    const c = await (await call("POST", "/v1/plays/classes", { token: s.access_token, body: { name: "Room 9" } })).json();
    expect((await call("POST", "/v1/plays/classes/join", { token: actor.access_token, body: { code: c.code, display_name: "Ass" } })).status).toBe(422);
    expect((await call("POST", "/v1/plays/classes/join", { token: actor.access_token, body: { code: c.code, display_name: "Pat" } })).status).toBe(200);
  });
});

describe("the CC0 consent (Decision 059)", () => {
  it("serves the owner's words at their version, and says whether archive.org can be reached", async () => {
    const s = await person("c-get");
    const r = await (await call("GET", "/v1/plays/consent", { token: s.access_token })).json();
    expect(r).toEqual({ version: CONSENT_VERSION, text: CONSENT_TEXT, uploads: true, publishes: false });
    expect(CONSENT_VERSION).toBe("cc0-2026-10-29");
    expect(CONSENT_TEXT).toBe(
      [
        "Publishing puts this play on the Internet Archive.",
        "- Your recording will be public. You can replace it with a new take or remove it later, but copies others have already made can't be called back.",
        "- You dedicate it to the public domain (CC0). Anyone may copy, change, or sell it, for any purpose and without credit, including training AI and cloning voices.",
        "- It must be your own live voice: no synthetic or cloned voices, and no imitating a real person.",
        "- You're 13 or older, or your teacher has recorded your school's consent.",
      ].join("\n"),
    );
    const on = await (await call("GET", "/v1/plays/consent", { token: s.access_token, envOverride: IA_KEYS })).json();
    expect(on.publishes).toBe(true);
    // Both keys, or Publish stays closed.
    for (const one of [{ IA_S3_ACCESS_KEY: "a" }, { IA_S3_SECRET_KEY: "s" }]) {
      expect((await (await call("GET", "/v1/plays/consent", { token: s.access_token, envOverride: one })).json()).publishes).toBe(false);
    }
  });

  it("never counts a consent recorded at a version whose text is the owner's placeholder", () => {
    expect(consentApproved(CONSENT_VERSION)).toBe(true);
    expect(consentApproved("cc0-placeholder-1")).toBe(false);
    expect(consentApproved("never-served")).toBe(false);
  });

  it("is recorded per person per production, with its version", async () => {
    const { director, p } = await recording("c-row");
    const row = await env.DB.prepare("SELECT * FROM play_consents WHERE user_id = ?1 AND production_id = ?2").bind(director.user_id, p.id).first();
    expect(row).toMatchObject({ version: CONSENT_VERSION });
    expect(row.consented_at).toBeGreaterThan(0);
    const other = await createProduction(director);
    expect(await env.DB.prepare("SELECT 1 FROM play_consents WHERE user_id = ?1 AND production_id = ?2").bind(director.user_id, other.id).first()).toBeNull();
  });
});

describe("publishing: the archive.org upload, queued for the cron", () => {
  async function complete(label) {
    const { director, p } = await recording(label);
    for (const part of order) {
      if (isSpeaking(part)) await seedChosen(p.id, director.user_id, linesFor(part), part);
      await env.DB.prepare(
        "INSERT INTO play_parts (production_id, part, status, user_id, claimed_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (production_id, part) DO UPDATE SET status = excluded.status",
      )
        .bind(p.id, part, isSpeaking(part) ? "done" : "silent", director.user_id, Date.now())
        .run();
    }
    return { director, p };
  }

  it("queues a job for the uploader, and the request itself calls no one", async () => {
    const { director, p } = await complete("pub-ok");
    const before = fetchSpy.mock.calls.length;
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(r.status).toBe(201);
    const job = await r.json();
    expect(job.status).toBe("queued");
    expect(job.take_ids.length).toBe(cast.filter(([, part]) => isSpeaking(part)).length);
    expect(fetchSpy.mock.calls.length).toBe(before);
    const again = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(again.status).toBe(200);
    expect((await record(director, p.id)).archive).toMatchObject({ status: "queued", url: null, reason: null });
  });

  it("answers 503 and queues nothing until both archive keys are set", async () => {
    const { director, p } = await complete("pub-503");
    const half = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: { IA_S3_ACCESS_KEY: "a" } });
    expect(half.status).toBe(503);
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token });
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe("publishing_unavailable");
    expect(await env.DB.prepare("SELECT 1 FROM play_archive_jobs WHERE production_id = ?1").bind(p.id).first()).toBeNull();
  });

  it("shows each member whether they perform and have agreed at the current version", async () => {
    const { director, p } = await complete("pub-flags");
    const other = await person("pub-flags-2");
    await env.DB.prepare("INSERT INTO play_members (production_id, user_id, joined_at) VALUES (?1, ?2, ?3)").bind(p.id, other.user_id, Date.now()).run();
    const flags = async (viewer) => Object.fromEntries((await record(viewer, p.id)).members.map((m) => [m.user_id, [m.performer, m.consented]]));
    expect(await flags(other)).toEqual({ [director.user_id]: [true, true], [other.user_id]: [false, false] });
    await env.DB.prepare("UPDATE play_consents SET version = 'cc0-old' WHERE production_id = ?1").bind(p.id).run();
    expect((await flags(director))[director.user_id]).toEqual([true, false]);
  });

  it("succeeds with sound never taken and a part still held, once every speech is in (Decision 098)", async () => {
    const { director, p } = await recording("pub-lines");
    expect(order.some((part) => !isSpeaking(part))).toBe(true);
    for (const part of order.filter(isSpeaking)) await seedChosen(p.id, director.user_id, linesFor(part), part);
    const rows = await env.DB.prepare("SELECT part, status FROM play_parts WHERE production_id = ?1").bind(p.id).all();
    expect(rows.results).toEqual([{ part: firstPart, status: "recording" }]);
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(r.status, await r.clone().text()).toBe(201);
  });

  it("names the speaking lines still missing, and no part", async () => {
    const { director, p } = await complete("pub-missing");
    const line = linesFor(secondPart)[0];
    await env.DB.prepare("DELETE FROM play_takes WHERE production_id = ?1 AND line_id = ?2").bind(p.id, line).run();
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "incomplete", detail: { parts: [], lines: [line] } });
  });

  it("refuses an unfinished production", async () => {
    const { director, p } = await recording("pub-open");
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe("incomplete");
  });

  it("is the director's alone", async () => {
    const { director, p } = await complete("pub-dir");
    const other = await person("pub-other");
    await env.DB.prepare("INSERT INTO play_members (production_id, user_id, joined_at) VALUES (?1, ?2, ?3)").bind(p.id, other.user_id, Date.now()).run();
    expect((await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: other.access_token, envOverride: IA_KEYS })).status).toBe(403);
  });

  it("holds back while a chosen take is reported", async () => {
    const { director, p } = await complete("pub-rep");
    const take = await env.DB.prepare("SELECT id FROM play_takes WHERE production_id = ?1 AND chosen = 1 LIMIT 1").bind(p.id).first();
    expect((await call("POST", "/v1/plays/reports", { token: director.access_token, body: { production_id: p.id, take_id: take.id, reason: "other" } })).status).toBe(201);
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "reported_take", detail: [take.id] });
  });

  it("needs every performer's consent at the current version", async () => {
    const { director, p } = await complete("pub-consent");
    await env.DB.prepare("UPDATE play_consents SET version = 'cc0-old' WHERE production_id = ?1").bind(p.id).run();
    const r = await call("POST", `/v1/plays/productions/${p.id}/publish`, { token: director.access_token, envOverride: IA_KEYS });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "consent_missing", detail: [director.user_id] });
  });
});

describe("teacher classes (Decision 059)", () => {
  it("a teacher makes a class and a student joins by its code, typed loosely", async () => {
    const t = await person("cl-teacher");
    const s = await person("cl-student");
    const c = await (await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Year 7 Drama" } })).json();
    // Eight characters is 40 bits: guessing one of 10,000 classes at 20 joins a minute takes years.
    expect(c.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
    const typed = `${c.code.slice(0, 4).toLowerCase()}-${c.code.slice(4)}`.replace(/0/g, "o").replace(/1/g, "l");
    expect(normalizeClassCode(typed)).toBe(c.code);
    expect((await call("POST", "/v1/plays/classes/join", { token: s.access_token, body: { code: typed, display_name: "Sam" } })).status).toBe(200);
    const roster = await (await call("GET", `/v1/plays/classes/${c.id}`, { token: t.access_token })).json();
    expect(roster.members.map((m) => [m.user_id, m.display_name])).toEqual([[s.user_id, "Sam"]]);
    const seen = await (await call("GET", `/v1/plays/classes/${c.id}`, { token: s.access_token })).json();
    expect(seen).toEqual({ id: c.id, name: "Year 7 Drama", under13: false });
    const outsider = await person("cl-outsider");
    expect((await call("GET", `/v1/plays/classes/${c.id}`, { token: outsider.access_token })).status).toBe(404);
    const mine = await (await call("GET", "/v1/plays/classes", { token: s.access_token })).json();
    expect(mine.member_of.map((x) => x.id)).toEqual([c.id]);
    expect((await call("DELETE", `/v1/plays/classes/${c.id}/members/${s.user_id}`, { token: t.access_token })).status).toBe(204);
    expect((await call("GET", `/v1/plays/classes/${c.id}`, { token: s.access_token })).status).toBe(404);
  });

  it("an under-13 class takes no student until the school's consent is recorded", async () => {
    const t = await person("u13-teacher");
    const s = await person("u13-student");
    const c = await (await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Grade 5", under13: true } })).json();
    const join = () => call("POST", "/v1/plays/classes/join", { token: s.access_token, body: { code: c.code } });
    const listed = async () => (await (await call("GET", "/v1/plays/classes", { token: t.access_token })).json()).teaching[0];
    expect(await listed()).toMatchObject({ id: c.id, under13: true, school_consent: false });
    const refused = await join();
    expect(refused.status).toBe(403);
    expect((await refused.json()).error).toBe("school_consent_required");
    const policy = { SCHOOL_CONSENT_POLICY: "privacy-test-1" };
    expect((await call("POST", `/v1/plays/classes/${c.id}/school-consent`, { token: s.access_token, body: {}, envOverride: policy })).status).toBe(403);
    const r = await call("POST", `/v1/plays/classes/${c.id}/school-consent`, { token: t.access_token, body: { reference: "Letter 2026-10" }, envOverride: policy });
    expect(r.status).toBe(201);
    expect(await r.json()).toMatchObject({ policy_version: "privacy-test-1" });
    expect((await listed()).school_consent).toBe(true);
    expect((await join()).status).toBe(200);
  });

  it("no school consent can be recorded until the owner's privacy policy names its version", async () => {
    const t = await person("u13-nopolicy");
    const c = await (await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Grade 4", under13: true } })).json();
    const r = await call("POST", `/v1/plays/classes/${c.id}/school-consent`, { token: t.access_token, body: {}, envOverride: { SCHOOL_CONSENT_POLICY: "" } });
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe("pending_owner_policy");
  });

  it("CONTROL: a class not marked under 13 needs no school consent; the flag must be a boolean", async () => {
    const t = await person("o13-teacher");
    const s = await person("o13-student");
    expect((await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Seniors", under13: "no" } })).status).toBe(400);
    const c = await (await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Seniors" } })).json();
    expect((await call("POST", "/v1/plays/classes/join", { token: s.access_token, body: { code: c.code } })).status).toBe(200);
    expect((await call("POST", "/v1/plays/classes/join", { token: t.access_token, body: { code: c.code } })).status).toBe(409);
    expect((await call("POST", "/v1/plays/classes/join", { token: s.access_token, body: { code: "ZZZZZZZZ" } })).status).toBe(404);
  });
});

describe("rate limits", () => {
  const deny = { limit: async () => ({ success: false }) };

  it("take uploads are limited per person", async () => {
    const { director, p } = await recording("rl-up");
    const r = await call("PUT", `/v1/plays/productions/${p.id}/takes/${newTakeId()}`, {
      token: director.access_token,
      body: wav(480),
      headers: { "x-take": JSON.stringify({ lineID: linesFor(firstPart)[0] }) },
      envOverride: { PLAY_UPLOAD_LIMITER: deny },
    });
    expect(r.status).toBe(429);
  });

  it("invite views and claims and class joins are limited per person", async () => {
    const s = await person("rl-join");
    for (const [path, body] of [["/v1/plays/invites/view", { token: "x" }], ["/v1/plays/invites/claim", { token: "x" }], ["/v1/plays/classes/join", { code: "x" }]]) {
      const r = await call("POST", path, { token: s.access_token, body, envOverride: { PLAY_JOIN_LIMITER: deny } });
      expect(r.status, path).toBe(429);
    }
  });
});

describe("the relay is pure", () => {
  it("imports nothing", () => {
    expect(relaySource).not.toMatch(/^\s*import\s/m);
  });
});
