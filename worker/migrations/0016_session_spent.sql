-- A spent refresh token is honored once more for REFRESH_GRACE_MS (auth.js): a
-- response lost on a weak connection is retried with the same token, and the
-- retry must not sign the person out of every device (audit WK-09). `spent_at`
-- is when rotation spent the row; it stays NULL for a row revoked by sign-out
-- or by a replay, which get no grace.

ALTER TABLE sessions ADD COLUMN spent_at INTEGER;
