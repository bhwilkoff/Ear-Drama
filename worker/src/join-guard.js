/**
 * Code-guess lockout (audit WK-12). A reading-room, Listen Together or class code is 6 characters of a
 * 32-letter alphabet (30 bits); the per-address join limiters allow 20 to 60 tries a minute, so one address
 * could try tens of thousands of codes a day. Each family of codes keeps a count of an address's MISSES in a
 * fixed window; a full window refuses every join from the address, a hit included, so a locked address learns
 * nothing. A miss is only a join that names no room or class. The limit is high enough that a class of 30
 * behind one school address, each mistyping a code once, is not locked out.
 */
import { problem } from "./http.js";
import { sha256Hex } from "./jwt.js";

export const GUESS_WINDOW_MS = 10 * 60 * 1000;
export const GUESS_MAX = 30;

const keyOf = async (kind, ip) => (await sha256Hex(`${kind}|${ip}`)).slice(0, 32);

/** A 429 when `ip` has missed GUESS_MAX codes of `kind` in the window, else null. */
export async function guessLocked(env, kind, ip, now) {
  const row = await env.DB.prepare("SELECT window_start, misses FROM join_guesses WHERE key = ?1").bind(await keyOf(kind, ip)).first();
  if (!row || now - row.window_start >= GUESS_WINDOW_MS || row.misses < GUESS_MAX) return null;
  return problem(429, "join_locked", Math.ceil((row.window_start + GUESS_WINDOW_MS - now) / 1000));
}

/** One miss for `ip`: opens a window or counts in the open one. */
export async function noteGuess(env, kind, ip, now) {
  await env.DB.prepare(
    "INSERT INTO join_guesses (key, window_start, misses) VALUES (?1, ?2, 1) " +
      "ON CONFLICT (key) DO UPDATE SET " +
      "misses = CASE WHEN ?2 - window_start >= ?3 THEN 1 ELSE misses + 1 END, " +
      "window_start = CASE WHEN ?2 - window_start >= ?3 THEN ?2 ELSE window_start END",
  )
    .bind(await keyOf(kind, ip), now, GUESS_WINDOW_MS)
    .run();
}

export const sweepGuesses = (env, now = Date.now()) =>
  env.DB.prepare("DELETE FROM join_guesses WHERE window_start < ?1").bind(now - GUESS_WINDOW_MS).run();
