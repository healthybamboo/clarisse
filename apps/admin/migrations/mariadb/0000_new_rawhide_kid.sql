CREATE TABLE `issues` (
	`id` char(36) NOT NULL,
	`slug` varchar(160) NOT NULL,
	`category` varchar(64) NOT NULL DEFAULT 'news',
	`title_en` varchar(255) NOT NULL,
	`title_ja` varchar(255) NOT NULL,
	`summary_en` text,
	`summary_ja` text,
	`published_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `issues_id` PRIMARY KEY(`id`),
	CONSTRAINT `issues_slug_unique` UNIQUE(`slug`)
);
