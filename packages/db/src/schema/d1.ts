// D1（配信）スキーマの唯一の定義（ここで 1 度だけ定義する）。
// ここを変更 → `pnpm --filter @clarisse/db db:generate` で migration を生成 →
// wrangler d1 migrations apply で適用。手書き DDL / 手書き型は作らない。
//
// 規約: id=TEXT / bool=INTEGER(0|1) / i18n=TEXT(JSON) / 時刻=TEXT(ISO8601)。
// D1 は「公開済みの参照的に閉じた部分集合」（配信キャッシュ）。編集元(MariaDB) の provenance/
// 下書き・内部項目は写さず、公開済みの行だけを同型（p_*）で持つ。月次シャーディングは MVP 対象外
// （単一 D1）。派生ビュー v_* は別 issue で追加する。
//
// 所有の向きと FK の向きは逆になる（親が子を持つ ↔ 多側の子が親 ID を持つ）。ドメインで意図的に
// 排除した `topicId` 等の外部キー列は、この層で初めて登場する。

import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  index,
  integer,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/**
 * 記事カテゴリ（共有マスタ）。`name` は i18n JSON。
 */
export const pCategory = sqliteTable("p_category", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  colorToken: text("color_token").notNull(),
});

/**
 * 報道ソース（媒体・共有マスタ）。`name` は i18n JSON、`type` は MediaType の値。
 */
export const pMediaOutlet = sqliteTable("p_media_outlet", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  type: text("type").notNull(),
});

/**
 * トピック（=Issue）。`title`/`lead` は i18n JSON、`published_at` は ISO 8601 UTC。
 */
export const pTopic = sqliteTable(
  "p_topic",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    categoryId: text("category_id")
      .notNull()
      .references(() => pCategory.id),
    title: text("title").notNull(),
    lead: text("lead").notNull(),
    publishedAt: text("published_at"),
  },
  (t) => [index("ix_p_topic_category").on(t.categoryId)],
);

/**
 * 因果マップ（Topic に 1:1 内包）。`focal_node_id` は焦点ノードへの非正規化ポインタ。
 */
export const pCausalMap = sqliteTable("p_causal_map", {
  id: text("id").primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .unique()
    .references(() => pTopic.id),
  focalNodeId: text("focal_node_id").notNull(),
});

/**
 * 因果ノード。`position`=NodePosition、`epistemic_label`=EpistemicLabel、`confidence`=0–100 整数。
 * `parent_id` は自己関連（ルートは NULL）。
 */
export const pCausalNode = sqliteTable(
  "p_causal_node",
  {
    id: text("id").primaryKey(),
    causalMapId: text("causal_map_id")
      .notNull()
      .references(() => pCausalMap.id),
    position: text("position").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    confidence: integer("confidence").notNull(),
    epistemicLabel: text("epistemic_label").notNull(),
    parentId: text("parent_id").references((): AnySQLiteColumn => pCausalNode.id),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [index("ix_p_causal_node_map").on(t.causalMapId)],
);

/**
 * 因果エッジ。`weight`=0.0–1.0（描画では線の太さ）。from/to は同一マップ内のノード。
 */
export const pCausalEdge = sqliteTable(
  "p_causal_edge",
  {
    id: text("id").primaryKey(),
    causalMapId: text("causal_map_id")
      .notNull()
      .references(() => pCausalMap.id),
    fromNodeId: text("from_node_id")
      .notNull()
      .references(() => pCausalNode.id),
    toNodeId: text("to_node_id")
      .notNull()
      .references(() => pCausalNode.id),
    weight: real("weight").notNull(),
  },
  (t) => [index("ix_p_causal_edge_map").on(t.causalMapId)],
);

/**
 * 意見マップ。`region_id` で配信国スコープ。`question`/`left_pole`/`right_pole` は i18n JSON。
 */
export const pOpinionMap = sqliteTable(
  "p_opinion_map",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => pTopic.id),
    regionId: text("region_id").notNull(),
    question: text("question").notNull(),
    leftPole: text("left_pole").notNull(),
    rightPole: text("right_pole").notNull(),
  },
  (t) => [index("ix_p_opinion_map_topic").on(t.topicId)],
);

/**
 * 立場（意見マップ上の 1 媒体の位置）。`position_value`=-1.0〜+1.0、`bucket`=StanceBucket。
 * `one_line` は i18n JSON、`article_id` は出典記事（任意）。
 */
export const pStance = sqliteTable(
  "p_stance",
  {
    id: text("id").primaryKey(),
    opinionMapId: text("opinion_map_id")
      .notNull()
      .references(() => pOpinionMap.id),
    mediaOutletId: text("media_outlet_id")
      .notNull()
      .references(() => pMediaOutlet.id),
    positionValue: real("position_value").notNull(),
    bucket: text("bucket").notNull(),
    oneLine: text("one_line").notNull(),
    articleId: text("article_id"),
    sourceUrl: text("source_url").notNull(),
  },
  (t) => [index("ix_p_stance_opinion_map").on(t.opinionMapId)],
);

/**
 * 記事。本文（`body_html`）は要約/引用抜粋に留める。`stance_label`=StanceBucket、
 * `stance_summary` は i18n JSON、`published_at` は ISO 8601 UTC。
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

/** `p_category` の SELECT 行型（{@link pCategory} から派生）。 */
export type PCategoryRow = InferSelectModel<typeof pCategory>;
/** `p_category` の INSERT 行型（{@link pCategory} から派生）。 */
export type PCategoryInsert = InferInsertModel<typeof pCategory>;

/** `p_media_outlet` の SELECT 行型（{@link pMediaOutlet} から派生）。 */
export type PMediaOutletRow = InferSelectModel<typeof pMediaOutlet>;
/** `p_media_outlet` の INSERT 行型（{@link pMediaOutlet} から派生）。 */
export type PMediaOutletInsert = InferInsertModel<typeof pMediaOutlet>;

/** `p_topic` の SELECT 行型（{@link pTopic} から派生）。 */
export type PTopicRow = InferSelectModel<typeof pTopic>;
/** `p_topic` の INSERT 行型（{@link pTopic} から派生）。 */
export type PTopicInsert = InferInsertModel<typeof pTopic>;

/** `p_causal_map` の SELECT 行型（{@link pCausalMap} から派生）。 */
export type PCausalMapRow = InferSelectModel<typeof pCausalMap>;
/** `p_causal_map` の INSERT 行型（{@link pCausalMap} から派生）。 */
export type PCausalMapInsert = InferInsertModel<typeof pCausalMap>;

/** `p_causal_node` の SELECT 行型（{@link pCausalNode} から派生）。 */
export type PCausalNodeRow = InferSelectModel<typeof pCausalNode>;
/** `p_causal_node` の INSERT 行型（{@link pCausalNode} から派生）。 */
export type PCausalNodeInsert = InferInsertModel<typeof pCausalNode>;

/** `p_causal_edge` の SELECT 行型（{@link pCausalEdge} から派生）。 */
export type PCausalEdgeRow = InferSelectModel<typeof pCausalEdge>;
/** `p_causal_edge` の INSERT 行型（{@link pCausalEdge} から派生）。 */
export type PCausalEdgeInsert = InferInsertModel<typeof pCausalEdge>;

/** `p_opinion_map` の SELECT 行型（{@link pOpinionMap} から派生）。 */
export type POpinionMapRow = InferSelectModel<typeof pOpinionMap>;
/** `p_opinion_map` の INSERT 行型（{@link pOpinionMap} から派生）。 */
export type POpinionMapInsert = InferInsertModel<typeof pOpinionMap>;

/** `p_stance` の SELECT 行型（{@link pStance} から派生）。 */
export type PStanceRow = InferSelectModel<typeof pStance>;
/** `p_stance` の INSERT 行型（{@link pStance} から派生）。 */
export type PStanceInsert = InferInsertModel<typeof pStance>;

/** `p_article` の SELECT 行型（{@link pArticle} から派生）。 */
export type PArticleRow = InferSelectModel<typeof pArticle>;
/** `p_article` の INSERT 行型（{@link pArticle} から派生）。 */
export type PArticleInsert = InferInsertModel<typeof pArticle>;
