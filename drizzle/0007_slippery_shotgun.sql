CREATE TABLE `prayer_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`handle` text NOT NULL,
	`source_url` text NOT NULL,
	`submitted_at` text NOT NULL,
	`consent_version` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`ip_hash` text NOT NULL,
	`day` text NOT NULL,
	`daily_slot` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `prayer_submissions_review_idx` ON `prayer_submissions` (`status`,`submitted_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `prayer_submissions_daily_idx` ON `prayer_submissions` (`day`,`ip_hash`,`daily_slot`);