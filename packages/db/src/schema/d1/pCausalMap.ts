import type { CausalMap } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pTopic } from "./pTopic";

/**
 * 因果マップの配信投影。対応ドメイン: {@link CausalMap}。
 *
 * {@link pTopic} に 1:1 内包（`topic_id` は UNIQUE）。`focal_node_id` は焦点ノードへの
 * 非正規化ポインタ（ドメインでは `position = FOCAL` のノードとして表す）。
 */
export const pCausalMap = sqliteTable("p_causal_map", {
  id: text("id").primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .unique()
    .references(() => pTopic.id),
  focalNodeId: text("focal_node_id").notNull(),
});

/** `p_causal_map` の SELECT 行型（{@link pCausalMap} から派生）。 */
export type PCausalMapRow = InferSelectModel<typeof pCausalMap>;
/** `p_causal_map` の INSERT 行型（{@link pCausalMap} から派生）。 */
export type PCausalMapInsert = InferInsertModel<typeof pCausalMap>;
