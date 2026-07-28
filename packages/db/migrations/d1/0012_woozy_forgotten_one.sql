ALTER TABLE `p_media_outlet` ADD `region_code` text DEFAULT 'INTL' NOT NULL;--> statement-breakpoint
ALTER TABLE `v_opinion_stance` ADD `outlet_region_code` text DEFAULT 'INTL' NOT NULL;