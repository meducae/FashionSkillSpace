-- Defence in depth for append-only history (QA-004). OWNER: atelier-platform.
-- INSERT OR REPLACE / UPSERT on an existing id removes or rewrites the old row; with recursive_triggers OFF
-- (the SQLite default for any connection that does not set it — CLI, studio tools) the DELETE triggers would not
-- fire. A BEFORE INSERT guard refuses any insert whose id already exists, independent of connection pragmas.
CREATE TRIGGER `versions_no_replace` BEFORE INSERT ON `versions`
WHEN EXISTS (SELECT 1 FROM `versions` WHERE `id` = NEW.`id`)
BEGIN
  SELECT RAISE(ABORT, 'versions are immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `review_decisions_no_replace` BEFORE INSERT ON `review_decisions`
WHEN EXISTS (SELECT 1 FROM `review_decisions` WHERE `id` = NEW.`id`)
BEGIN
  SELECT RAISE(ABORT, 'review decisions are immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `evidence_no_replace` BEFORE INSERT ON `evidence`
WHEN EXISTS (SELECT 1 FROM `evidence` WHERE `id` = NEW.`id`)
BEGIN
  SELECT RAISE(ABORT, 'evidence is immutable');
END;
