CREATE TABLE `ad_slots` (
	`id` varchar(64) NOT NULL,
	`mode` varchar(16) NOT NULL,
	`creative_image_url` varchar(1024),
	`creative_link_url` varchar(2048),
	`creative_advertiser` varchar(255),
	`creative_alt` varchar(255),
	`note` text,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ad_slots_id` PRIMARY KEY(`id`)
);
