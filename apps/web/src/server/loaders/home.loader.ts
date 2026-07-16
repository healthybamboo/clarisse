// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// i18n（title/question など）はここで t(value, locale) によりサーバ側で解決する（SSR 維持）。
// ビューモデルの型は home.viewModel.ts に分離（ロジックと型定義を混ぜない）。

import type { schema } from "@clarisse/db";
import type { Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { fetchHomeRows, type HomeRows } from "../gateways/home.gateway";
import type {
  CategoryGroup,
  ContestedPointView,
  HomeData,
  NavCategory,
  RankingItem,
  TopicCardView,
} from "./home.viewModel";

/** 「いま読まれている」に載せる最大件数（プレースホルダ）。 */
const RANKING_LIMIT = 5;

/**
 * `v_topic_card` の行を指定ロケールで記事カードのビューモデルへ解決する。
 * @param row - `v_topic_card` の行。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link TopicCardView}。
 */
function toTopicCard(row: schema.VTopicCardRow, locale: Locale): TopicCardView {
  return {
    topicId: row.topicId,
    slug: row.slug,
    title: t(row.title, locale),
    categoryId: row.categoryId,
    categoryName: t(row.categoryName, locale),
    categoryColorToken: row.categoryColorToken,
    leadCauseConfidence: row.leadCauseConfidence,
    leadFutureConfidence: row.leadFutureConfidence,
    isBreaking: row.isBreaking === 1,
    publishedAt: row.publishedAt,
  };
}

/**
 * 記事カードをカテゴリごとにまとめる（初出順を維持）。
 * @param cards - 解決済みの記事カード。
 * @returns カテゴリ別グループの配列。
 */
function groupByCategory(cards: TopicCardView[]): CategoryGroup[] {
  const groups = new Map<string, CategoryGroup>();
  for (const card of cards) {
    const group = groups.get(card.categoryId);
    if (group) {
      group.cards.push(card);
    } else {
      groups.set(card.categoryId, {
        categoryId: card.categoryId,
        categoryName: card.categoryName,
        colorToken: card.categoryColorToken,
        cards: [card],
      });
    }
  }
  return [...groups.values()];
}

/**
 * D1 の行を指定ロケールで解決してトップ表示用に束ねる（純粋・DB 非依存）。
 *
 * 先頭を hero、`isBreaking` の先頭を速報バー、残りをストーリーグリッドに割り当て、カテゴリ別
 * 見出しとナビも算出する。ランキングは器（`v_ranking_entry`）未整備のため公開トピックからの
 * プレースホルダ（§7 で置換）。
 * @param rows - gateway が読んだ `v_topic_card` / `v_contested_point` の行。
 * @param locale - 解決するロケール（`en` フォールバック）。
 * @returns 解決済みの {@link HomeData}（`error` は `null`）。
 */
export function buildHomeData(rows: HomeRows, locale: Locale): HomeData {
  const cards = rows.topicCards.map((row) => toTopicCard(row, locale));
  const hero = cards[0] ?? null;
  const breaking = cards.find((card) => card.isBreaking) ?? null;
  const stories = hero ? cards.filter((card) => card.topicId !== hero.topicId) : [];
  const categoryGroups = groupByCategory(cards);
  const categories: NavCategory[] = categoryGroups.map((group) => ({
    id: group.categoryId,
    name: group.categoryName,
  }));
  const ranking: RankingItem[] = cards.slice(0, RANKING_LIMIT).map((card, index) => ({
    rank: index + 1,
    slug: card.slug,
    title: card.title,
    source: card.categoryName,
  }));
  const contestedPoints: ContestedPointView[] = rows.contestedPoints.map((row) => ({
    opinionMapId: row.opinionMapId,
    topicId: row.topicId,
    question: t(row.question, locale),
    leftRatio: row.leftRatio,
    neutralRatio: row.neutralRatio,
    rightRatio: row.rightRatio,
    analyzedCount: row.analyzedCount,
  }));

  return {
    hero,
    breaking,
    stories,
    categoryGroups,
    ranking,
    contestedPoints,
    categories,
    error: null,
  };
}

/**
 * トップページ用データを D1 から取得して解決する。到達不能などの例外は握って `error` に載せる。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param locale - 解決するロケール（既定は `en`）。
 * @returns 解決済みの {@link HomeData}。失敗時は空＋`error`。
 */
export async function loadHomeData(d1: D1Database, locale: Locale = "en"): Promise<HomeData> {
  try {
    const rows = await fetchHomeRows(d1);
    return buildHomeData(rows, locale);
  } catch (err) {
    return {
      hero: null,
      breaking: null,
      stories: [],
      categoryGroups: [],
      ranking: [],
      contestedPoints: [],
      categories: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
