// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し行型で返す。
//
// **絞り込みと件数の区切りは SQL 側で行う。** 以前は全件を読んでメモリで絞っていたが、記事が
// 増えるほど転送量と rows read がページビューに比例して膨らむ。1 ページぶんだけを読む。
import {
  countTopicCards,
  countTopicCardsByCategory,
  createReaderDb,
  readCategories,
  type schema,
  searchTopicCards,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** 1 ページに出す記事数。 */
export const LIST_PAGE_SIZE = 24;

/** 記事一覧/検索の絞り込み条件（検証済み）。 */
export interface ListQuery {
  query: string;
  categoryId: string | null;
  /** 1 始まりのページ番号。 */
  page: number;
}

/**
 * 記事一覧/検索に必要な D1 の生行（i18n は JSON 文字列のまま。解決は loader）。
 * @property cards 1 ページぶんの記事カード。
 * @property total 検索語に該当する総件数（**カテゴリ絞り込み前**）。
 * @property facets カテゴリ別の該当件数。
 * @property categories 配信済みカテゴリ（ナビ用）。
 * @property pageSize 1 ページの件数（ページ番号の計算に使う）。
 */
export interface ListRows {
  cards: schema.VTopicCardRow[];
  total: number;
  facets: { categoryId: string; total: number }[];
  categories: schema.PCategoryRow[];
  pageSize: number;
}

/**
 * 記事一覧/検索に要る行を D1 から型付きで読む。
 *
 * カード（1 ページぶん）・総件数・カテゴリ別件数・カテゴリ一覧を並行して引く。カテゴリ別件数は
 * `GROUP BY` の集計で、カバリングインデックスだけで済む。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param query - 絞り込み条件（{@link ListQuery}）。
 * @returns 表示に要る行を束ねた {@link ListRows}。
 */
export async function fetchListRows(d1: D1Database, query: ListQuery): Promise<ListRows> {
  const db = createReaderDb(d1);
  const page = Math.max(1, Math.trunc(query.page));
  const search = {
    query: query.query,
    categoryId: query.categoryId,
    limit: LIST_PAGE_SIZE,
    offset: (page - 1) * LIST_PAGE_SIZE,
  };
  const [cards, total, facets, categories] = await Promise.all([
    searchTopicCards(db, search),
    // 総件数は**カテゴリ絞り込み前**で数える（「すべて」の件数を出すため）。
    countTopicCards(db, { ...search, categoryId: null }),
    countTopicCardsByCategory(db, query.query),
    readCategories(db),
  ]);
  return { cards, total, facets, categories, pageSize: LIST_PAGE_SIZE };
}
