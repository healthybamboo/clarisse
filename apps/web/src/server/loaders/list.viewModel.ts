// 記事一覧/検索ページのビューモデル（表示用に解決済みの型）。
import type { NavCategory, TopicCardView } from "./home.viewModel";

/**
 * カテゴリ絞り込みファセット 1 件。
 * @property id カテゴリ ID。
 * @property name カテゴリ表示名（ロケール解決済み）。
 * @property count そのカテゴリの該当件数（現在の検索語に対して）。
 * @property active 現在選択中か。
 */
export interface ListFacet {
  id: string;
  name: string;
  count: number;
  active: boolean;
}

/**
 * 記事一覧/検索の表示データ（すべてロケール解決済み）。
 * @property query 検索語（空なら全件）。
 * @property categoryId 絞り込み中のカテゴリ ID。無指定なら `null`（すべて）。
 * @property cards 結果の記事カード（検索語＋カテゴリで絞った後、新着順）。
 * @property total 検索語に該当する総件数（カテゴリ絞り込み前＝「すべて」の件数）。
 * @property facets カテゴリ別ファセット（現在の検索語に対する件数つき）。
 * @property navCategories マストヘッドのカテゴリナビ（検索語に依らない全カテゴリ）。
 */
export interface ListData {
  query: string;
  categoryId: string | null;
  cards: TopicCardView[];
  total: number;
  facets: ListFacet[];
  navCategories: NavCategory[];
}
