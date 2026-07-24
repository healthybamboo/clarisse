import type { CausalNode, EpistemicLabel, NodePosition, Source } from "@clarisse/domain";
import { type AnyMySqlColumn, index, int, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { causalMaps } from "./causalMaps.ts";

/**
 * 編集元(MariaDB): 因果ノード。対応ドメイン: {@link CausalNode}。
 *
 * `position`/`epistemic_label` は enum 値、`confidence` は 0–100 整数。`parent_id` は自己関連（NULL 可）。
 * `sources` は出典（{@link Source}）配列を JSON 文字列で持つ（無ければ NULL）。
 */
export const causalNodes = mysqlTable(
  "causal_nodes",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    causalMapId: varchar("causal_map_id", { length: 36 })
      .notNull()
      .references(() => causalMaps.id),
    position: varchar("position", { length: 16 }).$type<NodePosition>().notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    confidence: int("confidence").notNull(),
    epistemicLabel: varchar("epistemic_label", { length: 16 }).$type<EpistemicLabel>().notNull(),
    parentId: varchar("parent_id", { length: 36 }).references((): AnyMySqlColumn => causalNodes.id),
    sortOrder: int("sort_order").notNull(),
    sources: text("sources"),
  },
  (t) => [index("ix_causal_nodes_map").on(t.causalMapId)],
);
