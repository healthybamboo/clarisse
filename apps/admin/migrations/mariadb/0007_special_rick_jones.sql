-- 意見マップを事象へ紐付け（topic_id → event_id。設計: design/EVENT_GRAPH.md §1.5）。
-- 既存の意見マップはトピック(Issue)を指しているので、そのトピックの焦点事象へ付け替える。
-- 安全な順: 旧 FK/索引を外す → 事象列を NULL 可で追加 → 焦点事象で backfill →
--           NOT NULL 化・FK・索引を張る → 旧 topic_id を落とす。
ALTER TABLE `opinion_maps` DROP FOREIGN KEY `opinion_maps_topic_id_issues_id_fk`;--> statement-breakpoint
DROP INDEX `ix_opinion_maps_topic` ON `opinion_maps`;--> statement-breakpoint
ALTER TABLE `opinion_maps` ADD `event_id` varchar(36) NULL;--> statement-breakpoint
UPDATE `opinion_maps` o
  JOIN `issues` i ON i.`id` = o.`topic_id`
  SET o.`event_id` = i.`focal_event_id`
  WHERE i.`focal_event_id` IS NOT NULL;--> statement-breakpoint
-- 焦点未設定のトピックに紐づく意見マップは移行できないので取り除く（配信は再生成可能）。
DELETE FROM `stances` WHERE `opinion_map_id` IN (SELECT `id` FROM `opinion_maps` WHERE `event_id` IS NULL);--> statement-breakpoint
DELETE FROM `opinion_maps` WHERE `event_id` IS NULL;--> statement-breakpoint
ALTER TABLE `opinion_maps` MODIFY `event_id` varchar(36) NOT NULL;--> statement-breakpoint
ALTER TABLE `opinion_maps` ADD CONSTRAINT `opinion_maps_event_id_events_id_fk` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_opinion_maps_event` ON `opinion_maps` (`event_id`);--> statement-breakpoint
ALTER TABLE `opinion_maps` DROP COLUMN `topic_id`;
