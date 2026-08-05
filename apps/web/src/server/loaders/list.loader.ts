// loader = ページ用にデータを束ねる。記事一覧/検索: gateway が SQL 側で絞って 1 ページぶんを
// 返すので、ここは行 → ビューモデルの解決とページ番号の算出だけを行う（絞り込みはもうしない）。
import type { Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { fetchListRows, type ListRows } from "../gateways/list.gateway";
import type { ListData, ListFacet } from "./list.viewModel";
import { resolveTopicCard } from "./topicCard.resolve";

/** 記事一覧/検索の絞り込み条件。 */
export interface ListParams {
  categoryId: string | null;
  query: string;
  /** 1 始まりのページ番号。 */
  page: number;
}

/**
 * gateway が読んだ行をビューモデルへ束ねる（純粋・DB 非依存）。
 *
 * **絞り込みはしない**——検索語もカテゴリもページ送りも SQL 側で適用済み。ここでやるのは
 * i18n の解決と、ファセット・ページ数の組み立てだけ。
 * @param rows - gateway が読んだ行（{@link ListRows}）。
 * @param params - 絞り込み条件（{@link ListParams}）。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link ListData}。
 */
export function buildListData(rows: ListRows, params: ListParams, locale: Locale): ListData {
  const cards = rows.cards.map((row) => resolveTopicCard(row, locale));
  const countOf = new Map(rows.facets.map((facet) => [facet.categoryId, facet.total]));
  // ファセットは**該当が 1 件以上あるカテゴリだけ**出す（0 件の選択肢を並べても押す意味が無い）。
  const facets: ListFacet[] = rows.categories
    .filter((category) => (countOf.get(category.id) ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      name: t(category.name, locale),
      count: countOf.get(category.id) ?? 0,
      active: params.categoryId === category.id,
    }));
  const navCategories = rows.categories.map((category) => ({
    id: category.id,
    name: t(category.name, locale),
  }));

  // 「いま出している絞り込み」の件数。カテゴリを選んでいればそのカテゴリの件数、無ければ全体。
  const shownTotal =
    params.categoryId === null ? rows.total : (countOf.get(params.categoryId) ?? 0);
  const pageCount = Math.max(1, Math.ceil(shownTotal / rows.pageSize));

  return {
    query: params.query.trim(),
    categoryId: params.categoryId,
    cards,
    total: rows.total,
    facets,
    navCategories,
    page: Math.min(Math.max(1, Math.trunc(params.page)), pageCount),
    pageCount,
    shownTotal,
  };
}

/**
 * 記事一覧/検索データを D1 から取得して束ねる。到達不能などの例外は握って空結果を返す。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param params - 絞り込み条件（{@link ListParams}）。
 * @param locale - 解決するロケール（既定は `en`）。
 * @returns 解決済みの {@link ListData}。
 */
export async function loadListData(
  d1: D1Database,
  params: ListParams,
  locale: Locale = "en",
): Promise<ListData> {
  try {
    const rows = await fetchListRows(d1, {
      query: params.query,
      categoryId: params.categoryId,
      page: params.page,
    });
    return buildListData(rows, params, locale);
  } catch {
    return {
      query: params.query.trim(),
      categoryId: params.categoryId,
      cards: [],
      total: 0,
      facets: [],
      navCategories: [],
      page: 1,
      pageCount: 1,
      shownTotal: 0,
    };
  }
}
