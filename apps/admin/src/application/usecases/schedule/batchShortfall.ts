// 「主題が 1 件も取れなかった」理由を 1 行にまとめる（純粋関数）。
//
// 抽出が 0 件で終わる原因は複数ある（カテゴリごとの取得失敗 / 鮮度で全部落ちた / AI が候補を返さない）。
// どれなのかを**記録だけで切り分けられる**ようにするため、文言の組み立てをここ 1 箇所に閉じる。

import { describeTrendDiscard } from "../issue/trendDiscardReport.ts";
import { TREND_RECENCY_DAYS } from "../issue/trendRecency.ts";
import type { ScheduledBatchResult } from "./runScheduledBatchGeneration.ts";

/**
 * 1 本も積めなかった理由を組み立てる（純粋関数）。
 *
 * **カテゴリごとの失敗を必ず載せる**——以前はログにだけ書いていたため、全カテゴリで取得に失敗しても
 * 画面には「対象なし」としか出ず、原因が運用者から見えなかった。鮮度で落ちた内訳と両方あり得るので、
 * どちらも出す。どちらも無いなら AI が候補そのものを返していないので、そう言い切る。
 * @param batch - バッチ（抽出）の結果。
 * @returns 理由の文字列（複数行になりうる）。
 */
export function describeBatchShortfall(batch: ScheduledBatchResult): string {
  const parts = [
    batch.failures.length > 0 ? `トレンド取得に失敗: ${batch.failures.join(" / ")}` : "",
    describeTrendDiscard(batch.discarded, TREND_RECENCY_DAYS),
  ].filter((part) => part.length > 0);
  if (parts.length > 0) return parts.join("\n");
  return "AI が主題の候補を 1 件も返しませんでした（鮮度で落ちたものもありません）";
}
