CREATE TABLE `schedule_runs` (
	`id` varchar(36) NOT NULL,
	`ran_at` timestamp NOT NULL DEFAULT (now()),
	`outcome` varchar(32) NOT NULL,
	`queued_count` int NOT NULL DEFAULT 0,
	`job_id` varchar(36),
	`error` text,
	CONSTRAINT `schedule_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `ix_schedule_runs_ran_at` ON `schedule_runs` (`ran_at`);