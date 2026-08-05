import type { Issue } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pCategory } from "./pCategory";

/**
 * トピックの配信投影。対応ドメイン: {@link Issue}（設計資料の Topic）。
 *
 * `title`/`lead` は i18n JSON、`published_at` は ISO 8601 UTC。所有の向きと逆に、子側の
 * `category_id` が共有マスタ {@link pCategory} を参照する（ドメインで排除した FK 列がこの層で登場）。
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
    focalEventId: text("focal_event_id"),
    heroImageUrl: text("hero_image_url"),
    heroImageCreditOutlet: text("hero_image_credit_outlet"),
    heroImageCreditUrl: text("hero_image_credit_url"),
    heroImageProvenance: text("hero_image_provenance"),
    publishedAt: text("published_at"),
  },
  (t) => [
    index("ix_p_topic_category").on(t.categoryId),
    // 事象ページから記事を引き当てる経路（readTopicByFocalEvent）。索引が無いと毎回走査になる。
    index("ix_p_topic_focal_event").on(t.focalEventId),
  ],
);

/** `p_topic` の SELECT 行型（{@link pTopic} から派生）。 */
export type PTopicRow = InferSelectModel<typeof pTopic>;
/** `p_topic` の INSERT 行型（{@link pTopic} から派生）。 */
export type PTopicInsert = InferInsertModel<typeof pTopic>;
