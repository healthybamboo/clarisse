// 配信 D1 の型付き read（Workers 安全）。広告枠は位置ごとに 1 行しかないので全件でよい。
import { type PAdSlotRow, pAdSlot } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * 広告枠の設定を全件読む。
 *
 * 行は枠の数だけ（高々数行）なので、キーで個別に引かず 1 回で読んで消費側が引き当てる。
 * ページごとに 1 枠しか使わなくても、往復を増やすより安い。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @returns `p_ad_slot` の行配列。設定が無ければ空配列（＝どの枠も既定の扱い）。
 */
export async function readAdSlots(db: ReaderDb): Promise<PAdSlotRow[]> {
  return db.select().from(pAdSlot);
}
