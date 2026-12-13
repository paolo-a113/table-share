CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`google_sub` text NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`picture` text DEFAULT '' NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_google_sub_unique` ON `users` (`google_sub`);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `tables` ADD `owner_id` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX `tables_owner_idx` ON `tables` (`owner_id`);
--> statement-breakpoint
DROP TRIGGER lock_final_table;
--> statement-breakpoint
CREATE TRIGGER lock_final_table BEFORE UPDATE ON tables
WHEN OLD.is_final = 1 AND (
 NEW.id IS NOT OLD.id OR NEW.host_token IS NOT OLD.host_token
 OR NEW.title IS NOT OLD.title OR NEW.currency IS NOT OLD.currency
 OR NEW.venmo IS NOT OLD.venmo OR NEW.zelle IS NOT OLD.zelle OR NEW.tax IS NOT OLD.tax
 OR NEW.tip IS NOT OLD.tip OR NEW.created IS NOT OLD.created
 OR NEW.fx_rate IS NOT OLD.fx_rate OR NEW.fx_date IS NOT OLD.fx_date
 OR NEW.join_code IS NOT OLD.join_code
 OR (NEW.is_final != 0 AND NEW.is_final IS NOT OLD.is_final)
)
BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
