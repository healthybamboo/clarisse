// 配信 D1 の型付き read（Workers 安全）。トピック本体とカテゴリの単体取得。
import { eq } from "drizzle-orm";
import { type PCategoryRow, type PTopicRow, pCategory, pTopic } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * slug から公開済みトピック 1 件を読む。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @param slug - URL 用 slug。
 * @returns 該当する `p_topic` 行。無ければ `null`。
 */
export async function readTopicBySlug(db: ReaderDb, slug: string): Promise<PTopicRow | null> {
  const rows = await db.select().from(pTopic).where(eq(pTopic.slug, slug)).limit(1);
  return rows[0] ?? null;
}

/**
 * 焦点事象を中心に据えている代表トピックを 1 件読む（事象中心ページのパンくず・カテゴリに使う）。
 *
 * 1 つの事象を複数のトピックが焦点にしうるが、`/map` ではカテゴリ表示のために代表を 1 つ引く。
 * @param db - {@link ReaderDb}。
 * @param eventId - 焦点に据えられている事象の ID。
 * @returns 該当する `p_topic` 行。無ければ `null`。
 */
export async function readTopicByFocalEvent(
  db: ReaderDb,
  eventId: string,
): Promise<PTopicRow | null> {
  const rows = await db.select().from(pTopic).where(eq(pTopic.focalEventId, eventId)).limit(1);
  return rows[0] ?? null;
}

/**
 * カテゴリ ID からカテゴリ 1 件を読む（パンくず等の表示名・配色に使う）。
 * @param db - {@link ReaderDb}。
 * @param id - カテゴリ ID。
 * @returns 該当する `p_category` 行。無ければ `null`。
 */
export async function readCategoryById(db: ReaderDb, id: string): Promise<PCategoryRow | null> {
  const rows = await db.select().from(pCategory).where(eq(pCategory.id, id)).limit(1);
  return rows[0] ?? null;
}

/**
 * 配信済みカテゴリを全件読む。
 *
 * カテゴリは公開の閉包で「記事が publish されたときに一緒に写る」ものだけが D1 に載る。
 * 件数は高々数十なので全件でよい（記事と違って増え続けない）。
 * @param db - {@link ReaderDb}。
 * @returns `p_category` の行配列。1 件も無ければ空配列。
 */
export async function readCategories(db: ReaderDb): Promise<PCategoryRow[]> {
  return db.select().from(pCategory);
}
