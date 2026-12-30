CREATE TABLE `members` (
	`uid` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`joined` integer NOT NULL,
	`muted` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`notebook` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`author` text NOT NULL,
	`spot` text NOT NULL,
	`score` integer NOT NULL,
	`body` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`updated` integer NOT NULL,
	`moderator` text,
	`moderated` integer,
	FOREIGN KEY (`author`) REFERENCES `members`(`uid`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_per_spot` ON `reviews` (`author`,`spot`);--> statement-breakpoint
CREATE INDEX `public_feed` ON `reviews` (`spot`,`status`,`updated`);