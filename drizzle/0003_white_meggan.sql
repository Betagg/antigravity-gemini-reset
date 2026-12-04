CREATE TABLE `prayer_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`handle` text NOT NULL,
	`name` text NOT NULL,
	`avatar_url` text NOT NULL,
	`text` text NOT NULL,
	`posted_at` text NOT NULL,
	`verified_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `prayer_posts_date_idx` ON `prayer_posts` (`posted_at`,`id`);