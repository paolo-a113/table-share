import { sqliteTable, text, integer, real, primaryKey } from 'drizzle-orm/sqlite-core';
export const tables = sqliteTable('tables', {id:text('id').primaryKey(),hostToken:text('host_token').notNull(),title:text('title').notNull(),currency:text('currency').notNull(),venmo:text('venmo').notNull(),zelle:text('zelle').notNull().default(''),fxRate:real('fx_rate').notNull().default(0),fxDate:text('fx_date').notNull().default(''),joinCode:text('join_code').notNull().default(''),ownerId:text('owner_id').notNull().default(''),tax:integer('tax').notNull(),tip:integer('tip').notNull(),created:text('created').notNull(),isFinal:integer('is_final').notNull().default(0)});
export const items = sqliteTable('items',{id:text('id').primaryKey(),tableId:text('table_id').notNull(),name:text('name').notNull(),cents:integer('cents').notNull(),position:integer('position').notNull()});
export const people = sqliteTable('people',{id:text('id').primaryKey(),tableId:text('table_id').notNull(),name:text('name').notNull(),token:text('token').notNull()});
export const claims = sqliteTable('claims',{itemId:text('item_id').notNull(),personId:text('person_id').notNull()},t=>[primaryKey({columns:[t.itemId,t.personId]})]);

export const rateLimits = sqliteTable('rate_limits',{key:text('key').primaryKey(),window:integer('window').notNull(),count:integer('count').notNull()});
export const users = sqliteTable('users',{id:text('id').primaryKey(),googleSub:text('google_sub').notNull().unique(),email:text('email').notNull(),name:text('name').notNull(),picture:text('picture').notNull().default(''),created:text('created').notNull()});
export const sessions = sqliteTable('sessions',{id:text('id').primaryKey(),userId:text('user_id').notNull(),expires:integer('expires').notNull()});
