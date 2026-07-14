import type { CausalEdge } from "@clarisse/domain";
import { double, index, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { causalMaps } from "./causalMaps.ts";
import { causalNodes } from "./causalNodes.ts";

/**
 * 編集元(MariaDB): 因果エッジ。対応ドメイン: {@link CausalEdge}。
 *
 * `weight`=0.0–1.0。from/to は同一マップ内の {@link causalNodes} を参照する。
 */
export const causalEdges = mysqlTable(
  "causal_edges",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    causalMapId: varchar("causal_map_id", { length: 36 })
      .notNull()
      .references(() => causalMaps.id),
    fromNodeId: varchar("from_node_id", { length: 36 })
      .notNull()
      .references(() => causalNodes.id),
    toNodeId: varchar("to_node_id", { length: 36 })
      .notNull()
      .references(() => causalNodes.id),
    weight: double("weight").notNull(),
  },
  (t) => [index("ix_causal_edges_map").on(t.causalMapId)],
);
