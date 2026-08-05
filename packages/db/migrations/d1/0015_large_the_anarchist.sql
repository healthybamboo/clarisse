CREATE INDEX `ix_p_topic_focal_event` ON `p_topic` (`focal_event_id`);--> statement-breakpoint
CREATE INDEX `ix_v_opinion_stance_map` ON `v_opinion_stance` (`opinion_map_id`);--> statement-breakpoint
CREATE INDEX `ix_v_topic_card_breaking_published` ON `v_topic_card` (`is_breaking`,`published_at`);--> statement-breakpoint
CREATE INDEX `ix_v_topic_card_category_published` ON `v_topic_card` (`category_id`,`published_at`);