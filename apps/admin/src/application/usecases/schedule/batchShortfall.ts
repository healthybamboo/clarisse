// 「主題が 1 件も取れなかった」理由を組み立てる（純粋関数）。
//
// 抽出が 0 件で終わる原因は複数ある（公開カテゴリが無い / カテゴリごとの取得失敗 / 検索が空 /
// 鮮度で全部落ちた / AI が候補を返さない）。どれなのかを**記録だけで切り分けられる**ようにするため、
// 文言の組み立てをここ 1 箇所に閉じる。admin の運用画面にしか出ないので、内訳は削らず全部載せる。

import { describeTrendDiscard } from "../issue/trendDiscardReport.ts";
import { TREND_RECENCY_DAYS } from "../issue/trendRecency.ts";
import type { ScheduledBatchResult } from "./runScheduledBatchGeneration.ts";

/**
 * 1 本も積めなかった理由を組み立てる（純粋関数）。
 *
 * 段ごとに「どこで数が 0 になったか」を上から順に述べ、最後に必ず内訳の 1 行を付ける。
 * 途中の段で説明がついても内訳は省かない——後から記録を読み返すときに、どの段まで数が流れて
 * いたのかが分かるようにするため。
 * @param batch - バッチ（抽出）の結果。
 * @returns 理由の文字列（複数行）。
 */
export function describeBatchShortfall(batch: ScheduledBatchResult): string {
  // 対象そのものが無い回は AI の問題ではない。他の段を語らず、直す先だけを言う。
  if (batch.attempted === 0) {
    return [
      "公開中のカテゴリがないため、トレンドを拾う対象がありませんでした。",
      "カテゴリを 1 つ以上公開してください（/categories）。",
    ].join("\n");
  }

  const parts = [
    batch.failures.length > 0 ? `トレンド取得に失敗: ${batch.failures.join(" / ")}` : "",
    describeStage(batch),
    describeTrendDiscard(batch.discarded, TREND_RECENCY_DAYS),
    batch.rateLimited ? "レート上限に当たったため、残りのカテゴリは試していません。" : "",
    describeCounts(batch),
  ];
  return parts.filter((part) => part.length > 0).join("\n");
}

/**
 * 「どの段で数が 0 になったか」を 1 行で述べる（純粋関数）。
 *
 * 検索の出典数と AI の生候補数を突き合わせる。検索が 0 件なら候補が無いのは当然なので、AI ではなく
 * 検索経路を疑わせる（サブスク/API キーで経路が変わるため、ここを取り違えると原因に辿り着けない）。
 * @param batch - バッチの結果。
 * @returns 段の説明。述べることが無ければ空文字。
 */
function describeStage(batch: ScheduledBatchResult): string {
  // 試したカテゴリが全部失敗した回は、段の数え方を語っても意味が無い（どの段にも到達していない）。
  // 失敗の行が理由をすべて持っているので、そちらに任せる。
  if (batch.failures.length >= batch.attempted) return "";
  if (batch.sources === 0) {
    return (
      "web 検索が実在の記事を 1 件も返していません（AI の判断ではなく検索経路の問題です）。" +
      "設定の AI 資格情報と、そのプロバイダの検索経路を確認してください（/settings/ai）。"
    );
  }
  if (batch.returned === 0) {
    return batch.sources === null
      ? "AI が主題の候補を 1 件も返しませんでした（検索の出典数は不明な経路です）。"
      : `web 検索は ${batch.sources} 件の出典を拾いましたが、AI は主題の候補を 1 件も返しませんでした。`;
  }
  if (batch.discarded.total === 0) {
    // 返ってきたのに採用も除外もされていない＝上流の数え方が壊れている。黙って「対象なし」にしない。
    return `AI は ${batch.returned} 件の候補を返しましたが、採用にも除外にも計上されていません。`;
  }
  return "";
}

/**
 * 段ごとの件数を 1 行にまとめる（純粋関数）。
 * @param batch - バッチの結果。
 * @returns 「内訳: …」の 1 行。
 */
function describeCounts(batch: ScheduledBatchResult): string {
  const sources = batch.sources === null ? "不明" : `${batch.sources} 件`;
  const counts = [
    `試したカテゴリ ${batch.attempted}`,
    `取得に失敗 ${batch.failures.length}`,
    `検索の出典 ${sources}`,
    `AI の候補 ${batch.returned} 件`,
    `鮮度で除外 ${batch.discarded.total} 件`,
    `採用 ${batch.queued} 件`,
  ];
  return `内訳: ${counts.join(" / ")}`;
}
