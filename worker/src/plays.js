/**
 * Shared plays, phase 2: invite-only productions across devices (LOOP-PLAN M8,
 * docs/PLAYS-DESIGN.md §11, §12). The HTTP and D1 adapter; the relay's rules
 * are in plays-relay.js, the name gate in plays-names.js, the audio check in
 * plays-audio.js.
 *
 * AN ACCOUNT IS REQUIRED (Decision 057): every route here is signed in.
 *
 * INVITE ONLY. A production is seen by its members: the director who made it
 * and whoever came in with an invite token. A token is 256 random bits,
 * returned once, stored as its SHA-256, revocable, and expiring.
 *
 * TAKES PASS THROUGH (Decision 082; owner 2026-11-19: "We are using
 * archive.org for storage, not cloudflare."). A take's bytes cross the Worker
 * to the director's device (take-relay.js) and are kept nowhere: no R2, no
 * D1, no KV, no Durable Object storage. D1's row holds the take's fields,
 * written once the take reached the director. The director's own take is
 * checked and recorded, never relayed. With nobody receiving, a take is
 * refused (409) and waits on the device that recorded it.
 *
 * Publishing queues a job (status `queued`); the cron's uploader
 * (plays-archive.js) lays out the archive.org item, and the director's device
 * sends each line's file through the Worker to archive.org (or a performer
 * sends their replacement), streamed and never stored here.
 */

import { clientAddress, json, limited, problem, readJson } from "./http.js";
import { guessLocked, noteGuess, sweepGuesses } from "./join-guard.js";
import { randomToken, sha256Hex } from "./jwt.js";
import { castHash } from "./plays-manifest.js";
import { SOUND, MAX_HEADING, cutRange, rangeOf } from "./plays-relay.js";
import { nameRefusal, cleanName, wordsRefusal } from "./plays-names.js";
import { drain, takeStream } from "./plays-audio.js";
import { pickup, receiving, relay } from "./take-relay.js";
import {
  CLAIM_TTL_MS,
  castParts,
  claimRefusal,
  finishRefusal,
  incomplete,
  isHolder,
  isSpeaking,
  next,
  parseCast,
  partOf,
  releaseRefusal,
  reopenRefusal,
  settled,
  silentRefusal,
  statusOf,
} from "./plays-relay.js";
import { castable, isPublishable, madeFrom } from "./plays-castable.js";
import { heldRefusal, hiddenFromReporter, newOwnScript, newPersonRefusal, ownScriptOut, putScript, reportedScriptOwner, sendScript } from "./plays-own.js";
import { extOf, fileName, iaConfigured, sendFile } from "./plays-archive.js";
import { MAX_SOUND_BYTES, cueFileName, readSound } from "./plays-sound.js";
import { ACCESS, assignmentRows, classHandlers, pinLock, putAssignments, review, reviewsFor, rosterFor, seatsOf, setAccess } from "./plays-seats.js";
import { deleteClassRoute, deleteProductionRoute, deletesOn, endsDeletion, exportClass, schoolYearEnd, setEndDate, touchClass } from "./plays-retention.js";

/** Tables that hold no person's rows; test/account.test.js checks they reference no user. */
export const PLAYS_ANONYMOUS_TABLES = ["play_archive_files", "play_class_seats", "play_assignments", "play_reviews", "play_script_total", "play_removed_scripts", "join_guesses"];

/**
 * The CC0 consent (Decision 059). The version id is what a person agreed to;
 * the words are the owner's to write and approve, and until then the text is
 * this marked placeholder, never invented copy. Changing the words means a new
 * version id, and every performer must consent again before the play is
 * published. Uploading a take to the members needs no consent (Decision 072).
 */
export const CONSENT_VERSION = "cc0-2026-10-29";
export const CONSENT_TEXT = `Publishing puts this play on the Internet Archive.
- Your recording will be public. You can replace it with a new take or remove it later, but copies others have already made can't be called back.
- You dedicate it to the public domain (CC0). Anyone may copy, change, or sell it, for any purpose and without credit, including training AI and cloning voices.
- It must be your own live voice: no synthetic or cloned voices, and no imitating a real person.
- You're 13 or older, or your teacher has recorded your school's consent.`;

/** Every version ever served, so a consent recorded at a placeholder never counts (Decision 059). */
const CONSENT_TEXTS = {
  "cc0-placeholder-1": "OWNER: the CC0 consent words are pending the owner's approval (Decision 059).",
  [CONSENT_VERSION]: CONSENT_TEXT,
};
export const consentApproved = (version) => typeof CONSENT_TEXTS[version] === "string" && !CONSENT_TEXTS[version].startsWith("OWNER:");

export const INVITE_DEFAULT_DAYS = 7;
export const INVITE_MAX_DAYS = 30;
export const MAX_MEMBERS = 64;
export const MAX_TAKES_PER_LINE = 10;
export const MAX_PRODUCTIONS = 100;
export const REPORT_REASONS = ["offensive", "harassment", "personal_information", "not_a_performance", "other"];
/** A script's reasons: a take's or a person's, and copyright. */
export const SCRIPT_REPORT_REASONS = [...REPORT_REASONS, "copyright"];
/** Why a line left the archive.org item: the performer withdrew it, or the director removed it for a report's reason. */
export const REMOVE_REASONS = ["withdrawn", ...REPORT_REASONS];
const DAY_MS = 24 * 60 * 60 * 1000;
/** Most reports one person may file in a day (audit WK-10). */
const REPORTS_PER_DAY = 20;
export const EXPIRED_INVITE_KEPT_MS = 30 * DAY_MS;
/** Seconds between 1970 and 2001: production.json dates are Foundation's. */
const REFERENCE_DATE_S = 978307200;
const foundation = (ms) => ms / 1000 - REFERENCE_DATE_S;
export const ID = /^[A-Za-z0-9_-]{8,64}$/;
const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CLASS_CODE_LENGTH = 8;

/* ---- Reading ---- */

export async function production(env, id) {
  const p = await env.DB.prepare("SELECT * FROM play_productions WHERE id = ?1").bind(id).first();
  if (!p) return null;
  return { ...p, cast: JSON.parse(p.cast_sheet) };
}

const member = (env, pid, userId) =>
  env.DB.prepare("SELECT display_name, joined_at FROM play_members WHERE production_id = ?1 AND user_id = ?2").bind(pid, userId).first();

async function partRows(env, pid) {
  const { results } = await env.DB.prepare("SELECT part, status, user_id, claimed_at FROM play_parts WHERE production_id = ?1")
    .bind(pid)
    .all();
  return Object.fromEntries(results.map((r) => [r.part, r]));
}

export async function chosenLines(env, pid) {
  const { results } = await env.DB.prepare("SELECT line_id FROM play_takes WHERE production_id = ?1 AND chosen = 1").bind(pid).all();
  return new Set(results.map((r) => r.line_id));
}

/** Who `userId` has blocked, and who has blocked them. */
async function blockSets(env, userId) {
  const { results } = await env.DB.prepare("SELECT user_id, blocked_id FROM play_blocks WHERE user_id = ?1 OR blocked_id = ?1")
    .bind(userId)
    .all();
  return {
    blocked: new Set(results.filter((r) => r.user_id === userId).map((r) => r.blocked_id)),
    blockedBy: new Set(results.filter((r) => r.blocked_id === userId).map((r) => r.user_id)),
  };
}

/** Takes `userId` does not see: those of people they blocked, and those they reported. */
async function hiddenFrom(env, userId, pid) {
  const { blocked } = await blockSets(env, userId);
  const { results } = await env.DB.prepare(
    "SELECT take_id FROM play_reports WHERE user_id = ?1 AND production_id = ?2 AND take_id IS NOT NULL",
  )
    .bind(userId, pid)
    .all();
  const reported = new Set(results.map((r) => r.take_id));
  return (t) => blocked.has(t.user_id) || reported.has(t.id);
}

export function takeOut(pid, t) {
  return {
    id: t.id,
    lineID: t.line_id,
    part: t.part,
    file: t.file,
    created: t.created,
    frames: t.frames,
    sampleRate: t.sample_rate,
    capture: t.capture,
    heard: JSON.parse(t.heard),
    loudness: t.loudness,
    peak: t.peak,
    bleed: false,
    user_id: t.user_id,
    seat: t.seat_id || null,
    ...(t.credit ? { credit: t.credit } : {}),
    ...(t.cue ? { cue: t.cue } : {}),
  };
}

/**
 * The production record, merged line by line from every member's takes, with
 * production.json's field names (Apple's Production, js/plays-core.js) so a
 * client decodes it with the model it already has. Fields past those are the
 * Worker's own and a phase 1 decoder ignores them.
 */
async function recordFor(env, p, userId, now) {
  const [rows, members, takes, job] = await Promise.all([
    partRows(env, p.id),
    env.DB.prepare("SELECT user_id, display_name, joined_at FROM play_members WHERE production_id = ?1 ORDER BY joined_at")
      .bind(p.id)
      .all()
      .then((r) => r.results),
    env.DB.prepare("SELECT * FROM play_takes WHERE production_id = ?1 ORDER BY uploaded_at").bind(p.id).all().then((r) => r.results),
    env.DB.prepare("SELECT status, created_at, item_url, reason FROM play_archive_jobs WHERE production_id = ?1").bind(p.id).first(),
  ]);
  const hidden = await hiddenFrom(env, userId, p.id);
  const { results: agreed } = await env.DB.prepare("SELECT user_id, version FROM play_consents WHERE production_id = ?1 AND version = ?2")
    .bind(p.id, CONSENT_VERSION)
    .all();
  const consented = new Set(consentApproved(CONSENT_VERSION) ? agreed.map((r) => r.user_id) : []);
  const performers = new Set(takes.filter((t) => (t.chosen || t.cue) && !t.credit).map((t) => t.user_id));
  const names = Object.fromEntries(members.map((m) => [m.user_id, m.display_name]));
  const parts = {};
  for (const { id } of castParts(p.cast)) {
    const status = statusOf(rows, id, now);
    const r = rows[id];
    const s = { status };
    if (status !== "open" && r) {
      if (names[r.user_id]) s.performer = names[r.user_id];
      s.user_id = r.user_id;
      if (status === "recording") s.claim_expires_at = r.claimed_at + CLAIM_TTL_MS;
    }
    parts[id] = s;
  }
  const visible = takes.filter((t) => !hidden(t));
  const chosen = {};
  for (const t of visible) if (t.chosen) chosen[t.line_id] = t.id;
  const out = {
    id: p.id,
    scriptID: p.script_id,
    scriptRevision: p.script_revision,
    title: p.title,
    created: foundation(p.created_at),
    parts,
    takes: visible.map((t) => takeOut(p.id, t)),
    chosen,
    roomTone: [],
    listenedThrough: false,
    director: p.user_id,
    members: members.map((m) => ({
      user_id: m.user_id,
      display_name: m.display_name,
      director: m.user_id === p.user_id,
      performer: performers.has(m.user_id),
      consented: consented.has(m.user_id),
    })),
    next: next(p.cast, rows, now),
    credits: creditedMakers(takes.filter((t) => (t.chosen || t.cue) && t.credit)),
    hidden_takes: takes.length - visible.length,
    archive: job ? { status: job.status, created_at: job.created_at, url: job.item_url, reason: job.reason } : null,
    uploads: !!env.TAKE_RELAY,
    class_id: p.class_id || null,
    publishable: isPublishable(madeFrom(p)),
    server_time: now,
  };
  const range = rangeOf(p);
  if (range) out.range = range;
  const own = await ownScriptOut(env, p);
  if (own) out.own_script = own;
  if (p.class_id) out.assignments = await assignmentRows(env, p.id);
  if (p.class_id && p.user_id === userId) out.reviews = await reviewsFor(env, p.id);
  if (p.user_id === userId) {
    const { results } = await env.DB.prepare(
      "SELECT id, created_at, expires_at, revoked FROM play_invites WHERE production_id = ?1 ORDER BY created_at",
    )
      .bind(p.id)
      .all();
    out.invites = results.map((i) => ({ ...i, revoked: !!i.revoked }));
  }
  return out;
}

/** The makers with no account whose takes stand in the production, by the name they gave: each must consent in person (§12.11). */
export function creditedMakers(chosen) {
  const by = new Map();
  for (const t of chosen) by.set(t.credit, (by.get(t.credit) || 0) + 1);
  return [...by].map(([name, lines]) => ({ name, lines, consented: false }));
}

/* ---- Productions ---- */

export async function createProduction(auth, request, env, now, classId = null) {
  const { body, error } = await readJson(request, 2 * 1024 * 1024);
  if (error) return error;
  const cast = parseCast(body.cast);
  if (!cast) return problem(400, "bad_request", "cast is [{ id, part }] in script order");
  const refusal = nameRefusal(body.display_name);
  if (refusal) return problem(422, refusal);
  const asked = body.range !== undefined && body.range !== null;
  if (asked && body.own === true) return problem(400, "bad_range");
  const made = body.own === true ? await newOwnScript(env, body, cast, auth.userId, now) : await fromCatalog(env, body, cast);
  if (made.refusal) return made.refusal;
  let kept = cast;
  let range = null;
  if (asked) {
    const cut = cutRange(body.range, cast);
    if (!cut) return problem(400, "bad_range");
    kept = cut.slice;
    range = cut.range;
    if (body.heading !== undefined && body.heading !== null) {
      const heading = typeof body.heading === "string" ? body.heading.trim() : "";
      if (!heading || wordsRefusal(heading, MAX_HEADING)) return problem(422, "bad_name", "heading");
      made.title = `${made.title}, ${heading}`;
    }
  }
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM play_productions WHERE user_id = ?1").bind(auth.userId).first();
  if (count.n >= MAX_PRODUCTIONS) return problem(409, "too_many_productions");

  const id = crypto.randomUUID().toUpperCase();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO play_productions (id, user_id, script_id, script_revision, title, cast_sheet, created_at, updated_at, class_id, script_row, scene_range) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?8, ?9, ?10)",
    ).bind(id, auth.userId, body.script_id, made.revision, made.title, JSON.stringify(kept), now, classId, made.row ? JSON.stringify(made.row) : null, range ? JSON.stringify(range) : null),
    env.DB.prepare("INSERT INTO play_members (production_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4)").bind(
      id,
      auth.userId,
      cleanName(body.display_name),
      now,
    ),
    ...(made.statement ? [made.statement(id)] : []),
  ]);
  return json(await recordFor(env, await production(env, id), auth.userId, now), 201);
}

/** A catalog play's title, revision and row (plays-castable.js), or the refusal. */
async function fromCatalog(env, body, cast) {
  const found = await castable(env, body.script_id, body.script_revision);
  if (found.refusal) return found;
  const { row } = found;
  if ((await castHash(cast)) !== row.cast) return { refusal: problem(422, "cast_mismatch") };
  return { title: row.title, revision: row.revision, row };
}

async function listProductions(auth, env) {
  const { results } = await env.DB.prepare(
    "SELECT p.id, p.title, p.script_id, p.user_id AS director, p.updated_at FROM play_productions p " +
      "JOIN play_members m ON m.production_id = p.id WHERE m.user_id = ?1 " +
      // Not one whose script they reported (hiddenFromReporter, plays-own.js).
      "AND NOT EXISTS (SELECT 1 FROM play_reports r JOIN play_scripts s ON s.production_id = r.production_id WHERE r.production_id = p.id AND r.user_id = ?1 AND r.script = 1 AND s.bytes > 0) " +
      "ORDER BY p.updated_at DESC",
  )
    .bind(auth.userId)
    .all();
  return json({ productions: results });
}

/** Sets a part's row, or clears it to open. */
const setPart = (env, pid, part, status, userId, now) =>
  status === null
    ? env.DB.prepare("DELETE FROM play_parts WHERE production_id = ?1 AND part = ?2").bind(pid, part)
    : env.DB.prepare(
        "INSERT INTO play_parts (production_id, part, status, user_id, claimed_at) VALUES (?1, ?2, ?3, ?4, ?5) " +
          "ON CONFLICT (production_id, part) DO UPDATE SET status = excluded.status, user_id = excluded.user_id, claimed_at = excluded.claimed_at",
      ).bind(pid, part, status, userId, now);

export const touch = (env, pid, now) => env.DB.prepare("UPDATE play_productions SET updated_at = ?2 WHERE id = ?1").bind(pid, now);

async function claim(env, p, userId, part, now) {
  const rows = await partRows(env, p.id);
  const refusal = claimRefusal(p.cast, rows, part, now);
  if (refusal) return problem(409, refusal.error, refusal.detail);
  const held = await heldRefusal(env, p);
  if (held) return held;
  // A part taken with every line already in is done at once (§2.13 rule 2).
  const mine = { ...rows, [part]: { status: "recording", user_id: userId, claimed_at: now } };
  const status = settled(p.cast, mine, part, await chosenLines(env, p.id), now) || "recording";
  // One conditional write decides the winner: the read above can be stale by the time two claimers both reach here (Decision 098).
  const won = await env.DB.prepare(
    "INSERT INTO play_parts (production_id, part, status, user_id, claimed_at) VALUES (?1, ?2, ?3, ?4, ?5) " +
      "ON CONFLICT (production_id, part) DO UPDATE SET status = excluded.status, user_id = excluded.user_id, claimed_at = excluded.claimed_at " +
      "WHERE play_parts.status = 'silent' OR (play_parts.status = 'recording' AND ?5 - play_parts.claimed_at > ?6)",
  )
    .bind(p.id, part, status, userId, now, CLAIM_TTL_MS)
    .run();
  if (!won.meta.changes) return problem(409, "not_open");
  await touch(env, p.id, now).run();
  return null;
}

async function claimAsMember(auth, request, env, p, now) {
  const { body, error } = await readJson(request, 8 * 1024);
  if (error) return error;
  const refused = await claim(env, p, auth.userId, body.part, now);
  return refused || json(await recordFor(env, p, auth.userId, now));
}

async function partAction(auth, env, p, part, action, now) {
  if (!castParts(p.cast).some((x) => x.id === part)) return problem(404, "no_such_part");
  const rows = await partRows(env, p.id);
  let refusal;
  let status;
  if (action === "done") {
    refusal = finishRefusal(p.cast, rows, part, auth.userId, await chosenLines(env, p.id), now);
    // Already done, by the take that filled its last line: an old version's Done still succeeds.
    if (!refusal && statusOf(rows, part, now) === "done") return json(await recordFor(env, p, auth.userId, now));
    status = "done";
  } else if (action === "silent") {
    refusal = silentRefusal(p.cast, rows, part, auth.userId, now);
    status = "silent";
  } else if (action === "reopen") {
    refusal = reopenRefusal(p.cast, rows, part, auth.userId, p.user_id, now);
    status = "recording";
  } else if (action === "release") {
    refusal = releaseRefusal(rows, part, auth.userId, p.user_id, now);
    status = null;
  } else return problem(404, "not_found");
  if (refusal) return problem(409, refusal.error, refusal.detail);
  await env.DB.batch([setPart(env, p.id, part, status, auth.userId, now), touch(env, p.id, now)]);
  return json(await recordFor(env, p, auth.userId, now));
}

/**
 * POST /v1/plays/productions/:id/leave: a member takes only their own part out (audit WK-16): their takes,
 * parts, consent, invites and place in the cast go; the play and everyone else's work stay. The director
 * leaving hands the production to the member who joined first (as deleting an account does), and one with
 * nobody else is deleted with DELETE instead. A class's production is the teacher's, and a submitted one
 * keeps its lines until they are removed one at a time (P12).
 */
async function leaveProduction(auth, env, p, now) {
  if (p.class_id) return problem(409, "class_production");
  if (await env.DB.prepare("SELECT 1 FROM play_archive_jobs WHERE production_id = ?1").bind(p.id).first()) return problem(409, "submitted");
  const heir = p.user_id === auth.userId
    ? await env.DB.prepare("SELECT user_id FROM play_members WHERE production_id = ?1 AND user_id <> ?2 ORDER BY joined_at, user_id LIMIT 1").bind(p.id, auth.userId).first()
    : null;
  if (p.user_id === auth.userId && !heir) return problem(409, "only_member");
  const mine = [p.id, auth.userId];
  await env.DB.batch([
    ...(heir ? [env.DB.prepare("UPDATE play_productions SET user_id = ?2 WHERE id = ?1").bind(p.id, heir.user_id)] : []),
    env.DB.prepare("DELETE FROM play_takes WHERE production_id = ?1 AND user_id = ?2").bind(...mine),
    env.DB.prepare("DELETE FROM play_parts WHERE production_id = ?1 AND user_id = ?2").bind(...mine),
    env.DB.prepare("DELETE FROM play_invites WHERE production_id = ?1 AND user_id = ?2").bind(...mine),
    env.DB.prepare("DELETE FROM play_consents WHERE production_id = ?1 AND user_id = ?2").bind(...mine),
    env.DB.prepare("DELETE FROM play_members WHERE production_id = ?1 AND user_id = ?2").bind(...mine),
    touch(env, p.id, now),
  ]);
  return new Response(null, { status: 204 });
}

/* ---- Invites ---- */

async function createInvite(auth, request, env, p, now) {
  if (p.user_id !== auth.userId) return problem(403, "director_only");
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const days = body.expires_in_days === undefined ? INVITE_DEFAULT_DAYS : Number(body.expires_in_days);
  if (!Number.isInteger(days) || days < 1 || days > INVITE_MAX_DAYS) return problem(400, "bad_request", `expires_in_days is 1 to ${INVITE_MAX_DAYS}`);
  const shut = await newPersonRefusal(env, p);
  if (shut) return shut;
  const token = randomToken(32);
  const id = randomToken(12);
  const expires = now + days * DAY_MS;
  await env.DB.prepare(
    "INSERT INTO play_invites (id, production_id, user_id, token_hash, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
  )
    .bind(id, p.id, auth.userId, await sha256Hex(token), now, expires)
    .run();
  return json({ id, token, expires_at: expires }, 201);
}

async function revokeInvite(auth, env, p, inviteId) {
  if (p.user_id !== auth.userId) return problem(403, "director_only");
  const r = await env.DB.prepare("UPDATE play_invites SET revoked = 1 WHERE id = ?1 AND production_id = ?2").bind(inviteId, p.id).run();
  return r.meta.changes ? new Response(null, { status: 204 }) : problem(404, "not_found");
}

/**
 * The production an invite token opens for `userId`, or null. An unknown,
 * revoked, or expired token, and one whose maker and holder have a block
 * between them either way, all look the same: not found.
 */
async function redeem(env, token, userId, now) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const inv = await env.DB.prepare("SELECT production_id, user_id, expires_at, revoked FROM play_invites WHERE token_hash = ?1")
    .bind(await sha256Hex(token))
    .first();
  if (!inv || inv.revoked || inv.expires_at <= now) return null;
  const { blocked, blockedBy } = await blockSets(env, userId);
  if (blocked.has(inv.user_id) || blockedBy.has(inv.user_id)) return null;
  return production(env, inv.production_id);
}

/** POST /v1/plays/invites/view { token }: the cast sheet, for deciding which part to take. */
async function viewInvite(auth, request, env, now) {
  if (await limited(env.PLAY_JOIN_LIMITER, auth.userId)) return problem(429, "rate_limited");
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const p = await redeem(env, body.token, auth.userId, now);
  if (!p) return problem(404, "invite_not_found");
  const shut = await newPersonRefusal(env, p);
  if (shut) return shut;
  const rows = await partRows(env, p.id);
  return json({
    id: p.id,
    scriptID: p.script_id,
    scriptRevision: p.script_revision,
    title: p.title,
    ...(p.scene_range ? { range: JSON.parse(p.scene_range) } : {}),
    parts: castParts(p.cast).map(({ id, lineCount }) => ({ id, lineCount, status: statusOf(rows, id, now) })),
    next: next(p.cast, rows, now),
    member: !!(await member(env, p.id, auth.userId)),
  });
}

/** POST /v1/plays/invites/claim { token, part, display_name? }: join and take one part. */
async function claimByInvite(auth, request, env, now) {
  if (await limited(env.PLAY_JOIN_LIMITER, auth.userId)) return problem(429, "rate_limited");
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const p = await redeem(env, body.token, auth.userId, now);
  if (!p) return problem(404, "invite_not_found");
  const shut = await newPersonRefusal(env, p);
  if (shut) return shut;
  const refusal = nameRefusal(body.display_name);
  if (refusal) return problem(422, refusal);
  if (!(await member(env, p.id, auth.userId))) {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM play_members WHERE production_id = ?1").bind(p.id).first();
    if (n.n >= MAX_MEMBERS) return problem(409, "production_full");
    const rows = await partRows(env, p.id);
    const r = claimRefusal(p.cast, rows, body.part, now);
    if (r) return problem(409, r.error, r.detail);
    await env.DB.prepare(
      "INSERT INTO play_members (production_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING",
    )
      .bind(p.id, auth.userId, cleanName(body.display_name), now)
      .run();
  }
  const refused = await claim(env, p, auth.userId, body.part, now);
  return refused || json(await recordFor(env, p, auth.userId, now));
}

/* ---- Takes ---- */

export function parseTakeMeta(raw) {
  let m;
  try {
    m = JSON.parse(raw || "");
  } catch {
    return null;
  }
  if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.lineID !== "string") return null;
  if (m.capture !== undefined && !["direct", "aec", "room"].includes(m.capture)) return null;
  const heard = m.heard === undefined ? {} : m.heard;
  if (!heard || typeof heard !== "object" || Array.isArray(heard) || Object.keys(heard).length > 64) return null;
  for (const [k, v] of Object.entries(heard)) if (k.length > 64 || typeof v !== "string" || v.length > 64) return null;
  const num = (v, lo, hi) => v === undefined || v === null || (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi);
  if (!num(m.loudness, -200, 20) || !num(m.peak, 0, 16) || !num(m.frames, 0, 1e9) || !num(m.sampleRate, 0, 400000)) return null;
  if (!num(m.created, -1e10, 1e10)) return null;
  if (m.file !== undefined && (typeof m.file !== "string" || !/^[A-Za-z0-9._-]{1,100}$/.test(m.file))) return null;
  if (m.seat !== undefined && (typeof m.seat !== "string" || m.seat.length > 64)) return null;
  if (m.cue !== undefined && (typeof m.cue !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(m.cue))) return null;
  return { ...m, heard, capture: m.capture || "direct" };
}

/**
 * A take arriving, from a member or a seat (Decision 082). In order: refusals
 * that need no audio; the header, judged from the take's head against its
 * Content-Length; then the bytes, piped to the director's device (the relay
 * refuses at once when nobody is receiving), and the take's fields written.
 * The director's own take and a performer's replacement are recorded only. Nothing
 * of the audio is kept. `who` is { userId, seatId, sender, direct }: the
 * account the take belongs to, the seat that recorded it, the relay's
 * one-take-at-a-time key, and whether it is recorded without relaying.
 */
export async function receiveTake(env, request, p, takeId, meta, part, who, now, replacing = null) {
  if (!ID.test(takeId)) return problem(400, "bad_request", "take id");
  // A take the bleed check flagged holds the device voice, which never leaves the device (§5 rule 2, §8 rule 3).
  if (meta.bleed === true) return problem(422, "bleed_flagged");
  const held = await heldRefusal(env, p);
  if (held) return held;
  // A take id is used once (§8 rule 5): a second take under it is refused before any audio is read.
  if (await env.DB.prepare("SELECT 1 FROM play_takes WHERE production_id = ?1 AND id = ?2").bind(p.id, takeId).first()) {
    return problem(409, "take_exists");
  }
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM play_takes WHERE production_id = ?1 AND line_id = ?2 AND cue IS ?3")
    .bind(p.id, meta.lineID, meta.cue ?? null)
    .first();
  if (count.n >= MAX_TAKES_PER_LINE) return problem(409, "too_many_takes");

  const take = await checkedTake(request, meta);
  if (take.error) return take.error;
  const { audio } = take;
  const file = meta.file || `${takeId}.${audio.ext}`;
  const fields = { id: takeId, lineID: meta.lineID, part, file, frames: audio.frames, sampleRate: audio.sampleRate, capture: meta.capture, seat: who.seatId };
  if (who.member) fields.member = who.member;
  if (who.credit) fields.credit = who.credit;
  if (who.direct) {
    try {
      await drain(take.stream);
    } catch {
      return problem(400, "bad_request", "the body is not its Content-Length");
    }
  } else {
    const r = await relay(env, p.id, who.sender, fields, take.stream, take.length);
    if (!r.ok) return r;
  }

  const ins = await env.DB.prepare(
    "INSERT INTO play_takes (production_id, id, user_id, seat_id, line_id, part, file, content_type, bytes, frames, sample_rate, " +
      "capture, heard, loudness, peak, created, uploaded_at, chosen, credit, cue) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, 0, ?18, ?19) " +
      "ON CONFLICT DO NOTHING",
  )
    .bind(
      p.id,
      takeId,
      who.userId,
      who.seatId,
      meta.lineID,
      part,
      file,
      audio.type,
      take.length,
      audio.frames,
      audio.sampleRate,
      meta.capture,
      JSON.stringify(meta.heard),
      meta.loudness ?? null,
      meta.peak ?? 0,
      meta.created ?? foundation(now),
      now,
      who.credit || null,
      meta.cue ?? null,
    )
    .run();
  if (!ins.meta.changes) return problem(409, "take_exists");
  // A new take becomes the line's chosen one; the older takes stay (§8 rule 5). A performed cue is never a line's.
  if (meta.cue !== undefined) {
    await touch(env, p.id, now).run();
    const kept = await env.DB.prepare("SELECT * FROM play_takes WHERE production_id = ?1 AND id = ?2").bind(p.id, takeId).first();
    return json({ ...takeOut(p.id, kept), delivered: false }, 201);
  }
  const stmts = [...chooseStatements(env, p.id, meta.lineID, takeId), touch(env, p.id, now)];
  // The take that fills a held part's last line makes it done in the same write (§2.13 rule 6); the holder and the claim's time stay.
  const rows = await partRows(env, p.id);
  const filled = (await chosenLines(env, p.id)).add(meta.lineID);
  if (settled(p.cast, rows, part, filled, now)) stmts.push(setPart(env, p.id, part, "done", rows[part].user_id, rows[part].claimed_at));
  if (replacing) stmts.push(replaceStatement(env, p.id, replacing, takeId, audio.type, now));
  await env.DB.batch(stmts);
  const row = await env.DB.prepare("SELECT * FROM play_takes WHERE production_id = ?1 AND id = ?2").bind(p.id, takeId).first();
  return json({ ...takeOut(p.id, row), delivered: !who.direct }, 201);
}

/** The take's head judged against its declared fields; the stream to pipe on, or the refusal. */
async function checkedTake(request, meta) {
  const take = await takeStream(request);
  if (take.error) return { error: problem(...take.error) };
  const { audio } = take;
  if (meta.sampleRate && meta.sampleRate !== audio.sampleRate) return { error: problem(422, "audio_mismatch", "sampleRate") };
  if (meta.frames !== undefined && Math.abs(meta.frames - audio.frames) > audio.sampleRate * 0.05) {
    return { error: problem(422, "audio_mismatch", "frames") };
  }
  return take;
}

/**
 * A read room's take with no production behind it (an adult table read, T5): judged
 * as every take is, then piped to the room's receiving device under `relayId`. No row
 * is written and nothing is kept (Decision 082).
 */
export async function passThrough(env, request, relayId, takeId, meta, part, who) {
  if (!ID.test(takeId)) return problem(400, "bad_request", "take id");
  if (meta.bleed) return problem(422, "bleed_flagged");
  const take = await checkedTake(request, meta);
  if (take.error) return take.error;
  const { audio } = take;
  const fields = { id: takeId, lineID: meta.lineID, part, file: meta.file || `${takeId}.${audio.ext}`, frames: audio.frames, sampleRate: audio.sampleRate, capture: meta.capture, seat: who.seatId, member: who.member, ...(who.credit ? { credit: who.credit } : {}) };
  const r = await relay(env, relayId, who.sender, fields, take.stream, take.length);
  if (!r.ok) return r;
  return json({ id: takeId, lineID: meta.lineID, part, frames: audio.frames, sampleRate: audio.sampleRate, delivered: true }, 201);
}

/** PUT /v1/plays/productions/:id/takes/:takeId, the audio as the body, the take's fields in `x-take`. */
async function uploadTake(auth, request, env, p, takeId, now) {
  if (await limited(env.PLAY_UPLOAD_LIMITER, auth.userId)) return problem(429, "rate_limited");
  const meta = parseTakeMeta(request.headers.get("x-take"));
  if (!meta) return problem(400, "bad_request", "x-take must be the take's fields as JSON");
  // A performed cue is the Sound part's take on a slot's line, whoever speaks that line (§11.5a).
  const cued = meta.cue !== undefined;
  const lined = partOf(p.cast, meta.lineID);
  if (!lined) return problem(422, "no_such_line");
  const part = cued ? SOUND : lined;
  if (meta.part !== undefined && meta.part !== part) return problem(422, "line_is_another_part", part);
  const director = p.user_id === auth.userId;
  let seatId = null;
  let replacing = null;
  if (cued) {
    // Only the director's device, which makes the mix, sends one: a relayed take would be taken for a line's voice.
    if (!director) return problem(403, "director_only");
  } else if (p.class_id) {
    // A class production's members are its seats (plays-seats.js); an account here is its teacher,
    // whose device records any line (one microphone, §12.3) and may credit it to a seat.
    if (!director) return problem(403, "seats_record_here");
    if (meta.seat !== undefined) {
      if (!(await seatsOf(env, p.class_id)).some((s) => s.id === meta.seat)) return problem(422, "no_such_seat");
      seatId = meta.seat;
    }
  } else {
    // A published line's performer may replace their take (P12); otherwise only the part's holder uploads, held or done.
    replacing = await publishedLine(env, p.id, meta.lineID);
    if (replacing) {
      const refusal = await replaceRefusal(env, p, replacing, auth.userId);
      if (refusal) return refusal;
    } else if (!isHolder(await partRows(env, p.id), part, auth.userId, now)) return problem(403, "not_your_claim");
  }
  // No CC0 consent here (Decision 072): a take reaches only this production's
  // director. The consent is asked before publishing, which goes beyond them.
  // A replacement goes to archive.org from the performer's device (archive/files), not to the director.
  const who = { userId: auth.userId, seatId, sender: `user:${auth.userId}`, direct: director || !!replacing };
  // A director who recorded a part for someone with no account names them: the line waits for that person's consent (§12.11).
  if (director && (!p.class_id || cued) && !replacing && meta.credit !== undefined) {
    const bad = nameRefusal(meta.credit);
    if (bad) return problem(422, bad);
    who.credit = cleanName(meta.credit);
  }
  return receiveTake(env, request, p, takeId, meta, part, who, now, replacing);
}

/* ---- Replacing or removing a published take (P12) ---- */

/** The line's file on a published item, with whose take it is; null before publishing. */
const publishedLine = (env, pid, lineID) =>
  env.DB.prepare(
    "SELECT f.*, t.user_id FROM play_archive_files f JOIN play_archive_jobs j ON j.production_id = f.production_id " +
      "LEFT JOIN play_takes t ON t.production_id = f.production_id AND t.id = f.take_id WHERE f.production_id = ?1 AND f.line_id = ?2 AND j.status = 'published'",
  )
    .bind(pid, lineID)
    .first();

/** Only the line's own performer replaces it, at the current consent, and not a line the director removed. */
async function replaceRefusal(env, p, f, userId) {
  if (f.user_id !== userId) return problem(403, "not_your_take");
  // The director's removal stands, and so does the owner's after a report (worker/ops/reports.json).
  if (f.removed_by === "director" || f.removed_by === "owner") return problem(409, "removed_by_director");
  const agreed = await env.DB.prepare("SELECT version FROM play_consents WHERE production_id = ?1 AND user_id = ?2 AND version = ?3")
    .bind(p.id, userId, CONSENT_VERSION)
    .first();
  if (!agreed || !consentApproved(agreed.version)) return problem(409, "consent_missing", [userId]);
  return null;
}

/** The new take goes out under the line's name; a name in another format is deleted first. */
const replaceStatement = (env, pid, f, takeId, contentType, now) => {
  const name = fileName(f.seq, f.part, extOf(contentType));
  return env.DB.prepare(
    "UPDATE play_archive_files SET stale_name = CASE WHEN state IN ('sent', 'failed') AND name <> ?4 THEN name ELSE stale_name END, " +
      "take_id = ?3, name = ?4, state = 'pending', removed_by = NULL, reason = NULL, updated_at = ?5 WHERE production_id = ?1 AND line_id = ?2",
  ).bind(pid, f.line_id, takeId, name, now);
};

/** POST /productions/:id/archive/lines/:lineId/remove { reason? }: the line's file leaves the item. */
async function removePublished(auth, request, env, p, lineId, now) {
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const reason = body.reason === undefined ? "withdrawn" : body.reason;
  if (!REMOVE_REASONS.includes(reason)) return problem(400, "bad_request", `reason is one of ${REMOVE_REASONS.join(", ")}`);
  const f = await publishedLine(env, p.id, lineId);
  if (!f) return problem(404, "not_published");
  const performer = f.user_id === auth.userId;
  if (!performer && p.user_id !== auth.userId) return problem(403, "not_your_take");
  if (f.state !== "removed" && f.state !== "remove") {
    await env.DB.prepare(
      "UPDATE play_archive_files SET state = 'remove', removed_by = ?3, reason = ?4, updated_at = ?5 WHERE production_id = ?1 AND line_id = ?2",
    )
      .bind(p.id, lineId, performer ? "performer" : "director", reason, now)
      .run();
  }
  return json({ line_id: lineId, state: f.state === "removed" ? "removed" : "remove" }, 202);
}

export const chooseStatements = (env, pid, lineID, takeId) => [
  env.DB.prepare("UPDATE play_takes SET chosen = 0 WHERE production_id = ?1 AND line_id = ?2 AND chosen = 1").bind(pid, lineID),
  env.DB.prepare("UPDATE play_takes SET chosen = 1 WHERE production_id = ?1 AND id = ?2").bind(pid, takeId),
];

async function chooseTake(auth, request, env, p, now) {
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const t = await env.DB.prepare("SELECT line_id, part FROM play_takes WHERE production_id = ?1 AND id = ?2 AND cue IS NULL").bind(p.id, body.take_id).first();
  if (!t) return problem(404, "no_such_take");
  if (!isHolder(await partRows(env, p.id), t.part, auth.userId, now)) return problem(403, "not_your_claim");
  await env.DB.batch([...chooseStatements(env, p.id, t.line_id, body.take_id), touch(env, p.id, now)]);
  return json(await recordFor(env, p, auth.userId, now));
}

/* ---- Consent and publishing ---- */

async function consent(auth, request, env, p, now) {
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  if (body.version !== CONSENT_VERSION) return problem(409, "consent_version_mismatch", CONSENT_VERSION);
  await env.DB.prepare(
    "INSERT INTO play_consents (user_id, production_id, version, consented_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING",
  )
    .bind(auth.userId, p.id, CONSENT_VERSION, now)
    .run();
  return new Response(null, { status: 204 });
}

/** A class production is whole when every speaking line has a chosen take; sound and directions may stay silent (C6). */
function classIncomplete(cast, chosen) {
  const missing = cast.filter(([id, part]) => isSpeaking(part) && !chosen.has(id)).map(([id]) => id);
  return missing.length ? { lines_missing: missing.slice(0, 50) } : null;
}

/**
 * A class production goes to archive.org only for a class marked 13 and over,
 * under its teacher's own name (Decision 082): the item's every line is
 * credited to the teacher's chosen name, and the teacher's own CC0 consent at
 * the current version is the one the publish needs, with the teacher's two
 * confirmations (Decision 084). An under-13 class never publishes; its teacher
 * exports a file.
 */
async function classPublishRefusal(body, env, p) {
  const c = await env.DB.prepare("SELECT under13 FROM play_classes WHERE id = ?1").bind(p.class_id).first();
  if (!c || c.under13) return problem(403, "under_13_never_published");
  // Owner, 2026-11-21: the teacher confirms every performer agreed, and that the school holds a media
  // release for each performer under 18 (Decision 084). The teacher's own CC0 consent is still asked below.
  if (body.performers_agreed !== true || body.media_release !== true) return problem(422, "confirmations_required");
  if (body.credit_name !== undefined) {
    const refusal = nameRefusal(body.credit_name);
    if (refusal) return problem(422, refusal);
    await env.DB.prepare("UPDATE play_members SET display_name = ?3 WHERE production_id = ?1 AND user_id = ?2")
      .bind(p.id, p.user_id, cleanName(body.credit_name))
      .run();
  }
  const m = await member(env, p.id, p.user_id);
  if (!m || !m.display_name) return problem(422, "credit_name_required");
  return null;
}

/** POST /v1/plays/productions/:id/publish: queues the archive.org upload; the cron sends it. A failed job is queued again. */
async function publish(auth, request, env, p, now) {
  if (p.user_id !== auth.userId) return problem(403, "director_only");
  if (!iaConfigured(env)) return problem(503, "publishing_unavailable");
  const job = await env.DB.prepare("SELECT status, take_ids, created_at FROM play_archive_jobs WHERE production_id = ?1").bind(p.id).first();
  if (job && job.status !== "failed") return json({ status: job.status, take_ids: JSON.parse(job.take_ids), created_at: job.created_at });
  if (!isPublishable(madeFrom(p))) return problem(422, "script_not_publishable");
  // An older app sends no body; its play publishes as voices alone (§11.5a).
  const { body, error } = await readJson(request, MAX_SOUND_BYTES + 8 * 1024);
  if (error) return error;
  let confirmed = null;
  if (p.class_id) {
    const refusal = await classPublishRefusal(body, env, p);
    if (refusal) return refusal;
    confirmed = now;
  }
  const left = p.class_id
    ? classIncomplete(p.cast, await chosenLines(env, p.id))
    : incomplete(p.cast, await partRows(env, p.id), await chosenLines(env, p.id), now);
  if (left) return problem(409, "incomplete", left);
  const { results: chosen } = await env.DB.prepare("SELECT id, user_id, credit FROM play_takes WHERE production_id = ?1 AND chosen = 1 ORDER BY line_id")
    .bind(p.id)
    .all();
  const { results: cueTakes } = await env.DB.prepare(
    "SELECT id, user_id, credit, line_id, content_type, frames, sample_rate, loudness, peak FROM play_takes WHERE production_id = ?1 AND cue IS NOT NULL",
  )
    .bind(p.id)
    .all();
  const read = readSound(body.sound, body.cues, p.cast, new Set(cueTakes.map((t) => t.id)));
  if (read.refusal) return read.refusal;
  const played = cueTakes.filter((t) => read.takes?.includes(t.id));
  if (read.sound) {
    const seq = new Map(p.cast.map(([id], i) => [id, i + 1]));
    read.sound.performed = played.map((t) => ({
      take: t.id, line: t.line_id, file: cueFileName(seq.get(t.line_id) || 0, t.id, extOf(t.content_type)),
      frames: t.frames, sample_rate: t.sample_rate, loudness: t.loudness, peak: t.peak,
    }));
  }
  const { results: reported } = await env.DB.prepare(
    "SELECT take_id FROM play_reports WHERE production_id = ?1 AND status = 'open' AND take_id IS NOT NULL " +
      // What the owner took down after a report does not go out again.
      "UNION SELECT take_id FROM play_archive_files WHERE production_id = ?1 AND removed_by = 'owner'",
  )
    .bind(p.id)
    .all();
  const flagged = new Set(reported.map((r) => r.take_id));
  // Every person who is heard consents: the voices, and whoever performed a cue the mix plays (§11.5a).
  const heard = [...chosen, ...played];
  const held = heard.filter((t) => flagged.has(t.id)).map((t) => t.id);
  if (held.length) return problem(409, "reported_take", held);
  const performers = [...new Set(heard.filter((t) => !t.credit).map((t) => t.user_id))];
  const { results: agreed } = await env.DB.prepare("SELECT user_id, version FROM play_consents WHERE production_id = ?1 AND version = ?2")
    .bind(p.id, CONSENT_VERSION)
    .all();
  const ok = new Set(agreed.filter((r) => consentApproved(r.version)).map((r) => r.user_id));
  const missing = performers.filter((u) => !ok.has(u));
  // A maker with no account has not consented and cannot here: their lines wait until they do (§12.11).
  const credits = creditedMakers(heard.filter((t) => t.credit)).map((c) => c.name);
  if (missing.length || credits.length) return json({ error: "consent_missing", detail: missing, ...(credits.length ? { credits } : {}) }, 409);
  const takeIds = chosen.map((t) => t.id);
  // Again after a failure: the lines already on the item stay sent (plays-archive.js seedFiles).
  await env.DB.prepare(
    "INSERT INTO play_archive_jobs (production_id, user_id, status, take_ids, created_at, updated_at, performers_agreed_at, media_release_at, sound) VALUES (?1, ?2, 'queued', ?3, ?4, ?4, ?5, ?5, ?6) " +
      "ON CONFLICT (production_id) DO UPDATE SET status = 'queued', take_ids = excluded.take_ids, reason = NULL, attempts = 0, next_attempt_at = 0, updated_at = excluded.updated_at, " +
      "performers_agreed_at = excluded.performers_agreed_at, media_release_at = excluded.media_release_at, sound = excluded.sound, sound_sent = 0",
  )
    .bind(p.id, auth.userId, JSON.stringify(takeIds), now, confirmed, read.sound ? JSON.stringify(read.sound) : null)
    .run();
  return json({ status: "queued", take_ids: takeIds, created_at: job ? job.created_at : now }, job ? 200 : 201);
}

/* ---- Reports and blocks (App Store guideline 1.2) ---- */

async function report(auth, request, env, now) {
  const { body, error } = await readJson(request, 8 * 1024);
  if (error) return error;
  if (typeof body.production_id !== "string" || !(await member(env, body.production_id, auth.userId))) {
    return problem(404, "not_found");
  }
  const script = body.script === true;
  const reasons = script ? SCRIPT_REPORT_REASONS : REPORT_REASONS;
  if (!reasons.includes(body.reason)) return problem(400, "bad_request", `reason is one of ${reasons.join(", ")}`);
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > 500 || /[\u0000-\u0009\u000b-\u001f]/.test(note)) return problem(400, "bad_request", "note");
  let target;
  let takeId = null;
  if (script && body.take_id === undefined && body.user_id === undefined) {
    // Its production is hidden from this person, and no new person comes in, until the owner answers (plays-own.js).
    target = await reportedScriptOwner(env, body.production_id);
    if (!target || target === auth.userId) return problem(404, "no_script");
  } else if (script) return problem(400, "bad_request", "report a take_id, a user_id, or the script");
  else if (typeof body.take_id === "string" && body.user_id === undefined) {
    const t = await env.DB.prepare("SELECT user_id FROM play_takes WHERE production_id = ?1 AND id = ?2").bind(body.production_id, body.take_id).first();
    if (!t) return problem(404, "no_such_take");
    target = t.user_id;
    takeId = body.take_id;
  } else if (typeof body.user_id === "string" && body.take_id === undefined) {
    if (body.user_id === auth.userId || !(await member(env, body.production_id, body.user_id))) return problem(404, "no_such_member");
    target = body.user_id;
  } else return problem(400, "bad_request", "report a take_id, a user_id, or the script");
  // The same report again is the first one (a double tap); a person's day of reports has a ceiling.
  const same = await env.DB.prepare(
    "SELECT id FROM play_reports WHERE user_id = ?1 AND production_id = ?2 AND target_user_id = ?3 AND take_id IS ?4 AND reason = ?5 AND script = ?6 AND status = 'open'",
  )
    .bind(auth.userId, body.production_id, target, takeId, body.reason, script ? 1 : 0)
    .first();
  if (same) return json({ id: same.id }, 200);
  const today = await env.DB.prepare("SELECT COUNT(*) AS n FROM play_reports WHERE user_id = ?1 AND created_at > ?2").bind(auth.userId, now - DAY_MS).first();
  if (today.n >= REPORTS_PER_DAY) return problem(429, "report_limit");
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO play_reports (id, user_id, production_id, target_user_id, take_id, reason, note, created_at, script) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
  )
    .bind(id, auth.userId, body.production_id, target, takeId, body.reason, note, now, script ? 1 : 0)
    .run();
  return json({ id }, 201);
}

async function block(auth, request, env, now) {
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  if (typeof body.user_id !== "string" || body.user_id === auth.userId) return problem(400, "bad_request", "user_id");
  // Answers the same whether or not the account exists, so a block cannot probe for one.
  await env.DB.prepare(
    "INSERT INTO play_blocks (user_id, blocked_id, created_at) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?2) ON CONFLICT DO NOTHING",
  )
    .bind(auth.userId, body.user_id, now)
    .run();
  return new Response(null, { status: 204 });
}

/* ---- Teacher classes (Decision 059) ---- */

export function classCode(bytes) {
  return [...bytes].map((b) => CODE_ALPHABET[b % 32]).join("");
}

export const normalizeClassCode = (raw) =>
  typeof raw === "string" ? raw.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1") : "";

async function createClass(auth, request, env, now) {
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const name = cleanName(body.name);
  if (!name) return problem(400, "bad_request", "name");
  const refusal = nameRefusal(name);
  if (refusal) return problem(422, refusal);
  if (body.under13 !== undefined && typeof body.under13 !== "boolean") return problem(400, "bad_request", "under13 is true or false");
  if (body.access !== undefined && !ACCESS.includes(body.access)) return problem(400, "bad_request", `access is one of ${ACCESS.join(", ")}`);
  if (body.under13 && body.access === "name") return problem(422, "seat_cards_required");
  // A 1.3 client asks for "card"; a 1.2 client sends nothing and gets the way in it can show (§12.4).
  const access = body.under13 ? "card" : body.access || "name";
  const id = crypto.randomUUID();
  // Decision 084: every class ends with its school year unless its teacher changes the date.
  const endsOn = schoolYearEnd(now);
  for (let attempt = 0; attempt < 3; attempt++) {
    const bytes = new Uint8Array(CLASS_CODE_LENGTH);
    crypto.getRandomValues(bytes);
    const code = classCode(bytes);
    const r = await env.DB.prepare(
      "INSERT INTO play_classes (id, user_id, name, code, under13, created_at, ends_on, touched_at, access) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?6, ?8) ON CONFLICT (code) DO NOTHING",
    )
      .bind(id, auth.userId, name, code, body.under13 ? 1 : 0, now, endsOn, access)
      .run();
    if (r.meta.changes) return json({ id, name, code, under13: !!body.under13, access, school_consent: false, ends_on: endsOn, deletes_on: null }, 201);
  }
  return problem(503, "try_again");
}

/** POST /v1/plays/classes/:id/rotate-code: a new code; the old one stops opening the class (WK-01). Held seats keep their keys; a closed card door opens. */
async function rotateClassCode(auth, env, classId) {
  const c = await env.DB.prepare("SELECT user_id FROM play_classes WHERE id = ?1").bind(classId).first();
  if (!c) return problem(404, "class_not_found");
  if (c.user_id !== auth.userId) return problem(403, "teacher_only");
  for (let attempt = 0; attempt < 3; attempt++) {
    const bytes = new Uint8Array(CLASS_CODE_LENGTH);
    crypto.getRandomValues(bytes);
    const code = classCode(bytes);
    const r = await env.DB.prepare(
      "UPDATE play_classes SET code = ?2, pin_window_fails = 0, pin_day_fails = 0 WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM play_classes WHERE code = ?2)",
    )
      .bind(classId, code)
      .run();
    if (r.meta.changes) return json({ id: classId, code });
  }
  return problem(503, "try_again");
}

async function joinClass(auth, request, env, now) {
  const ip = clientAddress(request);
  const locked = await guessLocked(env, "class", ip, now);
  if (locked) return locked;
  if (await limited(env.PLAY_JOIN_LIMITER, auth.userId)) return problem(429, "rate_limited");
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const c = await env.DB.prepare(
    "SELECT c.id, c.user_id, c.name, c.under13, s.class_id AS consent FROM play_classes c " +
      "LEFT JOIN play_school_consents s ON s.class_id = c.id WHERE c.code = ?1",
  )
    .bind(normalizeClassCode(body.code))
    .first();
  if (!c) {
    await noteGuess(env, "class", ip, now);
    return problem(404, "class_not_found");
  }
  if (c.user_id === auth.userId) return problem(409, "you_teach_this_class");
  // Decision 059: under 13, only with the school's consent on record.
  if (c.under13 && !c.consent) return problem(403, "school_consent_required");
  const refusal = nameRefusal(body.display_name);
  if (refusal) return problem(422, refusal);
  await env.DB.prepare(
    "INSERT INTO play_class_members (class_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING",
  )
    .bind(c.id, auth.userId, cleanName(body.display_name), now)
    .run();
  return json({ id: c.id, name: c.name, under13: !!c.under13 });
}

async function schoolConsent(auth, request, env, classId, now) {
  const c = await env.DB.prepare("SELECT user_id FROM play_classes WHERE id = ?1").bind(classId).first();
  if (!c) return problem(404, "class_not_found");
  if (c.user_id !== auth.userId) return problem(403, "teacher_only");
  // The record is a placeholder for the privacy policy that covers school
  // consent (Decision 059); until the owner names its version, none is taken.
  if (!env.SCHOOL_CONSENT_POLICY) return problem(503, "pending_owner_policy");
  const { body, error } = await readJson(request, 4 * 1024);
  if (error) return error;
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (reference.length > 120 || /[\u0000-\u001f]/.test(reference)) return problem(400, "bad_request", "reference");
  // FTC COPPA FAQ N.3: the school or district decides; the teacher records which authorization (Decision 084).
  if (!reference) return problem(422, "reference_required");
  await env.DB.prepare(
    "INSERT INTO play_school_consents (class_id, user_id, policy_version, reference, recorded_at) VALUES (?1, ?2, ?3, ?4, ?5) " +
      "ON CONFLICT (class_id) DO UPDATE SET user_id = excluded.user_id, policy_version = excluded.policy_version, reference = excluded.reference, recorded_at = excluded.recorded_at",
  )
    .bind(classId, auth.userId, env.SCHOOL_CONSENT_POLICY, reference, now)
    .run();
  return json({ class_id: classId, policy_version: env.SCHOOL_CONSENT_POLICY, recorded_at: now }, 201);
}

async function getClass(auth, env, classId, now) {
  const c = await env.DB.prepare(
    "SELECT c.*, s.policy_version FROM play_classes c LEFT JOIN play_school_consents s ON s.class_id = c.id WHERE c.id = ?1",
  )
    .bind(classId)
    .first();
  if (!c) return problem(404, "class_not_found");
  if (c.user_id === auth.userId) {
    await touchClass(env, classId, now);
    const { results } = await env.DB.prepare(
      "SELECT user_id, display_name, joined_at FROM play_class_members WHERE class_id = ?1 ORDER BY joined_at",
    )
      .bind(classId)
      .all();
    return json({ id: c.id, name: c.name, code: c.code, under13: !!c.under13, access: c.access, pin_locked: c.access === "card" && pinLock(c, now) > 0, school_consent: !!c.policy_version, ends_on: c.ends_on, deletes_on: null, members: results, seats: await rosterFor(env, classId) });
  }
  const m = await env.DB.prepare("SELECT 1 FROM play_class_members WHERE class_id = ?1 AND user_id = ?2").bind(classId, auth.userId).first();
  if (!m) return problem(404, "class_not_found");
  return json({ id: c.id, name: c.name, under13: !!c.under13 });
}

async function listClasses(auth, env, now) {
  const [t, m] = await env.DB.batch([
    env.DB.prepare("SELECT c.id, c.name, c.code, c.under13, c.access, c.ends_on, c.notice_at, s.policy_version FROM play_classes c LEFT JOIN play_school_consents s ON s.class_id = c.id WHERE c.user_id = ?1 ORDER BY c.created_at").bind(auth.userId),
    env.DB.prepare(
      "SELECT c.id, c.name, c.under13 FROM play_class_members m JOIN play_classes c ON c.id = m.class_id WHERE m.user_id = ?1 ORDER BY m.joined_at",
    ).bind(auth.userId),
  ]);
  const flag = (r) => ({ ...r, under13: !!r.under13 });
  const taught = ({ policy_version, notice_at, ...r }) => ({ ...flag(r), school_consent: !!policy_version, deletes_on: deletesOn(notice_at) || endsDeletion(r.ends_on, now) });
  return json({ teaching: t.results.map(taught), member_of: m.results.map(flag) });
}

async function removeClassMember(auth, env, classId, userId) {
  const c = await env.DB.prepare("SELECT user_id FROM play_classes WHERE id = ?1").bind(classId).first();
  if (!c || (c.user_id !== auth.userId && userId !== auth.userId)) return problem(404, "class_not_found");
  await env.DB.prepare("DELETE FROM play_class_members WHERE class_id = ?1 AND user_id = ?2").bind(classId, userId).run();
  return new Response(null, { status: 204 });
}

/* ---- Routing ---- */

/**
 * Whether the director's (the teacher's) app is open to receive a take now, and the name to show a
 * sender ("sends when Ms. Ortiz is in Ear Drama"). Read from the relay's memory; nothing is written
 * and nothing waits here (Decision 082, PLAYS-DESIGN §12.11).
 */
export async function receiverOf(env, p) {
  const m = await member(env, p.id, p.user_id);
  return { receiving: await receiving(env, p.id), name: (m && m.display_name) || null };
}

/** Every /v1/plays route; the caller is already signed in (index.js). */
export async function handlePlays(url, request, env, auth) {
  let seg;
  try {
    seg = url.pathname.slice("/v1/plays".length).split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return problem(400, "bad_request", "path");
  }
  const m = request.method;
  const now = Date.now();
  const [a, b, c, d, e] = seg;

  if (a === "consent" && !b && m === "GET") return json({ version: CONSENT_VERSION, text: CONSENT_TEXT, uploads: !!env.TAKE_RELAY, publishes: iaConfigured(env) });
  if (a === "invites" && b === "view" && !c && m === "POST") return viewInvite(auth, request, env, now);
  if (a === "invites" && b === "claim" && !c && m === "POST") return claimByInvite(auth, request, env, now);
  if (a === "reports" && !b && m === "POST") return report(auth, request, env, now);
  if (a === "blocks" && !b && m === "POST") return block(auth, request, env, now);
  if (a === "blocks" && !b && m === "GET") {
    const { results } = await env.DB.prepare("SELECT blocked_id FROM play_blocks WHERE user_id = ?1").bind(auth.userId).all();
    return json({ blocked: results.map((r) => r.blocked_id) });
  }
  if (a === "blocks" && b && !c && m === "DELETE") {
    await env.DB.prepare("DELETE FROM play_blocks WHERE user_id = ?1 AND blocked_id = ?2").bind(auth.userId, b).run();
    return new Response(null, { status: 204 });
  }

  if (a === "classes") {
    if (!b && m === "POST") return createClass(auth, request, env, now);
    if (!b && m === "GET") return listClasses(auth, env, now);
    if (b === "join" && !c && m === "POST") return joinClass(auth, request, env, now);
    if (b && !c && m === "GET") return getClass(auth, env, b, now);
    if (b && b !== "join" && !c && m === "DELETE") return deleteClassRoute(auth, env, b);
    if (b && b !== "join" && !c && m === "PATCH") return (await setAccess(auth, request.clone(), env, b)) || setEndDate(auth, request, env, b, now);
    if (b && b !== "join" && c === "rotate-code" && !d && m === "POST") return rotateClassCode(auth, env, b);
    if (b && c === "export" && !d && m === "GET") return exportClass(auth, env, b, now);
    if (b && c === "school-consent" && !d && m === "POST") return schoolConsent(auth, request, env, b, now);
    if (b && c === "members" && d && !e && m === "DELETE") return removeClassMember(auth, env, b, d);
    return (await classHandlers(auth, request, env, seg, now)) || problem(404, "not_found");
  }

  if (a !== "productions") return problem(404, "not_found");
  if (!b && m === "POST") return createProduction(auth, request, env, now);
  if (!b && m === "GET") return listProductions(auth, env);

  // Everything below is a member's. Not a member and no such production look the same.
  const p = await production(env, b);
  if (!p || !(await member(env, p.id, auth.userId)) || (await hiddenFromReporter(env, p, auth.userId))) return problem(404, "not_found");
  if (!c && m === "GET") return json(await recordFor(env, p, auth.userId, now));
  if (!c && m === "DELETE") return deleteProductionRoute(auth, env, p);
  if (c === "leave" && !d && m === "POST") return leaveProduction(auth, env, p, now);
  if (c === "script" && !d && m === "GET") return sendScript(request, env, p);
  if (c === "script" && !d && m === "PUT") return putScript(auth, request, env, p, now);
  if (c === "invites" && !d && m === "POST") return createInvite(auth, request, env, p, now);
  if (c === "invites" && d && !e && m === "DELETE") return revokeInvite(auth, env, p, d);
  if (c === "claim" && !d && m === "POST") return claimAsMember(auth, request, env, p, now);
  if (c === "parts" && d && e && m === "POST" && seg.length === 5) return partAction(auth, env, p, d, e, now);
  if (c === "receiver" && !d && m === "GET") return json(await receiverOf(env, p));
  if (c === "takes" && d === "inbox" && !e && m === "GET") return p.user_id === auth.userId ? pickup(env, p.id) : problem(403, "director_only");
  if (c === "takes" && d && !e && m === "PUT") return uploadTake(auth, request, env, p, d, now);
  if (c === "takes" && d && e === "review" && seg.length === 5 && m === "POST") return review(auth, request, env, p, d, now);
  if (c === "assignments" && !d && m === "PUT") return putAssignments(auth, request, env, p, now);
  if (c === "chosen" && !d && m === "POST") return chooseTake(auth, request, env, p, now);
  if (c === "consent" && !d && m === "POST") return consent(auth, request, env, p, now);
  if (c === "publish" && !d && m === "POST") return publish(auth, request, env, p, now);
  if (c === "archive" && d === "files" && e && seg.length === 5 && m === "PUT") return sendFile(env, request, p, e, auth.userId, now);
  if (c === "archive" && d === "lines" && e && seg[5] === "remove" && seg.length === 6 && m === "POST") return removePublished(auth, request, env, p, e, now);
  return problem(404, "not_found");
}

/* ---- Account deletion and the sweep ---- */

/**
 * The row a submitted production's deleted people become. It has no identity
 * or session, so no one can sign in as it and nobody gains rights through it.
 */
export const DELETED_PERSON = "deleted-account";

/**
 * Before an account's rows go (account.js). A submitted production (it has an
 * archive job) survives any member's deletion (owner, 2026-10-29: "Account
 * deletion should definitely not remove their recordings from already
 * submitted works"): the person's takes, parts, directorship and job move to
 * DELETED_PERSON, their member row goes so no name is credited, and a published
 * item's credits are queued to be rewritten. Directorship passes to no one.
 * Every other production of theirs with anyone else in it passes to the member
 * who joined first; one nobody else is in goes with them. No take audio is
 * on Cloudflare to delete (Decision 082). Returns the statements, in order, for
 * account.js to run in the one batch that deletes the person: a failure part
 * way moves nothing (audit WK-15).
 */
export async function playsBeforeDeletion(env, userId) {
  const submitted = "SELECT production_id FROM play_archive_jobs";
  return [
    env.DB.prepare("INSERT OR IGNORE INTO users (id, created_at) VALUES (?2, 0)").bind(userId, DELETED_PERSON),
    env.DB.prepare(
      "UPDATE play_archive_jobs SET credits = NULL WHERE status = 'published' AND production_id IN (SELECT production_id FROM play_takes WHERE user_id = ?1)",
    ).bind(userId),
    env.DB.prepare(`UPDATE play_takes SET user_id = ?2 WHERE user_id = ?1 AND production_id IN (${submitted})`).bind(userId, DELETED_PERSON),
    env.DB.prepare(`UPDATE play_parts SET user_id = ?2 WHERE user_id = ?1 AND production_id IN (${submitted})`).bind(userId, DELETED_PERSON),
    env.DB.prepare(`UPDATE play_productions SET user_id = ?2 WHERE user_id = ?1 AND id IN (${submitted})`).bind(userId, DELETED_PERSON),
    env.DB.prepare("UPDATE play_archive_jobs SET user_id = ?2 WHERE user_id = ?1").bind(userId, DELETED_PERSON),
    // A class's production cascades with the class: a submitted one is detached first, so it stays published.
    env.DB.prepare(`UPDATE play_productions SET class_id = NULL WHERE id IN (${submitted}) AND class_id IN (SELECT id FROM play_classes WHERE user_id = ?1)`).bind(userId),
    env.DB.prepare(
      "UPDATE play_productions SET user_id = (SELECT m.user_id FROM play_members m WHERE m.production_id = play_productions.id AND m.user_id <> ?1 ORDER BY m.joined_at, m.user_id LIMIT 1) " +
        "WHERE user_id = ?1 AND EXISTS (SELECT 1 FROM play_members m WHERE m.production_id = play_productions.id AND m.user_id <> ?1)",
    ).bind(userId),
  ];
}

/** The hourly sweep: lapsed claims reopen, expired invites go. */
export async function sweepPlays(env, now = Date.now()) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM play_parts WHERE status = 'recording' AND claimed_at < ?1").bind(now - CLAIM_TTL_MS),
    // An expired invite answers 410 for a month, then is forgotten (404).
    env.DB.prepare("DELETE FROM play_invites WHERE expires_at < ?1").bind(now - EXPIRED_INVITE_KEPT_MS),
  ]);
  await sweepGuesses(env, now);
}
