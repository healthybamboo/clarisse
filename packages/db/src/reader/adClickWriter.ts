// 配信 D1 への**書き込み**（Workers から。reader が唯一の書き手）。
// publish 系（admin → D1）とは系統が違うので reader/ に置き、名前で用途を明示する。
import { sql } from "drizzle-orm";
import { mAdClick } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * 直販広告のクリックを 1 件数える（日別カウンタを加算）。
 *
 * 同じ枠・同じ日の行があれば加算し、無ければ 1 で作る（upsert）。**失敗しても呼び出し側は
 * 遷移を止めないこと**——計測が落ちて広告主のリンクへ飛べない方が損害が大きい。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @param slotId - 枠の位置（`AdSlotKey` の値）。
 * @param day - 集計日（`YYYY-MM-DD`・UTC）。
 */
export async function countAdClick(db: ReaderDb, slotId: string, day: string): Promise<void> {
  await db
    .insert(mAdClick)
    .values({ slotId, day, clicks: 1 })
    .onConflictDoUpdate({
      target: [mAdClick.slotId, mAdClick.day],
      set: { clicks: sql`${mAdClick.clicks} + 1` },
    });
}

/**
 * 期間内のクリック数を枠ごとに合計する（admin の CTR 表示用）。
 * @param db - {@link ReaderDb}。
 * @param sinceDay - 集計開始日（`YYYY-MM-DD`・この日を含む）。
 * @returns 枠 ID とクリック数の配列。実績が無ければ空配列。
 */
export async function sumAdClicks(
  db: ReaderDb,
  sinceDay: string,
): Promise<{ slotId: string; clicks: number }[]> {
  return db
    .select({ slotId: mAdClick.slotId, clicks: sql<number>`sum(${mAdClick.clicks})` })
    .from(mAdClick)
    .where(sql`${mAdClick.day} >= ${sinceDay}`)
    .groupBy(mAdClick.slotId);
}
