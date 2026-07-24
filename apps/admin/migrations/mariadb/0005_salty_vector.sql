CREATE TABLE `causal_links` (
	`id` varchar(36) NOT NULL,
	`from_event_id` varchar(36) NOT NULL,
	`to_event_id` varchar(36) NOT NULL,
	`weight` double NOT NULL,
	`sort_order` int NOT NULL,
	`sources` text,
	CONSTRAINT `causal_links_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` varchar(36) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`confidence` int NOT NULL,
	`epistemic_label` varchar(16) NOT NULL,
	`sources` text,
	`publish_status` varchar(16) NOT NULL,
	`occurred_at` varchar(32),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `events_id` PRIMARY KEY(`id`),
	CONSTRAINT `events_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
ALTER TABLE `issues` ADD `focal_event_id` varchar(36);--> statement-breakpoint
ALTER TABLE `causal_links` ADD CONSTRAINT `causal_links_from_event_id_events_id_fk` FOREIGN KEY (`from_event_id`) REFERENCES `events`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_links` ADD CONSTRAINT `causal_links_to_event_id_events_id_fk` FOREIGN KEY (`to_event_id`) REFERENCES `events`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_causal_links_from` ON `causal_links` (`from_event_id`);--> statement-breakpoint
CREATE INDEX `ix_causal_links_to` ON `causal_links` (`to_event_id`);--> statement-breakpoint
CREATE INDEX `ix_events_status` ON `events` (`publish_status`);--> statement-breakpoint
-- ここから既存データの移行（設計: design/EVENT_GRAPH.md §4）。
-- 旧: トピックが 1 つの因果マップを所有し、ノードが position（原因/焦点/未来）を持つ。
-- 新: 事象は共有のグラフの節で、原因/未来は中心からの向きで決まる。
-- 冪等にするため、いずれも「まだ移していない行だけ」を対象にする。

-- 1. 因果ノード → 事象。slug は ID から機械的に採番する（タイトルは日本語のことがあるため）。
--    公開状態は所属トピックのものを引き継ぐ。
INSERT INTO `events` (`id`, `slug`, `title`, `description`, `confidence`, `epistemic_label`, `sources`, `publish_status`, `occurred_at`)
SELECT n.`id`,
       CONCAT('ev-', LOWER(REGEXP_REPLACE(n.`id`, '[^a-zA-Z0-9]', ''))),
       n.`title`, n.`description`, n.`confidence`, n.`epistemic_label`, n.`sources`,
       i.`publish_status`, NULL
FROM `causal_nodes` n
JOIN `causal_maps` m ON m.`id` = n.`causal_map_id`
JOIN `issues` i ON i.`id` = m.`topic_id`
WHERE NOT EXISTS (SELECT 1 FROM `events` e WHERE e.`id` = n.`id`);
--> statement-breakpoint
-- 2. 因果エッジ → 因果リンク。向きはそのまま（原因 → 結果で入っている）。
INSERT INTO `causal_links` (`id`, `from_event_id`, `to_event_id`, `weight`, `sort_order`, `sources`)
SELECT e.`id`, e.`from_node_id`, e.`to_node_id`, e.`weight`, 0, NULL
FROM `causal_edges` e
WHERE EXISTS (SELECT 1 FROM `events` x WHERE x.`id` = e.`from_node_id`)
  AND EXISTS (SELECT 1 FROM `events` y WHERE y.`id` = e.`to_node_id`)
  AND NOT EXISTS (SELECT 1 FROM `causal_links` l WHERE l.`id` = e.`id`);
--> statement-breakpoint
-- 3. エッジが無い親子（parent_id だけの繋がり）をリンクで補完する。
--    原因側は「子 → 親」、未来側は「親 → 子」が因果の向き。
INSERT INTO `causal_links` (`id`, `from_event_id`, `to_event_id`, `weight`, `sort_order`, `sources`)
SELECT UUID(),
       CASE WHEN n.`position` = 'CAUSE' THEN n.`id` ELSE n.`parent_id` END,
       CASE WHEN n.`position` = 'CAUSE' THEN n.`parent_id` ELSE n.`id` END,
       0.5, n.`sort_order`, NULL
FROM `causal_nodes` n
WHERE n.`parent_id` IS NOT NULL
  AND EXISTS (SELECT 1 FROM `events` x WHERE x.`id` = n.`id`)
  AND EXISTS (SELECT 1 FROM `events` y WHERE y.`id` = n.`parent_id`)
  AND NOT EXISTS (
    SELECT 1 FROM `causal_links` l
    WHERE (l.`from_event_id` = n.`id` AND l.`to_event_id` = n.`parent_id`)
       OR (l.`from_event_id` = n.`parent_id` AND l.`to_event_id` = n.`id`)
  );
--> statement-breakpoint
-- 4. トピックの焦点 = そのマップで position = FOCAL だったノード。
UPDATE `issues` i
JOIN `causal_maps` m ON m.`topic_id` = i.`id`
JOIN `causal_nodes` n ON n.`causal_map_id` = m.`id` AND n.`position` = 'FOCAL'
SET i.`focal_event_id` = n.`id`
WHERE i.`focal_event_id` IS NULL;
