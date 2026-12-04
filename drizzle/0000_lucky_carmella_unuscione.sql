CREATE TABLE `candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`source_url` text NOT NULL,
	`text` text NOT NULL,
	`announced_at` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`first_seen_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `monitor` (
	`id` integer PRIMARY KEY NOT NULL,
	`state` text NOT NULL,
	`last_check_at` text NOT NULL,
	`last_success_at` text,
	`interval_seconds` integer NOT NULL,
	`error_code` text
);
--> statement-breakpoint
CREATE TABLE `reset_events` (
	`id` text PRIMARY KEY NOT NULL,
	`announced_at` text NOT NULL,
	`source_url` text NOT NULL,
	`text` text NOT NULL,
	`models_json` text NOT NULL,
	`product` text NOT NULL,
	`author` text NOT NULL,
	`recorded_at` text NOT NULL
);
