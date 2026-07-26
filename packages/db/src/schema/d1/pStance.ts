import type { Stance } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pMediaOutlet } from "./pMediaOutlet";
import { pOpinionMap } from "./pOpinionMap";

/**
 * 立場（意見マップ上の 1 媒体の位置）の配信投影。対応ドメイン: {@link Stance}。
 *
 * `position_value`=-1.0〜+1.0、`bucket`=StanceBucket、`one_line` は i18n JSON、
 * `article_id` は出典記事（任意）。`opinion_map_id`/`media_outlet_id` は
 * {@link pOpinionMap}/{@link pMediaOutlet} を参照する。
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
    // 出典記事の og:image（publish 時に取得して保存。取れなければ null）。
    imageUrl: text("image_url"),
  },
  (t) => [index("ix_p_stance_opinion_map").on(t.opinionMapId)],
);

/** `p_stance` の SELECT 行型（{@link pStance} から派生）。 */
export type PStanceRow = InferSelectModel<typeof pStance>;
/** `p_stance` の INSERT 行型（{@link pStance} から派生）。 */
export type PStanceInsert = InferInsertModel<typeof pStance>;
