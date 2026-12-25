-- A published ear drama keeps its sound (PLAYS-DESIGN §11.5a, bible B18).
-- A performed cue is a take of the Sound part on a slot's line: kept beside the
-- line's own takes and never chosen.
ALTER TABLE play_takes ADD COLUMN cue TEXT;
-- The item's sound.json, checked at publish, and whether it has reached archive.org.
ALTER TABLE play_archive_jobs ADD COLUMN sound TEXT;
ALTER TABLE play_archive_jobs ADD COLUMN sound_sent INTEGER NOT NULL DEFAULT 0;
