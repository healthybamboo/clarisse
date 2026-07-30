// 鮮度フィルタで落とした候補の内訳（純粋関数）。
//
// 「対象なし」としか記録していないと、**なぜ 0 件になったのか**が分からない。書式違いで日付が読めて
// いないのか、本当に古い話題しか拾えていないのかを、記録だけで切り分けられるようにする。

import { parseTrendDate } from "./trendDate.ts";

/**
 * 鮮度で落とした候補の内訳。
 * @property total - 落とした総数。
 * @property undated - 日付が読めなかった数（書式違い・未記入）。
 * @property stale - 日付は読めたが期間外だった数。
 * @property samples - モデルが実際に返した値の例（最大 3 件）。書式違いの切り分けに使う。
 */
export interface TrendDiscardReport {
  total: number;
  undated: number;
  stale: number;
  samples: string[];
}

/** 記録に載せる実例の数。多すぎると 1 行が読めなくなるので絞る。 */
const MAX_SAMPLES = 3;

/**
 * 落とした候補から内訳を組み立てる（純粋関数）。
 * @param discarded - 落とした候補の日付表記（不明なら `null`）。
 * @returns 内訳（{@link TrendDiscardReport}）。
 */
export function buildTrendDiscardReport(discarded: readonly (string | null)[]): TrendDiscardReport {
  const undated = discarded.filter((value) => parseTrendDate(value) === null);
  return {
    total: discarded.length,
    undated: undated.length,
    stale: discarded.length - undated.length,
    // 日付が読めなかったものを優先して見せる（書式違いなら実際の値が答えになる）。
    samples: [...undated, ...discarded.filter((value) => parseTrendDate(value) !== null)]
      .map((value) => (value === null || value.trim().length === 0 ? "(未記入)" : value.trim()))
      .slice(0, MAX_SAMPLES),
  };
}

/**
 * 2 つの内訳を足し合わせる（カテゴリごとに拾う定期生成で使う。純粋関数）。
 * @param a - 内訳。
 * @param b - 内訳。
 * @returns 合算した内訳（実例は先頭から {@link MAX_SAMPLES} 件まで）。
 */
export function mergeTrendDiscardReports(
  a: TrendDiscardReport,
  b: TrendDiscardReport,
): TrendDiscardReport {
  return {
    total: a.total + b.total,
    undated: a.undated + b.undated,
    stale: a.stale + b.stale,
    samples: [...a.samples, ...b.samples].slice(0, MAX_SAMPLES),
  };
}

/**
 * 内訳を実行記録に載せる 1 行にする（純粋関数）。
 * @param report - 内訳。
 * @param withinDays - 適用した期間（日数）。
 * @returns 「鮮度で N 件を除外（…）」の 1 行。落としていなければ空文字。
 */
export function describeTrendDiscard(report: TrendDiscardReport, withinDays: number): string {
  if (report.total === 0) return "";
  const parts = [`直近 ${withinDays} 日の条件で ${report.total} 件を除外`];
  if (report.undated > 0) parts.push(`日付が読めない ${report.undated} 件`);
  if (report.stale > 0) parts.push(`期間外 ${report.stale} 件`);
  if (report.samples.length > 0) parts.push(`AI が返した値: ${report.samples.join(" / ")}`);
  return parts.join("・");
}
