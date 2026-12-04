CREATE TABLE `site_prayers` (
	`id` text PRIMARY KEY NOT NULL,
	`text` text NOT NULL,
	`language` text NOT NULL,
	`posted_at` text NOT NULL,
	`consent_version` text NOT NULL,
	`ip_hash` text NOT NULL,
	`day` text NOT NULL,
	`daily_slot` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `site_prayers_date_idx` ON `site_prayers` (`posted_at`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `site_prayers_daily_idx` ON `site_prayers` (`day`,`ip_hash`,`daily_slot`);