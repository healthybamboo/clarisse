-- 旧因果マップの配信テーブルを撤去（事象グラフへ反転済み。設計: design/EVENT_GRAPH.md §4）。
-- 参照の向き: p_causal_edge → p_causal_node → p_causal_map、node は自己参照も持つ。
-- FK を切ってから、参照される側を後に落とす（edge → node → map）。
PRAGMA foreign_keys=OFF;--> statement-breakpoint
DROP TABLE `p_causal_edge`;--> statement-breakpoint
DROP TABLE `p_causal_node`;--> statement-breakpoint
DROP TABLE `p_causal_map`;--> statement-breakpoint
PRAGMA foreign_keys=ON;
