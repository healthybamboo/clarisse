// 配信 D1 の型付き read（Workers 安全）。ドメイン概念（ページ）は知らない: ビュー単位の汎用読み取り。
import { desc } from "drizzle-orm";
import { type VTopicCardRow, vTopicCard } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * 記事カードの派生ビュー `v_topic_card` を全件、表示順で読む。
 *
 * 並びは「速報（`is_breaking` 降順）→ 公開日時（`published_at` 降順）」。i18n（`title`/
 * `category_name`）は JSON 文字列のまま返す（ロケール解決は消費側）。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @returns `v_topic_card` の行配列。公開済みが無ければ空配列。
 */
export async function readTopicCards(db: ReaderDb): Promise<VTopicCardRow[]> {
  return db
    .select()
    .from(vTopicCard)
    .orderBy(desc(vTopicCard.isBreaking), desc(vTopicCard.publishedAt));
}
