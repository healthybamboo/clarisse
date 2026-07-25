import type { OpinionMap } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pEvent } from "./pEvent";

/**
 * 意見マップの配信投影。対応ドメイン: {@link OpinionMap}。
 *
 * `region_id` で配信国スコープ。`question`/`left_pole`/`right_pole` は i18n JSON。
 * `event_id` は {@link pEvent} を参照する。
 */
export const pOpinionMap = sqliteTable(
  "p_opinion_map",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => pEvent.id),
    regionId: text("region_id").notNull(),
    question: text("question").notNull(),
    leftPole: text("left_pole").notNull(),
    rightPole: text("right_pole").notNull(),
  },
  (t) => [index("ix_p_opinion_map_event").on(t.eventId)],
);

/** `p_opinion_map` の SELECT 行型（{@link pOpinionMap} から派生）。 */
export type POpinionMapRow = InferSelectModel<typeof pOpinionMap>;
/** `p_opinion_map` の INSERT 行型（{@link pOpinionMap} から派生）。 */
export type POpinionMapInsert = InferInsertModel<typeof pOpinionMap>;
