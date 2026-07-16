// 配信 D1 の型付き read（Workers 安全）。意見マップ（本体・各媒体の立場ビュー）の取得。
import { asc, eq } from "drizzle-orm";
import {
  type POpinionMapRow,
  pOpinionMap,
  type VOpinionStanceRow,
  vOpinionStance,
} from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * トピックに紐づく意見マップ本体（軸の両極・問い）を読む。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @param topicId - 対象トピックの ID。
 * @returns `p_opinion_map` の行配列。無ければ空配列。
 */
export async function readOpinionMapsByTopic(
  db: ReaderDb,
  topicId: string,
): Promise<POpinionMapRow[]> {
  return db.select().from(pOpinionMap).where(eq(pOpinionMap.topicId, topicId));
}

/**
 * 意見マップに属する各媒体の立場（派生ビュー）を位置の昇順で読む。
 *
 * `v_opinion_stance` は媒体名/種別を非正規化済み。並びは `position_value` 昇順（左＝是正側から）。
 * @param db - {@link ReaderDb}。
 * @param opinionMapId - 対象意見マップの ID。
 * @returns `v_opinion_stance` の行配列（位置の昇順）。
 */
export async function readOpinionStancesByMap(
  db: ReaderDb,
  opinionMapId: string,
): Promise<VOpinionStanceRow[]> {
  return db
    .select()
    .from(vOpinionStance)
    .where(eq(vOpinionStance.opinionMapId, opinionMapId))
    .orderBy(asc(vOpinionStance.positionValue));
}
