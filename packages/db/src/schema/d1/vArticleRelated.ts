import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pArticle } from "./pArticle";

/**
 * 記事の「別の立場」リンク用の派生ビュー（写像時に算出）。
 *
 * 導出元: {@link pArticle} + {@link pStance}。ある記事に対し、他媒体の立場（別記事/出典）への
 * リンクを非正規化して持つ。`related_outlet_name`/`related_one_line` は i18n JSON。
 */
export const vArticleRelated = sqliteTable("v_article_related", {
  id: text("id").primaryKey(),
  articleId: text("article_id")
    .notNull()
    .references(() => pArticle.id),
  relatedOutletName: text("related_outlet_name").notNull(),
  relatedBucket: text("related_bucket").notNull(),
  relatedOneLine: text("related_one_line").notNull(),
  relatedSourceUrl: text("related_source_url").notNull(),
  relatedArticleId: text("related_article_id"),
});

/** `v_article_related` の SELECT 行型（{@link vArticleRelated} から派生）。 */
export type VArticleRelatedRow = InferSelectModel<typeof vArticleRelated>;
/** `v_article_related` の INSERT 行型（{@link vArticleRelated} から派生）。 */
export type VArticleRelatedInsert = InferInsertModel<typeof vArticleRelated>;
