-- Seat cards (docs/PLAYS-DESIGN.md section 12.4, headline H7 of 1.3): a class's
-- way in is "name" (the class code lists the names, as every class made before
-- this) or "card" (the class code and a seat's 4-digit PIN; the code alone lists
-- nothing). A PIN is kept only as SHA-256 of its seat's salt and the digits.
-- The class's wrong-PIN counts live on its row, so a wrong PIN is one write:
-- pin_window_at / pin_window_fails (the current 10-minute window) and
-- pin_day / pin_day_fails (the UTC day number).

ALTER TABLE play_classes ADD COLUMN access TEXT NOT NULL DEFAULT 'name';
ALTER TABLE play_classes ADD COLUMN pin_window_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE play_classes ADD COLUMN pin_window_fails INTEGER NOT NULL DEFAULT 0;
ALTER TABLE play_classes ADD COLUMN pin_day INTEGER NOT NULL DEFAULT 0;
ALTER TABLE play_classes ADD COLUMN pin_day_fails INTEGER NOT NULL DEFAULT 0;

ALTER TABLE play_class_seats ADD COLUMN pin_salt TEXT;
ALTER TABLE play_class_seats ADD COLUMN pin_hash TEXT;

-- An under-13 class is always a Seat cards class (section 12.12 item 11). Its
-- seats have no PIN yet; the teacher's Print seat cards issues them.
UPDATE play_classes SET access = 'card' WHERE under13 = 1;
