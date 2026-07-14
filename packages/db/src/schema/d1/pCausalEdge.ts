import type { CausalEdge } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pCausalMap } from "./pCausalMap";
import { pCausalNode } from "./pCausalNode";

/**
 * 因果エッジの配信投影。対応ドメイン: {@link CausalEdge}。
 *
 * `weight`=0.0–1.0（描画では線の太さ）。from/to は同一マップ内の {@link pCausalNode} を参照する。
 */
export const pCausalEdge = sqliteTable(
  "p_causal_edge",
  {
    id: text("id").primaryKey(),
    causalMapId: text("causal_map_id")
      .notNull()
      .references(() => pCausalMap.id),
    fromNodeId: text("from_node_id")
      .notNull()
      .references(() => pCausalNode.id),
    toNodeId: text("to_node_id")
      .notNull()
      .references(() => pCausalNode.id),
    weight: real("weight").notNull(),
  },
  (t) => [index("ix_p_causal_edge_map").on(t.causalMapId)],
);

/** `p_causal_edge` の SELECT 行型（{@link pCausalEdge} から派生）。 */
export type PCausalEdgeRow = InferSelectModel<typeof pCausalEdge>;
/** `p_causal_edge` の INSERT 行型（{@link pCausalEdge} から派生）。 */
export type PCausalEdgeInsert = InferInsertModel<typeof pCausalEdge>;
