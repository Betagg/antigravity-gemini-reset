ALTER TABLE `prayers` ADD `ip_hash` text;--> statement-breakpoint
ALTER TABLE `prayers` ADD `day` text;--> statement-breakpoint
ALTER TABLE `prayers` ADD `daily_slot` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `prayers_daily_slot_idx` ON `prayers` (`day`,`ip_hash`,`daily_slot`);