CREATE TABLE `attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`hits` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `attempt_expiry` ON `attempts` (`expires`);--> statement-breakpoint
CREATE TABLE `credentials` (
	`uid` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`salt` text NOT NULL,
	`digest` text NOT NULL,
	`linked` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `members`(`uid`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `credentials_email_unique` ON `credentials` (`email`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`tokenHash` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `credentials`(`uid`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `by_expiry` ON `sessions` (`expires`);--> statement-breakpoint
CREATE INDEX `by_member` ON `sessions` (`uid`);