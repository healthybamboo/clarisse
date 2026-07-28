// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// i18n は t(value, locale) でサーバ解決。ビューモデルの型は opinion.viewModel.ts に分離。
import { RegionCode, StanceBucket } from "@clarisse/domain";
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
 * 読者のロケールから配信リージョンを導く。
 *
 * 1 言語 = 1 リージョンとして扱う（`ja` は日本の読者、`en` は英語圏＝国際の読者）。
 * @param locale - 読者のロケール。
 * @returns 対応する {@link RegionCode}。
 */
export function readerRegion(locale: Locale): RegionCode {
  return locale === "ja" ? RegionCode.Japan : RegionCode.International;
}

/**
 * 立場の媒体が読者に見せてよいものかを判定する（純粋）。
 *
 * 非対称なルール: `INTL`（英語圏のグローバル媒体）は**全読者**に見せる。`JP`/`US` などの
 * ドメスティック媒体は**その地域の読者にだけ**見せる（例: 日系紙は日本の読者にのみ。国際読者に
 * 日系ドメスティック媒体を出しても文脈が伝わらないため）。
 * @param outletRegionCode - 媒体の配信リージョン（`v_opinion_stance.outlet_region_code`）。
 * @param region - 読者のリージョン（{@link readerRegion}）。
 * @returns 見せてよければ `true`。
 */
export function isVisibleToRegion(outletRegionCode: string, region: RegionCode): boolean {
  return outletRegionCode === RegionCode.International || outletRegionCode === region;
}

/**
 * D1 の行を指定ロケールで解決して意見マップパネル用に束ねる（純粋・DB 非依存）。
 *
 * 立場は読者のリージョンで絞る（{@link isVisibleToRegion}）。件数（`leftCount` 等）は**絞った後**の
 * 立場から数えるので、表示と数字が食い違わない。絞った結果 1 件も残らない意見マップは返さない
 *（空のパネルを出さないため）。
 * @param rows - gateway が読んだ意見マップ本体＋立場の行。
 * @param locale - 解決するロケール（リージョンの導出にも使う）。
 * @returns 解決済みの {@link OpinionMapView} 配列。表示できる立場が無ければ空配列。
 */
export function buildOpinionViews(rows: OpinionRows, locale: Locale): OpinionMapView[] {
  const region = readerRegion(locale);
  const views: OpinionMapView[] = [];
  for (const { map, stances } of rows.maps) {
    const visible = stances.filter((s) => isVisibleToRegion(s.outletRegionCode, region));
    if (visible.length === 0) continue;
    const count = (bucket: StanceBucket): number =>
      visible.filter((s) => s.bucket === bucket).length;
    views.push({
      opinionMapId: map.id,
      leftPole: t(map.leftPole, locale),
      rightPole: t(map.rightPole, locale),
      stances: visible.map((s) => ({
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
      analyzedCount: visible.length,
    });
  }
  return views;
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
