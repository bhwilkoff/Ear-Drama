-- WK-12: a code is a guess an address makes. join-guard.js counts the misses
-- of one address on one kind of code in a fixed window and refuses every join
-- from it, a hit included, once the window is full. `key` is the SHA-256 of
-- "kind|address" (no address is stored); rows older than their window are
-- swept hourly.
CREATE TABLE join_guesses (
  key           TEXT PRIMARY KEY,
  window_start  INTEGER NOT NULL,
  misses        INTEGER NOT NULL
);
CREATE INDEX join_guesses_window ON join_guesses (window_start);

-- WK-14: an account made after migration 0010 was created with seen_at NULL
-- until its first authenticated call. The sweep reads COALESCE(seen_at,
-- created_at) already; this makes the column itself true. Idempotent.
UPDATE users SET seen_at = created_at WHERE seen_at IS NULL AND id <> 'deleted-account';
