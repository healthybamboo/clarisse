// 配信 D1 の型付き read（Workers 安全）。ドメイン概念（ページ）は知らない: ビュー単位の汎用読み取り。
//
// **必ず件数を区切って読む。** 全件読みは記事が増えるほど D1 → Worker の転送量が線形に増え、
// rows read（＝走査した行数）もページビューに比例して膨らむ。呼び出し側が「画面に出すぶん」を
// 指定する形にして、読む量を表示量に一致させる。
import { and, desc, eq, sql } from "drizzle-orm";
import { type VTopicCardRow, vTopicCard } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * 記事カードの派生ビュー `v_topic_card` を表示順に、指定件数だけ読む。
 *
 * 並びは「速報（`is_breaking` 降順）→ 公開日時（`published_at` 降順）」で、
 * `ix_v_topic_card_breaking_published` がそのまま使われる（並べ替えの一時 B-tree が要らない）。
 * i18n（`title`/`category_name`）は JSON 文字列のまま返す（ロケール解決は消費側）。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @param limit - 読む件数の上限。
 * @returns `v_topic_card` の行配列。公開済みが無ければ空配列。
 */
export async function readTopicCards(db: ReaderDb, limit: number): Promise<VTopicCardRow[]> {
  return db
    .select()
    .from(vTopicCard)
    .orderBy(desc(vTopicCard.isBreaking), desc(vTopicCard.publishedAt))
    .limit(limit);
}

/**
 * あるカテゴリの記事カードを新しい順に、指定件数だけ読む。
 *
 * カテゴリ別の見出しリスト用。`ix_v_topic_card_category_breaking_published` で絞り込みと並べ替えの
 * 両方が索引だけで済む。
 * @param db - {@link ReaderDb}。
 * @param categoryId - 対象カテゴリの ID。
 * @param limit - 読む件数の上限。
 * @returns `v_topic_card` の行配列。該当が無ければ空配列。
 */
export async function readTopicCardsByCategory(
  db: ReaderDb,
  categoryId: string,
  limit: number,
): Promise<VTopicCardRow[]> {
  return db
    .select()
    .from(vTopicCard)
    .where(eq(vTopicCard.categoryId, categoryId))
    .orderBy(desc(vTopicCard.publishedAt))
    .limit(limit);
}

/**
 * 記事カードの検索条件。
 * @property query - 見出しへの部分一致。空なら絞り込まない。
 * @property categoryId - カテゴリの完全一致。`null` なら絞り込まない。
 * @property limit - 読む件数の上限（1 ページぶん）。
 * @property offset - 読み飛ばす件数（ページング）。
 */
export interface TopicCardSearch {
  query: string;
  categoryId: string | null;
  limit: number;
  offset: number;
}

/**
 * 条件に合う記事カードを表示順に 1 ページぶん読む。
 *
 * **見出しの部分一致は索引が効かない**（`LIKE '%…%'` はどう書いても走査になるうえ、`title` は
 * i18n の JSON 文字列なので前方一致にも意味が無い）。それでも SQL 側で絞る価値はある——
 * 一致しない行を Worker まで運ばずに済み、転送量と解決コストが一致件数ぶんに減る。
 * 走査そのものを無くしたくなったら FTS5 か、解決済みタイトルの列を持つことになる。
 * @param db - {@link ReaderDb}。
 * @param search - 検索条件（{@link TopicCardSearch}）。
 * @returns `v_topic_card` の行配列。該当が無ければ空配列。
 */
export async function searchTopicCards(
  db: ReaderDb,
  search: TopicCardSearch,
): Promise<VTopicCardRow[]> {
  return db
    .select()
    .from(vTopicCard)
    .where(buildSearchWhere(search))
    .orderBy(desc(vTopicCard.isBreaking), desc(vTopicCard.publishedAt))
    .limit(search.limit)
    .offset(search.offset);
}

/**
 * 条件に合う記事カードの総数を数える（ページングの「全 n 件」用）。
 * @param db - {@link ReaderDb}。
 * @param search - 検索条件（`limit`/`offset` は使わない）。
 * @returns 該当件数。
 */
export async function countTopicCards(db: ReaderDb, search: TopicCardSearch): Promise<number> {
  const rows = await db
    .select({ total: sql<number>`count(*)` })
    .from(vTopicCard)
    .where(buildSearchWhere(search));
  return rows[0]?.total ?? 0;
}

/**
 * 検索条件を SQL の WHERE へ組み立てる。
 * @param search - 検索条件。
 * @returns 条件式。絞り込みが無ければ `undefined`（全件が対象）。
 */
function buildSearchWhere(search: TopicCardSearch) {
  const conditions = [];
  const needle = search.query.trim();
  if (needle.length > 0) {
    // `%`/`_`/`\` は LIKE のワイルドカードなので、検索語に含まれていたら文字として扱う。
    const escaped = needle.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`);
    conditions.push(sql`lower(${vTopicCard.title}) LIKE ${`%${escaped}%`} ESCAPE '\\'`);
  }
  if (search.categoryId !== null) {
    conditions.push(eq(vTopicCard.categoryId, search.categoryId));
  }
  if (conditions.length === 0) return undefined;
  return conditions.length === 1 ? conditions[0] : and(...conditions);
}

/**
 * 複数カテゴリの記事カードを、カテゴリごとに指定件数だけ **1 往復で**読む。
 *
 * `db.batch()` は D1 の複数文をまとめて 1 回の呼び出しで流す。カテゴリの数だけ問い合わせを
 * 作るが、往復は 1 回で、各文は `ix_v_topic_card_category_breaking_published` の索引シークになる
 * （走査はカテゴリあたり `perCategory` 行だけ）。
 *
 * **`GROUP BY` では書けない**——GROUP BY は 1 グループを 1 行に畳むので「グループごとに n 行」に
 * ならない。ウィンドウ関数（`ROW_NUMBER() OVER (PARTITION BY …)`）なら 1 文で書けるが、
 * パーティション分割のため**全件走査**になる（EXPLAIN QUERY PLAN で確認した）。読む行を
 * 表示するぶんだけに保ちたいので、こちらを採る。
 * @param db - {@link ReaderDb}。
 * @param categoryIds - 対象カテゴリの ID（並びはそのまま結果の並びになる）。
 * @param perCategory - 1 カテゴリあたりの件数。
 * @returns カテゴリ ID と同じ並びの、カテゴリごとの行配列。カテゴリが空なら空配列。
 */
export async function readTopicCardsByCategories(
  db: ReaderDb,
  categoryIds: readonly string[],
  perCategory: number,
): Promise<VTopicCardRow[][]> {
  if (categoryIds.length === 0) return [];
  const queries = categoryIds.map((categoryId) =>
    db
      .select()
      .from(vTopicCard)
      .where(eq(vTopicCard.categoryId, categoryId))
      .orderBy(desc(vTopicCard.publishedAt))
      .limit(perCategory),
  );
  // batch は「1 文以上」の tuple を要求するので、空でないことを確かめてから渡す。
  const [first, ...rest] = queries;
  return db.batch([first, ...rest]) as Promise<VTopicCardRow[][]>;
}

/**
 * サイトマップ用に、記事の URL 生成に要る列だけを全件読む。
 *
 * **ここだけは全件でよい**——サイトマップは公開している URL を漏れなく載せるものなので、
 * 件数を区切ると URL が欠ける。代わりに**列を絞って**行を小さくする（見出しや画像 URL は要らない）。
 * @param db - {@link ReaderDb}。
 * @returns slug・公開日時・カテゴリ ID の配列。公開済みが無ければ空配列。
 */
export async function readTopicSitemapRows(
  db: ReaderDb,
): Promise<{ slug: string; publishedAt: string | null; categoryId: string }[]> {
  return db
    .select({
      slug: vTopicCard.slug,
      publishedAt: vTopicCard.publishedAt,
      categoryId: vTopicCard.categoryId,
    })
    .from(vTopicCard)
    .orderBy(desc(vTopicCard.publishedAt));
}

/**
 * 検索語に該当する記事をカテゴリ別に数える（ファセット用）。
 *
 * **ここは `GROUP BY` が正しい道具**——1 カテゴリを 1 行（件数）に畳む集計なので、
 * 「グループごとに n 行」を取りたかったカード一覧とは要件が違う。カテゴリの絞り込みは
 * 掛けない（カテゴリを切り替えても他カテゴリの件数が見えるように、絞り込み前に数える）。
 * @param db - {@link ReaderDb}。
 * @param query - 見出しへの部分一致。空なら全件が対象。
 * @returns カテゴリ ID と件数の配列。該当が無ければ空配列。
 */
export async function countTopicCardsByCategory(
  db: ReaderDb,
  query: string,
): Promise<{ categoryId: string; total: number }[]> {
  return db
    .select({ categoryId: vTopicCard.categoryId, total: sql<number>`count(*)` })
    .from(vTopicCard)
    .where(buildSearchWhere({ query, categoryId: null, limit: 0, offset: 0 }))
    .groupBy(vTopicCard.categoryId);
}
