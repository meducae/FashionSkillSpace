-- Append-only history (architecture §3, §4). OWNER: atelier-platform.
-- versions, review_decisions and evidence can never be UPDATEd. DELETE is refused unless the single
-- maintenance row is enabled — the seed raises it only inside its own reset transaction, so no other
-- connection ever observes it enabled. Integrity does not depend on these triggers alone: versions are
-- hash-chained and re-verified on read.
-- NOTE for future migrations: if drizzle-kit recreates one of these tables (__new_* + DROP + RENAME),
-- re-create its triggers in the same migration. src/server/db/db.test.ts asserts they exist.
INSERT INTO `maintenance` (`id`, `enabled`) VALUES (1, 0);
--> statement-breakpoint
CREATE TRIGGER `versions_no_update` BEFORE UPDATE ON `versions`
BEGIN
  SELECT RAISE(ABORT, 'versions are immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `versions_no_delete` BEFORE DELETE ON `versions`
WHEN NOT EXISTS (SELECT 1 FROM `maintenance` WHERE `id` = 1 AND `enabled` = 1)
BEGIN
  SELECT RAISE(ABORT, 'versions are append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `review_decisions_no_update` BEFORE UPDATE ON `review_decisions`
BEGIN
  SELECT RAISE(ABORT, 'review decisions are immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `review_decisions_no_delete` BEFORE DELETE ON `review_decisions`
WHEN NOT EXISTS (SELECT 1 FROM `maintenance` WHERE `id` = 1 AND `enabled` = 1)
BEGIN
  SELECT RAISE(ABORT, 'review decisions are append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `evidence_no_update` BEFORE UPDATE ON `evidence`
BEGIN
  SELECT RAISE(ABORT, 'evidence is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `evidence_no_delete` BEFORE DELETE ON `evidence`
WHEN NOT EXISTS (SELECT 1 FROM `maintenance` WHERE `id` = 1 AND `enabled` = 1)
BEGIN
  SELECT RAISE(ABORT, 'evidence is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `maintenance_single_row` BEFORE INSERT ON `maintenance`
WHEN (SELECT COUNT(*) FROM `maintenance`) >= 1
BEGIN
  SELECT RAISE(ABORT, 'maintenance has exactly one row');
END;
