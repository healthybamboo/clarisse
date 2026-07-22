CREATE TABLE `ai_settings` (
	`id` varchar(16) NOT NULL,
	`provider` varchar(16) NOT NULL,
	`model` varchar(64) NOT NULL,
	CONSTRAINT `ai_settings_id` PRIMARY KEY(`id`)
);
