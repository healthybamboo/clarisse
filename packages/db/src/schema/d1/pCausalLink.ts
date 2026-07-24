import type { CausalLink, Source } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pEvent } from "./pEvent";

/**
 * 因果リンクの配信投影。対応ドメイン: {@link CausalLink}。
 *
 * 向きは常に **原因 → 結果**（`from_event_id` → `to_event_id`）。`weight`=0.0–1.0（描画では線の太さ）、
 * `sort_order`=同じ端点から伸びるリンクの表示順、`sources`=出典（{@link Source}）配列の JSON。
 * 配信に載るのは**両端が公開済み**のリンクだけ（publish 側が担保する）。
 */
export const pCausalLink = sqliteTable(
  "p_causal_link",
  {
    id: text("id").primaryKey(),
    fromEventId: text("from_event_id")
      .notNull()
      .references(() => pEvent.id),
    toEventId: text("to_event_id")
      .notNull()
      .references(() => pEvent.id),
    weight: real("weight").notNull(),
    sortOrder: integer("sort_order").notNull(),
    sources: text("sources"),
  },
  (t) => [
    index("ix_p_causal_link_from").on(t.fromEventId),
    index("ix_p_causal_link_to").on(t.toEventId),
  ],
);

/** `p_causal_link` の SELECT 行型（{@link pCausalLink} から派生）。 */
export type PCausalLinkRow = InferSelectModel<typeof pCausalLink>;
/** `p_causal_link` の INSERT 行型（{@link pCausalLink} から派生）。 */
export type PCausalLinkInsert = InferInsertModel<typeof pCausalLink>;
