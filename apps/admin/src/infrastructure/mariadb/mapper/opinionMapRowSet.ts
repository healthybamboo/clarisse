// OpinionMap 集約 ↔ 編集元(MariaDB) 行の変換で使う行セット DTO と行型。集約は opinion_maps ＋
// stances の複数テーブルに跨るため、入出力をこの中間型にまとめて Mapper<S,T> の単一ソース契約に載せる。
import type { opinionMaps, stances } from "../schema/index.ts";

/** `opinion_maps` の SELECT 行型。 */
export type OpinionMapRow = typeof opinionMaps.$inferSelect;
/** `opinion_maps` の INSERT 行型。 */
export type NewOpinionMap = typeof opinionMaps.$inferInsert;
/** `stances` の SELECT 行型。 */
export type StanceRow = typeof stances.$inferSelect;
/** `stances` の INSERT 行型。 */
export type NewStance = typeof stances.$inferInsert;

/**
 * 1 つの OpinionMap 集約を構成する編集元の行（読み取り用）。
 * @property opinionMap - 意見マップ行。
 * @property stances - 立場行の配列。
 */
export interface OpinionMapRowSet {
  opinionMap: OpinionMapRow;
  stances: StanceRow[];
}

/**
 * 1 つの OpinionMap 集約を永続化するための挿入行一式（書き込み用）。
 * @property opinionMap - 意見マップ挿入行。
 * @property stances - 立場挿入行の配列。
 */
export interface OpinionMapRowSetInsert {
  opinionMap: NewOpinionMap;
  stances: NewStance[];
}
