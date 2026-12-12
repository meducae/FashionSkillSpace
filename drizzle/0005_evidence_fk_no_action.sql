PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`role` text NOT NULL,
	`skills` text DEFAULT '[]' NOT NULL,
	`project_id` text,
	`brief_id` text,
	`version_id` text,
	`review_id` text,
	`decision_id` text,
	`submission_id` text,
	`verifier_id` text,
	`verifier_role` text,
	`statement` text DEFAULT '' NOT NULL,
	`criteria_scores` text DEFAULT '[]' NOT NULL,
	`credibility` real NOT NULL,
	`outcome` real NOT NULL,
	`scope` real NOT NULL,
	`source_key` text NOT NULL,
	`is_seed` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`brief_id`) REFERENCES `briefs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`version_id`) REFERENCES `versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decision_id`) REFERENCES `review_decisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submission_id`) REFERENCES `submissions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`verifier_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_evidence`("id", "user_id", "kind", "role", "skills", "project_id", "brief_id", "version_id", "review_id", "decision_id", "submission_id", "verifier_id", "verifier_role", "statement", "criteria_scores", "credibility", "outcome", "scope", "source_key", "is_seed", "created_at") SELECT "id", "user_id", "kind", "role", "skills", "project_id", "brief_id", "version_id", "review_id", "decision_id", "submission_id", "verifier_id", "verifier_role", "statement", "criteria_scores", "credibility", "outcome", "scope", "source_key", "is_seed", "created_at" FROM `evidence`;--> statement-breakpoint
DROP TABLE `evidence`;--> statement-breakpoint
ALTER TABLE `__new_evidence` RENAME TO `evidence`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `evidence_user_idx` ON `evidence` (`user_id`);--> statement-breakpoint
CREATE INDEX `evidence_project_idx` ON `evidence` (`project_id`);--> statement-breakpoint
CREATE INDEX `evidence_version_idx` ON `evidence` (`version_id`);--> statement-breakpoint
CREATE INDEX `evidence_review_idx` ON `evidence` (`review_id`);--> statement-breakpoint
-- Recreating `evidence` dropped its append-only triggers (0001, 0004): restore them in the same migration.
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
CREATE TRIGGER `evidence_no_replace` BEFORE INSERT ON `evidence`
WHEN EXISTS (SELECT 1 FROM `evidence` WHERE `id` = NEW.`id`)
BEGIN
  SELECT RAISE(ABORT, 'evidence is immutable');
END;
