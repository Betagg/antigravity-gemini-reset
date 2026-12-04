CREATE TABLE `reset_votes` (
	`day` text NOT NULL,
	`ip_hash` text NOT NULL,
	`choice` integer NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`day`, `ip_hash`)
);
