import type { CausalNode, Source } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { type AnySQLiteColumn, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pCausalMap } from "./pCausalMap";

/**
 * 因果ノードの配信投影。対応ドメイン: {@link CausalNode}。
 *
 * `position`=NodePosition、`epistemic_label`=EpistemicLabel、`confidence`=0–100 整数。
 * `parent_id` は自己関連（ルートは NULL）。`sources` は出典（{@link Source}）配列の JSON（無ければ NULL）。
 */
export const pCausalNode = sqliteTable(
  "p_causal_node",
  {
    id: text("id").primaryKey(),
    causalMapId: text("causal_map_id")
      .notNull()
      .references(() => pCausalMap.id),
    position: text("position").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    confidence: integer("confidence").notNull(),
    epistemicLabel: text("epistemic_label").notNull(),
    parentId: text("parent_id").references((): AnySQLiteColumn => pCausalNode.id),
    sortOrder: integer("sort_order").notNull(),
    sources: text("sources"),
  },
  (t) => [index("ix_p_causal_node_map").on(t.causalMapId)],
);

/** `p_causal_node` の SELECT 行型（{@link pCausalNode} から派生）。 */
export type PCausalNodeRow = InferSelectModel<typeof pCausalNode>;
/** `p_causal_node` の INSERT 行型（{@link pCausalNode} から派生）。 */
export type PCausalNodeInsert = InferInsertModel<typeof pCausalNode>;
