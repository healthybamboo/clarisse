CREATE TABLE `generation_job_items` (
	`id` varchar(36) NOT NULL,
	`job_id` varchar(36) NOT NULL,
	`position` int NOT NULL DEFAULT 0,
	`topic` varchar(512) NOT NULL,
	`issue_id` varchar(36),
	`error` text,
	`opinion_generated` boolean NOT NULL DEFAULT false,
	`opinion_stance_count` int NOT NULL DEFAULT 0,
	`opinion_error` text,
	CONSTRAINT `generation_job_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `ix_generation_job_items_job` ON `generation_job_items` (`job_id`,`position`);