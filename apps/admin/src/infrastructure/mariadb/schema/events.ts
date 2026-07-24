import type { EpistemicLabel, Event, PublishStatus, Source } from "@clarisse/domain";
import { index, int, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 事象。対応ドメイン: {@link Event}。
 *
 * 因果グラフの節そのもので、**どのトピックにも属さない**（設計: design/EVENT_GRAPH.md）。
 * 「原因か未来か」は持たない（中心からの向きで決まる）。`epistemic_label` は enum 値、
 * `confidence` は 0–100 整数、`sources` は出典（{@link Source}）配列の JSON（無ければ NULL）、
 * `occurred_at` は ISO 8601 UTC（未発生なら NULL）。下書きを含む全状態を `publish_status` で持つ。
 */
export const events = mysqlTable(
  "events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    slug: varchar("slug", { length: 191 }).notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    confidence: int("confidence").notNull(),
    epistemicLabel: varchar("epistemic_label", { length: 16 }).$type<EpistemicLabel>().notNull(),
    sources: text("sources"),
    publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
    occurredAt: varchar("occurred_at", { length: 32 }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("ix_events_status").on(t.publishStatus)],
);
