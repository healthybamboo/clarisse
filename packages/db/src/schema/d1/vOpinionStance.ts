import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pOpinionMap } from "./pOpinionMap";

/**
 * 意見マップ描画用の派生ビュー（写像時に算出）。
 *
 * 導出元: {@link pStance} + {@link pMediaOutlet}。媒体名/種別を結合済みで持ち、描画時に join しない。
 * `outlet_name`/`one_line` は i18n JSON、`position_value`=-1.0〜+1.0、`bucket`=StanceBucket。
 */
export const vOpinionStance = sqliteTable("v_opinion_stance", {
  id: text("id").primaryKey(),
  opinionMapId: text("opinion_map_id")
    .notNull()
    .references(() => pOpinionMap.id),
  mediaOutletId: text("media_outlet_id").notNull(),
  outletName: text("outlet_name").notNull(),
  outletType: text("outlet_type").notNull(),
  positionValue: real("position_value").notNull(),
  bucket: text("bucket").notNull(),
  oneLine: text("one_line").notNull(),
  sourceUrl: text("source_url").notNull(),
  articleId: text("article_id"),
  // 出典記事の og:image（publish 時に取得。無ければ null）。reader が referrerpolicy=no-referrer で表示。
  imageUrl: text("image_url"),
});

/** `v_opinion_stance` の SELECT 行型（{@link vOpinionStance} から派生）。 */
export type VOpinionStanceRow = InferSelectModel<typeof vOpinionStance>;
/** `v_opinion_stance` の INSERT 行型（{@link vOpinionStance} から派生）。 */
export type VOpinionStanceInsert = InferInsertModel<typeof vOpinionStance>;
