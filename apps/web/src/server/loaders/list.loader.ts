// loader = ページ用にデータを束ねる。記事一覧/検索: 記事カードを検索語＋カテゴリで絞り、
// カテゴリ別ファセットを算出する。i18n はカードの解決（resolveTopicCard）で済んでいる。
import type { schema } from "@clarisse/db";
import type { Locale } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { fetchListRows } from "../gateways/list.gateway";
import type { TopicCardView } from "./home.viewModel";
import type { ListData, ListFacet } from "./list.viewModel";
import { resolveTopicCard } from "./topicCard.resolve";

/** 記事一覧/検索の絞り込み条件。 */
export interface ListParams {
  categoryId: string | null;
  query: string;
}

/**
 * 記事カード行を検索語＋カテゴリで絞ってビューモデルへ束ねる（純粋・DB 非依存）。
 *
 * 検索語はタイトル（解決済み）への部分一致（大文字小文字無視）。ファセットの件数は「検索語に
 * 該当するカード」をカテゴリ集計したもの（カテゴリを切り替えても件数が見えるように、カテゴリ
 * 絞り込みより前に数える）。
 * @param rows - `v_topic_card` の行。
 * @param params - 絞り込み条件（{@link ListParams}）。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link ListData}。
 */
export function buildListData(
  rows: schema.VTopicCardRow[],
  params: ListParams,
  locale: Locale,
): ListData {
  const all = rows.map((row) => resolveTopicCard(row, locale));
  const query = params.query.trim();
  const needle = query.toLowerCase();
  const matched = all.filter((card) => needle === "" || card.title.toLowerCase().includes(needle));

  const byCategory = new Map<string, { name: string; count: number }>();
  for (const card of matched) {
    const entry = byCategory.get(card.categoryId) ?? { name: card.categoryName, count: 0 };
    entry.count += 1;
    byCategory.set(card.categoryId, entry);
  }
  const facets: ListFacet[] = [...byCategory.entries()].map(([id, entry]) => ({
    id,
    name: entry.name,
    count: entry.count,
    active: params.categoryId === id,
  }));

  const cards: TopicCardView[] = params.categoryId
    ? matched.filter((card) => card.categoryId === params.categoryId)
    : matched;

  // マストヘッドのナビは検索語に依らない全カテゴリ（初出順）。
  const navCategories = [
    ...new Map(all.map((card) => [card.categoryId, card.categoryName])).entries(),
  ].map(([id, name]) => ({ id, name }));

  return {
    query,
    categoryId: params.categoryId,
    cards,
    total: matched.length,
    facets,
    navCategories,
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
    return buildListData(await fetchListRows(d1), params, locale);
  } catch {
    return {
      query: params.query.trim(),
      categoryId: params.categoryId,
      cards: [],
      total: 0,
      facets: [],
      navCategories: [],
    };
  }
}
