-- Version previews are append-only too (security review F4): a view, once attached, cannot be swapped or removed
-- after people reviewed it. Deletes only inside the seed's maintenance transaction.
CREATE TRIGGER `version_previews_no_update` BEFORE UPDATE ON `version_previews`
BEGIN
  SELECT RAISE(ABORT, 'version previews are immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `version_previews_no_delete` BEFORE DELETE ON `version_previews`
WHEN NOT EXISTS (SELECT 1 FROM `maintenance` WHERE `id` = 1 AND `enabled` = 1)
BEGIN
  SELECT RAISE(ABORT, 'version previews are append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `version_previews_no_replace` BEFORE INSERT ON `version_previews`
WHEN EXISTS (SELECT 1 FROM `version_previews` WHERE `version_id` = NEW.`version_id` AND `view` = NEW.`view`)
BEGIN
  SELECT RAISE(ABORT, 'version previews are immutable');
END;
