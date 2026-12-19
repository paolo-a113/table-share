ALTER TABLE `users` ADD `display_name` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `users` ADD `venmo` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `users` ADD `zelle` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `claims` ADD `added_by` text DEFAULT '' NOT NULL;
