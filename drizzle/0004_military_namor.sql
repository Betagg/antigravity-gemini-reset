CREATE TABLE `prayer_post_likes` (
	`post_id` text NOT NULL,
	`ip_hash` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`post_id`, `ip_hash`),
	FOREIGN KEY (`post_id`) REFERENCES `prayer_posts`(`id`) ON UPDATE no action ON DELETE cascade
);
