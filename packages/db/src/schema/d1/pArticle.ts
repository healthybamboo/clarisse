import type { Article } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pCategory } from "./pCategory";
import { pMediaOutlet } from "./pMediaOutlet";
import { pTopic } from "./pTopic";

/**
 * 記事の配信投影。対応ドメイン: {@link Article}。
 *
 * 本文（`body_html`）は要約/引用抜粋に留める。`stance_label`=StanceBucket、
 * `stance_summary` は i18n JSON、`published_at` は ISO 8601 UTC。
 * `topic_id`/`media_outlet_id`/`category_id` は {@link pTopic}/{@link pMediaOutlet}/{@link pCategory} を参照する。
 */
export const pArticle = sqliteTable(
  "p_article",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => pTopic.id),
    mediaOutletId: text("media_outlet_id")
      .notNull()
      .references(() => pMediaOutlet.id),
    categoryId: text("category_id")
      .notNull()
      .references(() => pCategory.id),
    title: text("title").notNull(),
    bodyHtml: text("body_html").notNull(),
    sourceUrl: text("source_url").notNull(),
    stanceLabel: text("stance_label").notNull(),
    stanceSummary: text("stance_summary").notNull(),
    publishedAt: text("published_at"),
  },
  (t) => [index("ix_p_article_topic").on(t.topicId)],
);

/** `p_article` の SELECT 行型（{@link pArticle} から派生）。 */
export type PArticleRow = InferSelectModel<typeof pArticle>;
/** `p_article` の INSERT 行型（{@link pArticle} から派生）。 */
export type PArticleInsert = InferInsertModel<typeof pArticle>;
