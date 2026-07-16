// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// i18n（title/question など）はここで t(value, locale) によりサーバ側で解決する（SSR 維持）。
// ビューモデルの型は home.viewModel.ts に分離（ロジックと型定義を混ぜない）。
import type { Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { fetchHomeRows, type HomeRows } from "../gateways/home.gateway";
import type { HomeData } from "./home.viewModel";

/**
 * D1 の行を指定ロケールで解決してトップ表示用に束ねる（純粋・DB 非依存）。
 * @param rows - gateway が読んだ `v_topic_card` / `v_contested_point` の行。
 * @param locale - 解決するロケール（`en` フォールバック）。
 * @returns 解決済みの {@link HomeData}（`error` は `null`）。
 */
export function buildHomeData(rows: HomeRows, locale: Locale): HomeData {
  return {
    topicCards: rows.topicCards.map((row) => ({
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
    })),
    contestedPoints: rows.contestedPoints.map((row) => ({
      opinionMapId: row.opinionMapId,
      topicId: row.topicId,
      question: t(row.question, locale),
      leftRatio: row.leftRatio,
      neutralRatio: row.neutralRatio,
      rightRatio: row.rightRatio,
      analyzedCount: row.analyzedCount,
    })),
    error: null,
  };
}

/**
 * トップページ用データを D1 から取得して解決する。到達不能などの例外は握って `error` に載せる。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param locale - 解決するロケール（既定は `en`）。
 * @returns 解決済みの {@link HomeData}。失敗時は空配列＋`error`。
 */
export async function loadHomeData(d1: D1Database, locale: Locale = "en"): Promise<HomeData> {
  try {
    const rows = await fetchHomeRows(d1);
    return buildHomeData(rows, locale);
  } catch (err) {
    return {
      topicCards: [],
      contestedPoints: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
