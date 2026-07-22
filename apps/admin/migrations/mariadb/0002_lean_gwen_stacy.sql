CREATE TABLE `ai_credentials` (
	`provider` varchar(16) NOT NULL,
	`secret` varchar(1024) NOT NULL,
	`hint` varchar(8) NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ai_credentials_provider` PRIMARY KEY(`provider`)
);
