import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pOpinionMap } from "./pOpinionMap";

/**
 * 「割れている issue」バー用の派生ビュー（写像時に算出）。
 *
 * 導出元: {@link pOpinionMap} + {@link pStance}。是正/中立/容認の割合(0.0–1.0)と分析件数を焼き込む。
 * `title` は紐づく issue の見出し（i18n JSON。論点は issue そのもの）、`event_id` は事象への導線用。
 */
export const vContestedPoint = sqliteTable("v_contested_point", {
  opinionMapId: text("opinion_map_id")
    .primaryKey()
    .references(() => pOpinionMap.id),
  eventId: text("event_id").notNull(),
  title: text("title").notNull(),
  leftRatio: real("left_ratio").notNull(),
  neutralRatio: real("neutral_ratio").notNull(),
  rightRatio: real("right_ratio").notNull(),
  analyzedCount: integer("analyzed_count").notNull(),
});

/** `v_contested_point` の SELECT 行型（{@link vContestedPoint} から派生）。 */
export type VContestedPointRow = InferSelectModel<typeof vContestedPoint>;
/** `v_contested_point` の INSERT 行型（{@link vContestedPoint} から派生）。 */
export type VContestedPointInsert = InferInsertModel<typeof vContestedPoint>;
