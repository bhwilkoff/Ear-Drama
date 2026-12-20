// The December 2026 audit's Worker remainder (docs/audit/2026-12/FIX-LIST-1.3.0.md, P01b): one test per behavior,
// each seen to fail on the code before it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { call, env, githubToken, installProviderKeys, signIn } from "./helpers.js";
import { claim, claimByInvite, createProduction, firstPart, invite, linesFor, record, relayed, secondPart, upload } from "./plays-helpers.js";
import { endsDeletion, sweepRetention, NOTICE_MS } from "../src/plays-retention.js";

beforeEach(() => {
  installProviderKeys();
});
afterEach(() => vi.restoreAllMocks());

let n = 0;
const person = (label) => signIn(`p01b-${label}-${n++}`);
const DAY = 24 * 60 * 60 * 1000;

describe("a director's take for someone with no account carries their name (I057, wm:W09)", () => {
  it("the director's take keeps the credit it names, and the record shows it", async () => {
    const director = await person("cr-dir");
    const p = await createProduction(director, { display_name: "Pat" });
    expect((await claim(director, p.id, firstPart)).status).toBe(200);
    const r = await upload(director, p.id, linesFor(firstPart)[0], { meta: { credit: "Grandpa Joe" } });
    expect(r.status).toBe(201);
    const take = (await record(director, p.id)).takes.find((t) => t.id === r.takeId);
    expect(take.credit).toBe("Grandpa Joe");
  });

  it("a name the gate refuses is refused, and a member's own take never carries one", async () => {
    const director = await person("cr2-dir");
    const zoe = await person("cr2-zoe");
    const p = await createProduction(director, { display_name: "Pat" });
    expect((await claim(director, p.id, firstPart)).status).toBe(200);
    const bad = await upload(director, p.id, linesFor(firstPart)[0], { meta: { credit: "http://spam.example" } });
    expect(bad.status).toBe(422);
    const inv = await invite(director, p.id);
    expect((await claimByInvite(zoe, inv.token, secondPart, { display_name: "Zoë" })).status).toBe(200);
    const [own, got] = await relayed(director, zoe, p.id, linesFor(secondPart)[0], { meta: { credit: "Someone Else" } });
    expect(own.status).toBe(201);
    expect(got.take.credit).toBeUndefined();
  });
});

describe("reports: one per target and reason, twenty a day (WK-10)", () => {
  const report = (s, body) => call("POST", "/v1/plays/reports", { token: s.access_token, body: { reason: "harassment", note: "", ...body } });

  async function twoPeople(label) {
    const director = await person(`${label}-dir`);
    const zoe = await person(`${label}-zoe`);
    const p = await createProduction(director, { display_name: "Pat" });
    const inv = await invite(director, p.id);
    await claimByInvite(zoe, inv.token, firstPart, { display_name: "Zoë" });
    return { director, zoe, p };
  }

  it("the same report twice is the first one, and files nothing new", async () => {
    const { director, zoe, p } = await twoPeople("dup");
    const a = await report(director, { production_id: p.id, user_id: zoe.user_id });
    expect(a.status).toBe(201);
    const again = await report(director, { production_id: p.id, user_id: zoe.user_id });
    expect(again.status).toBe(200);
    expect((await again.json()).id).toBe((await a.json()).id);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM play_reports WHERE user_id = ?1").bind(director.user_id).first()).n).toBe(1);
    const other = await report(director, { production_id: p.id, user_id: zoe.user_id, reason: "offensive" });
    expect(other.status).toBe(201);
  });

  it("a person's day of reports stops at twenty, and the next day opens it again", async () => {
    const { director, zoe, p } = await twoPeople("cap");
    const reasons = ["offensive", "harassment", "personal_information", "not_a_performance", "other"];
    await env.DB.batch(
      Array.from({ length: 20 }, (_, i) =>
        env.DB.prepare("INSERT INTO play_reports (id, user_id, production_id, target_user_id, reason, note, created_at, script) VALUES (?1, ?2, ?3, NULL, ?4, '', ?5, 0)")
          .bind(`fill-${i}`, director.user_id, `elsewhere-${i}`, reasons[i % 5], Date.now() - 1000),
      ),
    );
    const over = await report(director, { production_id: p.id, user_id: zoe.user_id });
    expect(over.status).toBe(429);
    expect((await over.json()).error).toBe("report_limit");
    await env.DB.prepare("UPDATE play_reports SET created_at = ?2 WHERE user_id = ?1").bind(director.user_id, Date.now() - 2 * DAY).run();
    expect((await report(director, { production_id: p.id, user_id: zoe.user_id })).status).toBe(201);
  });
});

describe("take-down form: a bounded body and one error shape (WK-11, WK-20)", () => {
  it("a body past 32 KB is refused before it is read into a case", async () => {
    const before = (await env.DB.prepare("SELECT COUNT(*) AS n FROM takedown_cases").first()).n;
    const big = { kind: "other", links: "x".repeat(40 * 1024), name: "A", email: "a@b.co", reason: "That is me" };
    const r = await call("POST", "/v1/takedown", { body: big });
    expect(r.status).toBe(413);
    expect((await r.json()).error).toBe("too_large");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM takedown_cases").first()).n).toBe(before);
  });

  it("a missing field names itself in `detail`, as every other route does, and still in `field`", async () => {
    const r = await call("POST", "/v1/takedown", { body: { kind: "other", links: "x", name: "A", email: "a@b.co" } });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "missing", detail: "reason", field: "reason" });
  });

  it("a wrong method and a non-object body use the shared codes", async () => {
    const m = await call("GET", "/v1/takedown");
    expect(m.status).toBe(405);
    expect((await m.json()).error).toBe("method_not_allowed");
    const raw = await call("POST", "/v1/takedown", { body: "not json", headers: { "content-type": "text/plain" } });
    expect(raw.status).toBe(400);
    expect((await raw.json()).error).toBe("bad_request");
  });

  it("the owner's check still posts a case and a verdict", async () => {
    const token = await githubToken("takedown-check.yml", { event_name: "schedule" });
    const made = await call("POST", "/v1/takedown/cases", { token, body: { links: "https://eardrama.org/series/x", source: "email" } });
    expect(made.status).toBe(200);
    const { ref } = await made.json();
    const done = await call("POST", `/v1/takedown/cases/${ref}`, { token, body: { status: "held", verdict: { note: "y".repeat(60 * 1024) } } });
    expect(done.status).toBe(200);
  });
});

describe("Origin null: public reads only (WK-17)", () => {
  it("health and the finished list answer a sandboxed page, with the grant", async () => {
    for (const path of ["/v1/health", "/v1/plays/finished"]) {
      const r = await call("GET", path, { origin: "null" });
      expect(r.status, path).toBe(200);
      expect(r.headers.get("access-control-allow-origin")).toBe("null");
    }
  });

  it("nothing else answers it: not a write, not a signed-in read, not the preflight", async () => {
    const s = await signIn("null-origin");
    expect((await call("GET", "/v1/sync", { origin: "null", token: s.access_token })).status).toBe(403);
    expect((await call("POST", "/v1/takedown", { origin: "null", body: {} })).status).toBe(403);
    expect((await call("GET", "/v1/plays/open/invite", { origin: "null", headers: { "x-invite": "x" } })).status).toBe(403);
    expect((await call("GET", "/v1/read/anything", { origin: "null" })).status).toBe(403);
    expect((await call("OPTIONS", "/v1/health", { origin: "null" })).status).toBe(403);
  });
});

describe("retention notices (WK-14)", () => {
  it("a class with an end date shows the day it goes from thirty days before, not earlier", async () => {
    const now = Date.parse("2027-06-10T12:00:00Z");
    expect(endsDeletion("2027-07-31", now)).toBeNull();
    expect(endsDeletion("2027-07-31", Date.parse("2027-07-03T00:00:00Z"))).toBe("2027-08-01");
    expect(endsDeletion("2027-07-31", Date.parse("2027-07-30T00:00:00Z"))).toBe("2027-08-01");
    expect(endsDeletion(null, now)).toBeNull();
    expect(endsDeletion("not a date", now)).toBeNull();
  });

  it("the teacher's list carries it", async () => {
    const t = await person("ends-teacher");
    const c = await (await call("POST", "/v1/plays/classes", { token: t.access_token, body: { name: "Room 1" } })).json();
    const soon = new Date(Date.now() + 5 * DAY).toISOString().slice(0, 10);
    await env.DB.prepare("UPDATE play_classes SET ends_on = ?2 WHERE id = ?1").bind(c.id, soon).run();
    const listed = (await (await call("GET", "/v1/plays/classes", { token: t.access_token })).json()).teaching[0];
    expect(listed.deletes_on).toBe(new Date(Date.parse(soon) + 36 * 60 * 60 * 1000).toISOString().slice(0, 10));
  });

  it("the idle-account sweep reaches an account whose `seen_at` was never set", async () => {
    const id = `never-seen-${n++}`;
    const old = Date.now() - 3 * 365 * DAY - 60 * DAY;
    await env.DB.prepare("INSERT INTO users (id, created_at, seen_at) VALUES (?1, ?2, NULL)").bind(id, old).run();
    await sweepRetention(env, Date.now());
    expect((await env.DB.prepare("SELECT idle_notice_at FROM users WHERE id = ?1").bind(id).first()).idle_notice_at).not.toBeNull();
    await sweepRetention(env, Date.now() + NOTICE_MS + DAY);
    expect(await env.DB.prepare("SELECT id FROM users WHERE id = ?1").bind(id).first()).toBeNull();
  });
});

describe("account deletion is one batch (WK-15)", () => {
  it("a failure in the deletion leaves the person, their production and its director as they were", async () => {
    const director = await person("del-dir");
    const zoe = await person("del-zoe");
    const p = await createProduction(director, { display_name: "Pat" });
    const inv = await invite(director, p.id);
    expect((await claimByInvite(zoe, inv.token, firstPart, { display_name: "Zoë" })).status).toBe(200);
    // A statement that cannot run, last in the batch: a trigger that refuses the user row's deletion.
    await env.DB.prepare("CREATE TRIGGER refuse_user_delete BEFORE DELETE ON users WHEN old.id = '" + director.user_id + "' BEGIN SELECT RAISE(ABORT, 'refused'); END").run();
    try {
      const r = await call("DELETE", "/v1/account", { token: director.access_token, body: {} });
      expect(r.status).toBe(500);
    } finally {
      await env.DB.prepare("DROP TRIGGER refuse_user_delete").run();
    }
    const row = await env.DB.prepare("SELECT user_id FROM play_productions WHERE id = ?1").bind(p.id).first();
    expect(row.user_id).toBe(director.user_id);
    expect(await env.DB.prepare("SELECT id FROM users WHERE id = ?1").bind(director.user_id).first()).not.toBeNull();
  });
});
