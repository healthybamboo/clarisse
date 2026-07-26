import type { CausalLink, Source } from "@clarisse/domain";
import { double, index, int, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { events } from "./events.ts";

/**
 * 編集元(MariaDB): 因果リンク。対応ドメイン: {@link CausalLink}。
 *
 * 向きは常に **原因 → 結果**（`from_event_id` → `to_event_id`）。`weight` は 0.0–1.0、
 * `sort_order` は同じ端点から伸びるリンクの表示順、`sources` は出典（{@link Source}）配列の JSON。
 * 両向きの探索があるので from・to の両方に索引を張る。
 */
export const causalLinks = mysqlTable(
  "causal_links",
  {
    // リンク ID は子事象 ID から派生する（`ln-<childId>`）。子が UUID(36) だと 39 文字になるので
    // 事象 ID(36) より広く取る。
    id: varchar("id", { length: 48 }).primaryKey(),
    fromEventId: varchar("from_event_id", { length: 36 })
      .notNull()
      .references(() => events.id),
    toEventId: varchar("to_event_id", { length: 36 })
      .notNull()
      .references(() => events.id),
    weight: double("weight").notNull(),
    sortOrder: int("sort_order").notNull(),
    sources: text("sources"),
  },
  (t) => [
    index("ix_causal_links_from").on(t.fromEventId),
    index("ix_causal_links_to").on(t.toEventId),
  ],
);
