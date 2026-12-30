CREATE TABLE `mail_codes` (
	`key` text PRIMARY KEY NOT NULL,
	`mac` text NOT NULL,
	`expires` integer NOT NULL,
	`tries` integer NOT NULL,
	`issued` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mail_expiry` ON `mail_codes` (`expires`);--> statement-breakpoint
CREATE TABLE `mail_settings` (
	`slot` text PRIMARY KEY NOT NULL,
	`sealed` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `credentials` ADD `verified` integer DEFAULT 0 NOT NULL;