CREATE TABLE `ai_observation_notes` (
	`run_id` text NOT NULL,
	`observation_id` text NOT NULL,
	`note_id` text NOT NULL,
	`created_by_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `ai_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_observation_notes_uq` ON `ai_observation_notes` (`run_id`,`observation_id`);--> statement-breakpoint
CREATE TABLE `ai_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`key` text NOT NULL,
	`order` integer NOT NULL,
	`project_id` text NOT NULL,
	`design_id` text NOT NULL,
	`base_version_id` text NOT NULL,
	`title` text NOT NULL,
	`rationale` text NOT NULL,
	`expected_effect` text NOT NULL,
	`patch` text NOT NULL,
	`changed_part_ids` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`decided_by_id` text,
	`decided_at` text,
	`decision_note` text,
	`resulting_version_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `ai_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`design_id`) REFERENCES `designs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`base_version_id`) REFERENCES `versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`resulting_version_id`) REFERENCES `versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_proposals_run_key_uq` ON `ai_proposals` (`run_id`,`key`);--> statement-breakpoint
CREATE INDEX `ai_proposals_design_idx` ON `ai_proposals` (`design_id`,`status`);--> statement-breakpoint
CREATE TABLE `ai_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`provider` text DEFAULT 'codex-cli' NOT NULL,
	`model` text NOT NULL,
	`reasoning_effort` text NOT NULL,
	`requested_by_id` text NOT NULL,
	`project_id` text,
	`design_id` text,
	`version_id` text,
	`brief_id` text,
	`parent_run_id` text,
	`locale` text NOT NULL,
	`input` text NOT NULL,
	`context` text,
	`context_images` text DEFAULT '[]' NOT NULL,
	`steps` text DEFAULT '[]' NOT NULL,
	`output` text,
	`dropped` text DEFAULT '[]' NOT NULL,
	`error_code` text,
	`error_message` text,
	`error_retry_at` text,
	`usage` text,
	`attempts` integer DEFAULT 0 NOT NULL,
	`model_ms` integer,
	`created_at` text NOT NULL,
	`started_at` text,
	`finished_at` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`requested_by_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`design_id`) REFERENCES `designs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`version_id`) REFERENCES `versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`brief_id`) REFERENCES `briefs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_runs_project_idx` ON `ai_runs` (`project_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_runs_design_idx` ON `ai_runs` (`design_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_runs_version_idx` ON `ai_runs` (`version_id`);--> statement-breakpoint
CREATE INDEX `ai_runs_brief_idx` ON `ai_runs` (`brief_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_runs_requester_idx` ON `ai_runs` (`requested_by_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_runs_status_idx` ON `ai_runs` (`status`);--> statement-breakpoint
ALTER TABLE `brands` ADD `kind` text DEFAULT 'house' NOT NULL;--> statement-breakpoint
ALTER TABLE `brands` ADD `verified` integer DEFAULT false NOT NULL;