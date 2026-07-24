import type { Event, Source } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * 事象の配信投影。対応ドメイン: {@link Event}。
 *
 * 因果グラフの節そのもので、**どのトピックにも属さない**（設計: design/EVENT_GRAPH.md）。
 * 「原因か未来か」は持たない（中心からの向きで決まるため {@link vEventBranch} 側が持つ）。
 * `epistemic_label`=EpistemicLabel、`confidence`=0–100 整数、`sources`=出典（{@link Source}）配列の
 * JSON（無ければ NULL）、`occurred_at`=ISO 8601 UTC（未発生なら NULL）。
 */
export const pEvent = sqliteTable(
  "p_event",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    confidence: integer("confidence").notNull(),
    epistemicLabel: text("epistemic_label").notNull(),
    sources: text("sources"),
    occurredAt: text("occurred_at"),
  },
  (t) => [index("ix_p_event_occurred").on(t.occurredAt)],
);

/** `p_event` の SELECT 行型（{@link pEvent} から派生）。 */
export type PEventRow = InferSelectModel<typeof pEvent>;
/** `p_event` の INSERT 行型（{@link pEvent} から派生）。 */
export type PEventInsert = InferInsertModel<typeof pEvent>;
