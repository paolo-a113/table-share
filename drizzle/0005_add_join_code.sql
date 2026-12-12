ALTER TABLE `tables` ADD `join_code` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `tables_join_code_idx` ON `tables` (`join_code`) WHERE `join_code` != '';
--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`window` integer NOT NULL,
	`count` integer NOT NULL
);
