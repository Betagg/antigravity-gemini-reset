CREATE TABLE `prayers` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `prayers_event_idx` ON `prayers` (`event_id`);