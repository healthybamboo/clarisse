CREATE TABLE `notification_settings` (
	`id` varchar(16) NOT NULL,
	`webhook` varchar(2048) NOT NULL,
	`hint` varchar(8) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`events` varchar(255) NOT NULL DEFAULT '',
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notification_settings_id` PRIMARY KEY(`id`)
);
