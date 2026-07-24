import type { Issue, PublishStatus } from "@clarisse/domain";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { categories } from "./categories.ts";

/**
 * 編集元(MariaDB): トピック（=Issue）。対応ドメイン: {@link Issue}。
 *
 * 下書きを含む全状態（`publish_status`）と、D1 には写さない内部項目（`editor_note`・監査列）を持つ。
 * `title`/`lead` は i18n（JSON）、`published_at` は ISO 8601 UTC 文字列。
 */
export const issues = mysqlTable(
  "issues",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    slug: varchar("slug", { length: 191 }).notNull().unique(),
    categoryId: varchar("category_id", { length: 36 })
      .notNull()
      .references(() => categories.id),
    title: text("title").notNull(),
    lead: text("lead").notNull(),
    /** 地図の中心に据える {@link Event} の ID。移行のあいだは NULL 可（1-f で必須化する）。 */
    focalEventId: varchar("focal_event_id", { length: 36 }),
    publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
    publishedAt: varchar("published_at", { length: 32 }),
    heroImageUrl: varchar("hero_image_url", { length: 1024 }),
    editorNote: text("editor_note"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("ix_issues_category").on(t.categoryId)],
);
