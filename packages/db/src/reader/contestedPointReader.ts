// 配信 D1 の型付き read（Workers 安全）。ビュー単位の汎用読み取り。
import { desc } from "drizzle-orm";
import { type VContestedPointRow, vContestedPoint } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * 「割れている issue」の派生ビュー `v_contested_point` を全件、分析件数の多い順で読む。
 *
 * i18n（`title`）は JSON 文字列のまま返す（ロケール解決は消費側）。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @returns `v_contested_point` の行配列。無ければ空配列。
 */
export async function readContestedPoints(db: ReaderDb): Promise<VContestedPointRow[]> {
  return db.select().from(vContestedPoint).orderBy(desc(vContestedPoint.analyzedCount));
}
