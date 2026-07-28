import type { OpinionMap, PublishStatus } from "@clarisse/domain";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { events } from "./events.ts";

/**
 * 編集元(MariaDB): 意見マップ。対応ドメイン: {@link OpinionMap}。
 *
 * ある事象（issue）に対する各媒体の意見をまとめたもの（1 事象 1 マップ・個別の問いは持たない）。
 * 下書きを含む `publish_status` と内部項目（`editor_note`・監査列）を持つ。
 * `left_pole`/`right_pole` は i18n（JSON）。
 *
 * `updated_at`（最終更新日時）と `last_published_at`（配信キャッシュへの最終適用日時）の 2 つで
 * 「編集が配信に反映済みか」を表す（`updated_at > last_published_at` なら未適用）。
 */
export const opinionMaps = mysqlTable(
  "opinion_maps",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    eventId: varchar("event_id", { length: 36 })
      .notNull()
      .references(() => events.id),
    leftPole: text("left_pole").notNull(),
    rightPole: text("right_pole").notNull(),
    publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
    editorNote: text("editor_note"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
    /** 配信キャッシュ(D1) へ最後に反映した時刻。まだ一度も配信していなければ NULL。 */
    lastPublishedAt: timestamp("last_published_at", { mode: "string" }),
  },
  (t) => [index("ix_opinion_maps_event").on(t.eventId)],
);
