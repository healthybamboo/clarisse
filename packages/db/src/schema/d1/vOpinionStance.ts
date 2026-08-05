import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pOpinionMap } from "./pOpinionMap";

/**
 * 意見マップ描画用の派生ビュー（写像時に算出）。
 *
 * 導出元: {@link pStance} + {@link pMediaOutlet}。媒体名/種別/リージョンを結合済みで持ち、描画時に
 * join しない。`outlet_name`/`one_line` は i18n JSON、`position_value`=-1.0〜+1.0、`bucket`=StanceBucket。
 * `outlet_region_code` は媒体の配信リージョン（reader が読者リージョンで立場を出し分けるのに使う）。
 */
export const vOpinionStance = sqliteTable(
  "v_opinion_stance",
  {
    id: text("id").primaryKey(),
    opinionMapId: text("opinion_map_id")
      .notNull()
      .references(() => pOpinionMap.id),
    mediaOutletId: text("media_outlet_id").notNull(),
    outletName: text("outlet_name").notNull(),
    outletType: text("outlet_type").notNull(),
    outletRegionCode: text("outlet_region_code").notNull().default("INTL"),
    positionValue: real("position_value").notNull(),
    bucket: text("bucket").notNull(),
    oneLine: text("one_line").notNull(),
    sourceUrl: text("source_url").notNull(),
    articleId: text("article_id"),
    // 出典記事の og:image（publish 時に取得。無ければ null）。reader が referrerpolicy=no-referrer で表示。
    imageUrl: text("image_url"),
  },
  // 記事ページは意見マップごとに立場を引く。索引が無いとそのたびフルスキャンになる
  // （EXPLAIN QUERY PLAN で確認）。
  (t) => [index("ix_v_opinion_stance_map").on(t.opinionMapId)],
);

/** `v_opinion_stance` の SELECT 行型（{@link vOpinionStance} から派生）。 */
export type VOpinionStanceRow = InferSelectModel<typeof vOpinionStance>;
/** `v_opinion_stance` の INSERT 行型（{@link vOpinionStance} から派生）。 */
export type VOpinionStanceInsert = InferInsertModel<typeof vOpinionStance>;
