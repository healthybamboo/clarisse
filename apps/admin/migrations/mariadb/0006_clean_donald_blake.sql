-- 旧因果マップの編集元テーブルを撤去（事象グラフへ反転済み。設計: design/EVENT_GRAPH.md §4）。
-- 参照の向き: causal_edges → causal_nodes → causal_maps、node は自己参照も持つ。
-- FK を切ってから edge → node → map の順に落とす。
SET FOREIGN_KEY_CHECKS = 0;--> statement-breakpoint
DROP TABLE `causal_edges`;--> statement-breakpoint
DROP TABLE `causal_nodes`;--> statement-breakpoint
DROP TABLE `causal_maps`;--> statement-breakpoint
SET FOREIGN_KEY_CHECKS = 1;
