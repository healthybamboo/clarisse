import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pTopic } from "./pTopic";

/**
 * トップの記事カード用の派生ビュー（写像時に算出・非正規化）。
 *
 * 導出元: {@link pTopic} + {@link pCausalNode}（代表確率）+ {@link pCategory}（名称/配色）。
 * カテゴリ名・カラー・原因/未来の代表確率・速報フラグを焼き込み、トップは join 無しで読める。
 * `title`/`category_name` は i18n JSON、`is_breaking` は 0|1、確率は 0–100 整数（無ければ NULL）。
 */
export const vTopicCard = sqliteTable(
  "v_topic_card",
  {
    topicId: text("topic_id")
      .primaryKey()
      .references(() => pTopic.id),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    categoryId: text("category_id").notNull(),
    categoryName: text("category_name").notNull(),
    categoryColorToken: text("category_color_token").notNull(),
    heroImageUrl: text("hero_image_url"),
    heroImageCreditOutlet: text("hero_image_credit_outlet"),
    heroImageCreditUrl: text("hero_image_credit_url"),
    heroImageProvenance: text("hero_image_provenance"),
    leadCauseConfidence: integer("lead_cause_confidence"),
    leadFutureConfidence: integer("lead_future_confidence"),
    isBreaking: integer("is_breaking").notNull(),
    publishedAt: text("published_at"),
  },
  // reader は**必ず「速報 → 公開日の新しい順」の全件**で読む（readTopicCards）。列の順を
  // 実クエリに合わせないと索引が選ばれず、フルスキャン＋一時 B-tree のままになる
  // （published_at 単独の索引では効かないことを EXPLAIN QUERY PLAN で確認した）。
  //
  // カテゴリ別の見出しリストと一覧の絞り込みは `category_id` で引き、**トップと同じ並び**
  // （速報 → 新しい順）で並べる。`(category_id, published_at)` だと絞り込みは索引で済むが
  // `is_breaking` が並べ替えの先頭に来るぶん一時 B-tree が残り、そのカテゴリの記事が増える
  // ほど並べ替える行数が伸びる。並び順そのままの複合にして索引だけで完結させる。
  (t) => [
    index("ix_v_topic_card_breaking_published").on(t.isBreaking, t.publishedAt),
    index("ix_v_topic_card_category_breaking_published").on(
      t.categoryId,
      t.isBreaking,
      t.publishedAt,
    ),
  ],
);

/** `v_topic_card` の SELECT 行型（{@link vTopicCard} から派生）。 */
export type VTopicCardRow = InferSelectModel<typeof vTopicCard>;
/** `v_topic_card` の INSERT 行型（{@link vTopicCard} から派生）。 */
export type VTopicCardInsert = InferInsertModel<typeof vTopicCard>;
