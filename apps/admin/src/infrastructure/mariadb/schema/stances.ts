import type { Stance, StanceBucket } from "@clarisse/domain";
import { double, index, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { articles } from "./articles.ts";
import { opinionMaps } from "./opinionMaps.ts";
import { outlets } from "./outlets.ts";

/**
 * 編集元(MariaDB): 立場（意見マップ上の 1 媒体の位置）。対応ドメイン: {@link Stance}。
 *
 * `position_value`=-1.0〜+1.0、`bucket`=StanceBucket、`one_line` は i18n（JSON）。公開状態は所有元の
 * {@link opinionMaps} に従う。`media_outlet_id`/`article_id` は {@link outlets}/{@link articles} を参照。
 */
export const stances = mysqlTable(
  "stances",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    opinionMapId: varchar("opinion_map_id", { length: 36 })
      .notNull()
      .references(() => opinionMaps.id),
    mediaOutletId: varchar("media_outlet_id", { length: 36 })
      .notNull()
      .references(() => outlets.id),
    positionValue: double("position_value").notNull(),
    bucket: varchar("bucket", { length: 8 }).$type<StanceBucket>().notNull(),
    oneLine: text("one_line").notNull(),
    articleId: varchar("article_id", { length: 36 }).references(() => articles.id),
    sourceUrl: varchar("source_url", { length: 2048 }).notNull(),
  },
  (t) => [index("ix_stances_opinion_map").on(t.opinionMapId)],
);
