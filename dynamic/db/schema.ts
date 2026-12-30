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

export const credentials=sqliteTable('credentials',{
 uid:text().primaryKey().references(()=>members.uid),
 email:text().notNull().unique(), salt:text().notNull(), digest:text().notNull(),
 verified:integer().notNull().default(0),linked:integer().notNull().default(0)
})
export const sessions=sqliteTable('sessions',{
 tokenHash:text().primaryKey(), uid:text().notNull().references(()=>credentials.uid),
 expires:integer().notNull()
},t=>[index('by_expiry').on(t.expires),index('by_member').on(t.uid)])
export const attempts=sqliteTable('attempts',{
 bucket:text().primaryKey(), expires:integer().notNull(), hits:integer().notNull()
},t=>[index('attempt_expiry').on(t.expires)])
export const mailSettings=sqliteTable('mail_settings',{
 slot:text().primaryKey(), sealed:text().notNull(), updated:integer().notNull()
})
export const challenges=sqliteTable('mail_codes',{
 key:text().primaryKey(), mac:text().notNull(), expires:integer().notNull(),
 tries:integer().notNull(), issued:integer().notNull()
},t=>[index('mail_expiry').on(t.expires)])

export const cmsContent=sqliteTable('cms_content',{
 id:text().primaryKey(),kind:text().notNull(),payload:text().notNull(),
 visible:integer().notNull(),revision:text().notNull(),updated:integer().notNull(),
 image:text()
})
export const cmsAudit=sqliteTable('cms_audit',{
 id:text().primaryKey(),actor:text().notNull(),action:text().notNull(),target:text().notNull(),at:integer().notNull()
},t=>[index('audit_time').on(t.at)])
export const cmsViews=sqliteTable('cms_views',{
 day:text().primaryKey(),hits:integer().notNull()
})
