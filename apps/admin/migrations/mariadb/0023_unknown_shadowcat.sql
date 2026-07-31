CREATE TABLE `image_assets` (
	`id` varchar(36) NOT NULL,
	`url` varchar(1024) NOT NULL,
	`provenance` varchar(32) NOT NULL,
	`license_name` varchar(255),
	`credit_required` boolean NOT NULL DEFAULT false,
	`credit_text` varchar(512),
	`subject` varchar(255) NOT NULL,
	`scene` varchar(255) NOT NULL DEFAULT '',
	`topic_field` varchar(255) NOT NULL,
	`mood` varchar(16) NOT NULL,
	`dominant_color` varchar(64) NOT NULL DEFAULT '',
	`color_tone` varchar(16) NOT NULL,
	`brightness` varchar(16) NOT NULL,
	`composition` varchar(16) NOT NULL,
	`has_people` boolean NOT NULL DEFAULT false,
	`has_text` boolean NOT NULL DEFAULT false,
	`keywords` text,
	CONSTRAINT `image_assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `ix_image_assets_field` ON `image_assets` (`topic_field`);