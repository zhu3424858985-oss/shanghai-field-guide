import { sqliteTable,integer,text,uniqueIndex,index } from 'drizzle-orm/sqlite-core';
export const members=sqliteTable('members',{
 uid:text().primaryKey(), nickname:text().notNull(), joined:integer().notNull(),
 muted:integer().notNull().default(0), version:integer().notNull().default(0),
 notebook:text().notNull().default('{}')
});
export const reviews=sqliteTable('reviews',{
 id:text().primaryKey(), author:text().notNull().references(()=>members.uid),
 spot:text().notNull(), score:integer().notNull(), body:text().notNull(),
 status:text().notNull().default('pending'), updated:integer().notNull(),
 moderator:text(), moderated:integer()
},t=>[uniqueIndex('one_per_spot').on(t.author,t.spot),index('public_feed').on(t.spot,t.status,t.updated)]);
