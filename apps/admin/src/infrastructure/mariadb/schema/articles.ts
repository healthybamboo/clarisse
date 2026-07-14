import type { Article, PublishStatus, StanceBucket } from "@clarisse/domain";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { categories } from "./categories.ts";
import { issues } from "./issues.ts";
import { outlets } from "./outlets.ts";

/**
 * 編集元(MariaDB): 記事。対応ドメイン: {@link Article}。
 *
 * 本文（`body`）は要約/引用抜粋に留める。`stance_label`/`stance_summary` は立場要約。下書きを含む
 * 全状態と内部項目（`editor_note`・監査列）を持つ。`title`/`body`/`stance_summary` は i18n（JSON）。
 */
export const articles = mysqlTable(
  "articles",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    topicId: varchar("topic_id", { length: 36 })
      .notNull()
      .references(() => issues.id),
    mediaOutletId: varchar("media_outlet_id", { length: 36 })
      .notNull()
      .references(() => outlets.id),
    categoryId: varchar("category_id", { length: 36 })
      .notNull()
      .references(() => categories.id),
    title: text("title").notNull(),
    body: text("body").notNull(),
    sourceUrl: varchar("source_url", { length: 2048 }).notNull(),
    stanceLabel: varchar("stance_label", { length: 8 }).$type<StanceBucket>().notNull(),
    stanceSummary: text("stance_summary").notNull(),
    publishedAt: varchar("published_at", { length: 32 }),
    publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
    editorNote: text("editor_note"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("ix_articles_topic").on(t.topicId)],
);
