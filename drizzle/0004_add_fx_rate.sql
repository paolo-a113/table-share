ALTER TABLE `tables` ADD `fx_rate` real DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `tables` ADD `fx_date` text DEFAULT '' NOT NULL;
--> statement-breakpoint
DROP TRIGGER lock_final_table;
--> statement-breakpoint
CREATE TRIGGER lock_final_table BEFORE UPDATE ON tables
WHEN OLD.is_final = 1 AND (
 NEW.is_final != 0 OR NEW.id IS NOT OLD.id OR NEW.host_token IS NOT OLD.host_token
 OR NEW.title IS NOT OLD.title OR NEW.currency IS NOT OLD.currency
 OR NEW.venmo IS NOT OLD.venmo OR NEW.zelle IS NOT OLD.zelle OR NEW.tax IS NOT OLD.tax
 OR NEW.tip IS NOT OLD.tip OR NEW.created IS NOT OLD.created
 OR NEW.fx_rate IS NOT OLD.fx_rate OR NEW.fx_date IS NOT OLD.fx_date
)
BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
