CREATE TABLE `cms_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`target` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_time` ON `cms_audit` (`at`);--> statement-breakpoint
CREATE TABLE `cms_content` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL,
	`visible` integer NOT NULL,
	`revision` text NOT NULL,
	`updated` integer NOT NULL,
	`image` text
);
--> statement-breakpoint
CREATE TABLE `cms_views` (
	`day` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL
);
