CREATE TABLE `generation_jobs` (
	`id` varchar(36) NOT NULL,
	`kind` varchar(32) NOT NULL,
	`state` varchar(16) NOT NULL,
	`label` varchar(512) NOT NULL,
	`params` text NOT NULL,
	`total_count` int NOT NULL DEFAULT 0,
	`done_count` int NOT NULL DEFAULT 0,
	`summary` text,
	`error` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`started_at` timestamp,
	`finished_at` timestamp,
	CONSTRAINT `generation_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `ix_generation_jobs_state` ON `generation_jobs` (`state`);