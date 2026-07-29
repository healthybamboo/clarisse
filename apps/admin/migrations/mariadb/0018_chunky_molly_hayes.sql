CREATE TABLE `generation_schedule` (
	`id` varchar(16) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT false,
	`frequency` varchar(32) NOT NULL,
	`run_hour` int NOT NULL DEFAULT 3,
	`run_minute` int NOT NULL DEFAULT 0,
	`interval_hours` int NOT NULL DEFAULT 6,
	`time_zone` varchar(64) NOT NULL DEFAULT 'UTC',
	`articles_per_run` int NOT NULL DEFAULT 25,
	`last_run_at` timestamp,
	`next_run_at` timestamp,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `generation_schedule_id` PRIMARY KEY(`id`)
);
