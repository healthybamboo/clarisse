// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// i18n（title/question など）はここで t(value, locale) によりサーバ側で解決する（SSR 維持）。
import type { Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { fetchHomeRows, type HomeRows } from "../gateways/home.gateway";

/**
 * トップの記事カード（ロケール解決済み）。
 * @property topicId トピック ID（因果マップ等への導線）。
 * @property slug URL 用 slug。
 * @property title 表示タイトル（ロケール解決済み）。
 * @property categoryId カテゴリ ID。
 * @property categoryName カテゴリ表示名（ロケール解決済み）。
 * @property categoryColorToken カテゴリ配色トークン（テーマ変数名）。
 * @property leadCauseConfidence 代表的な原因の確信度（0–100）。無ければ `null`。
 * @property leadFutureConfidence 代表的な未来の確信度（0–100）。無ければ `null`。
 * @property isBreaking 速報か。
 * @property publishedAt 公開日時（ISO 8601 UTC）。無ければ `null`。
 */
export interface TopicCardView {
  topicId: string;
  slug: string;
  title: string;
  categoryId: string;
  categoryName: string;
  categoryColorToken: string;
  leadCauseConfidence: number | null;
  leadFutureConfidence: number | null;
  isBreaking: boolean;
  publishedAt: string | null;
}

/**
 * 「割れている論点」バー（ロケール解決済み）。
 * @property opinionMapId 意見マップ ID。
 * @property topicId 紐づくトピック ID（導線用）。
 * @property question 論点の問い（ロケール解決済み）。
 * @property leftRatio 是正寄りの割合（0.0–1.0）。
 * @property neutralRatio 中立の割合（0.0–1.0）。
 * @property rightRatio 容認寄りの割合（0.0–1.0）。
 * @property analyzedCount 分析した記事数。
 */
export interface ContestedPointView {
  opinionMapId: string;
  topicId: string;
  question: string;
  leftRatio: number;
  neutralRatio: number;
  rightRatio: number;
  analyzedCount: number;
}

/**
 * トップページの表示に必要なデータ。
 * @property topicCards 記事カード一覧（速報 → 新着順）。
 * @property contestedPoints 割れている論点一覧（分析件数の多い順）。
 * @property error D1 到達不能などのエラー文（無ければ `null`）。
 */
export interface HomeData {
  topicCards: TopicCardView[];
  contestedPoints: ContestedPointView[];
  error: string | null;
}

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
