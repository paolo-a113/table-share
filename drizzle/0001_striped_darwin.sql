ALTER TABLE `tables` ADD `is_final` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TRIGGER lock_final_table BEFORE UPDATE ON tables WHEN OLD.is_final = 1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_items_insert BEFORE INSERT ON items WHEN (SELECT is_final FROM tables WHERE id=NEW.table_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_items_delete BEFORE DELETE ON items WHEN (SELECT is_final FROM tables WHERE id=OLD.table_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_items_update BEFORE UPDATE ON items WHEN (SELECT is_final FROM tables WHERE id=OLD.table_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_people_insert BEFORE INSERT ON people WHEN (SELECT is_final FROM tables WHERE id=NEW.table_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_people_delete BEFORE DELETE ON people WHEN (SELECT is_final FROM tables WHERE id=OLD.table_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_people_update BEFORE UPDATE OF name, table_id ON people WHEN (SELECT is_final FROM tables WHERE id=OLD.table_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_claims_insert BEFORE INSERT ON claims WHEN (SELECT t.is_final FROM tables t JOIN items i ON i.table_id=t.id WHERE i.id=NEW.item_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_claims_delete BEFORE DELETE ON claims WHEN (SELECT t.is_final FROM tables t JOIN items i ON i.table_id=t.id WHERE i.id=OLD.item_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
--> statement-breakpoint
CREATE TRIGGER lock_final_claims_update BEFORE UPDATE ON claims WHEN (SELECT t.is_final FROM tables t JOIN items i ON i.table_id=t.id WHERE i.id=OLD.item_id)=1 BEGIN SELECT RAISE(ABORT, 'TABLE_FINAL'); END;
