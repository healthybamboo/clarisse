CREATE TABLE `pipeline_settings` (
	`id` varchar(16) NOT NULL,
	`auto_publish` boolean NOT NULL DEFAULT false,
	`passing_score` int NOT NULL DEFAULT 80,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pipeline_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `generation_job_items` ADD `review_score` int;--> statement-breakpoint
ALTER TABLE `generation_job_items` ADD `review_verdict` varchar(16);--> statement-breakpoint
ALTER TABLE `generation_job_items` ADD `review_notes` text;--> statement-breakpoint
ALTER TABLE `generation_job_items` ADD `published` boolean DEFAULT false NOT NULL;