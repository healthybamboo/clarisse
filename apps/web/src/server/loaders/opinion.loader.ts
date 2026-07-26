// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// i18n は t(value, locale) でサーバ解決。ビューモデルの型は opinion.viewModel.ts に分離。
import { StanceBucket } from "@clarisse/domain";
import type { Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { fetchOpinionMaps, type OpinionRows } from "../gateways/opinion.gateway";
import type { OpinionMapView } from "./opinion.viewModel";

/**
 * 位置（-1.0〜+1.0）を軸上のパーセント（0–100、左＝是正）へ写す。
 * @param positionValue - 立場の位置。
 * @returns 0–100 に丸めた位置。
 */
function toPct(positionValue: number): number {
  return Math.round(((positionValue + 1) / 2) * 100);
}

/**
 * D1 の行を指定ロケールで解決して意見マップパネル用に束ねる（純粋・DB 非依存）。
 * @param rows - gateway が読んだ意見マップ本体＋立場の行。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link OpinionMapView} 配列。
 */
export function buildOpinionViews(rows: OpinionRows, locale: Locale): OpinionMapView[] {
  return rows.maps.map(({ map, stances }) => {
    const count = (bucket: StanceBucket): number =>
      stances.filter((s) => s.bucket === bucket).length;
    return {
      opinionMapId: map.id,
      question: t(map.question, locale),
      leftPole: t(map.leftPole, locale),
      rightPole: t(map.rightPole, locale),
      stances: stances.map((s) => ({
        outletName: t(s.outletName, locale),
        outletType: s.outletType,
        oneLine: t(s.oneLine, locale),
        sourceUrl: s.sourceUrl,
        positionPct: toPct(s.positionValue),
        bucket: s.bucket,
        imageUrl: s.imageUrl ?? null,
      })),
      leftCount: count(StanceBucket.Left),
      neutralCount: count(StanceBucket.Neutral),
      rightCount: count(StanceBucket.Right),
      analyzedCount: stances.length,
    };
  });
}

/**
 * トピックの意見マップを取得して解決する。到達不能などの例外は握って空配列を返す。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param eventId - 対象事象の ID。
 * @param locale - 解決するロケール（既定は `en`）。
 * @returns 解決済みの {@link OpinionMapView} 配列。無ければ空。
 */
export async function loadOpinionViews(
  d1: D1Database,
  eventId: string,
  locale: Locale = "en",
): Promise<OpinionMapView[]> {
  try {
    return buildOpinionViews(await fetchOpinionMaps(d1, eventId), locale);
  } catch {
    return [];
  }
}
