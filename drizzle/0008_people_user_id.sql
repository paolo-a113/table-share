ALTER TABLE `people` ADD `user_id` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX `people_user_idx` ON `people` (`user_id`);
