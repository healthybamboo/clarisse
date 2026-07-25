-- 意見マップを事象へ紐付け（topic_id → event_id。設計: design/EVENT_GRAPH.md）。
-- D1 は再生成可能な配信キャッシュなので、意見系の派生行はクリアし publish で作り直す。
PRAGMA foreign_keys=OFF;--> statement-breakpoint
DELETE FROM `v_contested_point`;--> statement-breakpoint
DELETE FROM `v_opinion_stance`;--> statement-breakpoint
DELETE FROM `p_stance`;--> statement-breakpoint
DELETE FROM `p_opinion_map`;--> statement-breakpoint
CREATE TABLE `__new_p_opinion_map` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`region_id` text NOT NULL,
	`question` text NOT NULL,
	`left_pole` text NOT NULL,
	`right_pole` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
DROP TABLE `p_opinion_map`;--> statement-breakpoint
ALTER TABLE `__new_p_opinion_map` RENAME TO `p_opinion_map`;--> statement-breakpoint
CREATE INDEX `ix_p_opinion_map_event` ON `p_opinion_map` (`event_id`);--> statement-breakpoint
ALTER TABLE `v_contested_point` ADD `event_id` text NOT NULL;--> statement-breakpoint
ALTER TABLE `v_contested_point` DROP COLUMN `topic_id`;--> statement-breakpoint
PRAGMA foreign_keys=ON;
