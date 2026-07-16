// 配信 D1 の型付き read（Workers 安全）。「いま読まれている」ランキングの取得。
import { asc } from "drizzle-orm";
import { type VRankingEntryRow, vRankingEntry } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * ランキングの派生ビュー `v_ranking_entry` を順位の昇順で読む。
 *
 * 当面は編集ピック/ダミーで投入する「器」（閲覧数ベースの本実装は §7 で差し替え）。空なら消費側が
 * トピックカードからのフォールバックを使う想定。`title`/`source_name` は i18n JSON のまま返す。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @returns `v_ranking_entry` の行配列（`rank` 昇順）。無ければ空配列。
 */
export async function readRankingEntries(db: ReaderDb): Promise<VRankingEntryRow[]> {
  return db.select().from(vRankingEntry).orderBy(asc(vRankingEntry.rank));
}
