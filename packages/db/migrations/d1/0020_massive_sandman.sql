DROP INDEX `ix_v_topic_card_category_published`;--> statement-breakpoint
CREATE INDEX `ix_v_topic_card_category_breaking_published` ON `v_topic_card` (`category_id`,`is_breaking`,`published_at`);