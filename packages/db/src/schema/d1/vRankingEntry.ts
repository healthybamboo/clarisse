import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { pTopic } from "./pTopic";

/**
 * ランキング用の派生ビュー（順位・タイトル・出典名）。
 *
 * 導出元: 閲覧数 ＋ 編集ピック（§7 エンゲージメント計測）。**エンゲージメント/ランキングは MVP 対象外**
 * のため、当面は編集ピック/ダミーで投入する「器」。閲覧数ベースの本実装は §7 で差し替える。
 * 導線は {@link pTopic}。`title`/`source_name` は i18n JSON。
 */
export const vRankingEntry = sqliteTable("v_ranking_entry", {
  id: text("id").primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .references(() => pTopic.id),
  rank: integer("rank").notNull(),
  title: text("title").notNull(),
  sourceName: text("source_name"),
});

/** `v_ranking_entry` の SELECT 行型（{@link vRankingEntry} から派生）。 */
export type VRankingEntryRow = InferSelectModel<typeof vRankingEntry>;
/** `v_ranking_entry` の INSERT 行型（{@link vRankingEntry} から派生）。 */
export type VRankingEntryInsert = InferInsertModel<typeof vRankingEntry>;
