/**
 * eardrama-api: optional accounts and sync for Ear Drama (Decision 057).
 *
 * Ported from Archive Watch's worker/: one free Worker with D1, routes as
 * sibling modules called from one fetch(), Cloudflare rate-limit bindings
 * that store nothing, and a cron sweep that makes a deletion promise true.
 * What is new here is sign-in verified at the Worker: Archive Watch syncs on
 * each person's own cloud and its Worker has no accounts. docs/WORKER.md is
 * the contract.
 *
 * Every route lives under /v1. Listen Together rooms (M6, rooms.js over the
 * pure room-protocol.js) need no account. Shared plays (M8, plays.js over the
 * pure plays-relay.js) need one for every route.
 */

import { authenticate, handleRefresh, handleSignIn, handleSignOut, sweepSessions, testAuthRefused } from "./auth.js";
import { handleRead, handleUpload } from "./sync.js";
import { handleAccount, handleDelete } from "./account.js";
import { handleRooms, sweepRooms } from "./rooms.js";
import { handlePlays, sweepPlays } from "./plays.js";
import { handleOpen, isOpenRoute } from "./plays-open.js";
import { handleSeat, isSeatRoute } from "./plays-seats.js";
import { handleTakedown, sweepTakedowns } from "./takedown.js";
import { handleReadRooms, sweepReadRooms } from "./read-rooms.js";
import { ARCHIVE_CRON, runArchive } from "./plays-archive.js";
import { handleOperator, isOperatorRoute, sweepRetention } from "./plays-retention.js";
import { clientAddress, corsHeaders, json, limited, originAllowed, problem, withCors } from "./http.js";

export { ReadRoom } from "./read-rooms.js";
export { TakeRelay } from "./take-relay.js";

const isReadRoute = (pathname) => pathname === "/v1/read" || pathname.startsWith("/v1/read/");

async function route(request, env, url) {
  const { pathname } = url;
  const method = request.method;
  const ip = clientAddress(request);

  if (pathname === "/v1/health" && method === "GET") return json({ ok: true });

  const signIn = /^\/v1\/auth\/(apple|google)$/.exec(pathname);
  if ((signIn || pathname === "/v1/auth/refresh") && method === "POST") {
    if (await limited(env.AUTH_LIMITER, ip)) return problem(429, "rate_limited");
    return signIn ? handleSignIn(signIn[1], request, env) : handleRefresh(request, env);
  }

  if (pathname === "/v1/takedown" || pathname.startsWith("/v1/takedown/")) return handleTakedown(url, request, env);

  // A school's deletion request, run by operator.yml with its GitHub OIDC token (Decision 084).
  if (isOperatorRoute(pathname)) return handleOperator(url, request, env);

  // Read rooms (Decision 082): no account to read; limited per member, with READ_IP_LIMITER as their address floor.
  if (isReadRoute(pathname)) return handleReadRooms(url, request, env, ip);

  if (pathname === "/v1/rooms" || pathname.startsWith("/v1/rooms/")) {
    if (await limited(env.ROOM_LIMITER, ip)) return problem(429, "rate_limited");
    return handleRooms(url, request, env, ip);
  }

  // Plays that need no account (owner 2026-10-29): an open invite's read and the finished listing, GETs only.
  if (isOpenRoute(pathname, method)) {
    if (await limited(env.OPEN_READ_LIMITER, ip)) return problem(429, "rate_limited");
    return handleOpen(url, request, env);
  }

  // A class's seats need no account (Decision 082): the seat key, limited per seat in plays-seats.js.
  if (isSeatRoute(pathname)) return handleSeat(url, request, env, ip);

  // Shared plays (M8): an account is required for every other route (Decision 057).
  if (pathname === "/v1/plays" || pathname.startsWith("/v1/plays/")) {
    const auth = await authenticate(request, env);
    if (auth.error) return auth.error;
    if (await limited(env.USER_LIMITER, auth.userId)) return problem(429, "rate_limited");
    return handlePlays(url, request, env, auth);
  }

  const authed = {
    "POST /v1/auth/signout": (a) => handleSignOut(a, env),
    "GET /v1/account": (a) => handleAccount(a, env),
    "DELETE /v1/account": (a) => handleDelete(a, request, env),
    "GET /v1/sync": (a) => handleRead(a, url, env),
    "PUT /v1/sync": (a) => handleUpload(a, request, env),
    "POST /v1/sync/merge": (a) => handleUpload(a, request, env, { merge: true }),
  }[`${method} ${pathname}`];
  if (!authed) return problem(404, "not_found");

  const auth = await authenticate(request, env);
  if (auth.error) return auth.error;
  if (await limited(env.USER_LIMITER, auth.userId)) return problem(429, "rate_limited");
  return authed(auth);
}

export default {
  async scheduled(event, env, ctx) {
    // The five-minute trigger only uploads to archive.org; the hourly one also sweeps.
    if (event.cron === ARCHIVE_CRON) return ctx.waitUntil(runArchive(env));
    ctx.waitUntil(Promise.all([sweepSessions(env), sweepRooms(env), sweepReadRooms(env), sweepPlays(env), sweepTakedowns(env), sweepRetention(env), runArchive(env)]));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    // The local bench's test keys never answer a public host (auth.js testKeys): a deploy that carried them refuses everything.
    if (testAuthRefused(env, url)) return problem(503, "test_auth_refused");
    const origin = request.headers.get("origin");
    if (!originAllowed(origin, env, request)) return problem(403, "origin_not_allowed");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: origin ? corsHeaders(origin) : {} });
    }
    // A class reads together behind one school address, so read rooms have an address floor of their own.
    const floor = isReadRoute(url.pathname) ? env.READ_IP_LIMITER : env.EVERY_IP_LIMITER;
    if (await limited(floor, clientAddress(request))) {
      return withCors(problem(429, "rate_limited"), origin);
    }
    let response;
    try {
      response = await route(request, env, url);
    } catch (e) {
      console.log("worker error", e && e.stack ? e.stack : String(e));
      response = problem(500, "server_error");
    }
    return withCors(response, origin);
  },
};
