CREATE TABLE `m_ad_click` (
	`slot_id` text NOT NULL,
	`day` text NOT NULL,
	`clicks` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`slot_id`, `day`)
);
