import type { IssueDraftBatchResult } from "./generateIssueDrafts.ts";

/**
 * まとめ生成の結果を 1 行の日本語要約にする（純粋関数）。
 *
 * 同期実行のフラッシュ文言と、バックグラウンドジョブの結果要約・通知本文で**同じ文言**を使うため、
 * 変換をここ 1 箇所に閉じる。レート上限で止めた場合は「何本作れて止まったか」を先頭に出す
 * （編集者が次に何本残っているかを判断できるようにする）。
 * @param result - まとめ生成の結果（{@link IssueDraftBatchResult}）。
 * @returns 画面・通知にそのまま出せる 1 行。
 */
export function summarizeIssueDraftBatch(result: IssueDraftBatchResult): string {
  const created = result.created.length;
  const failed = result.failed.length;
  if (result.rateLimited) {
    const rest = result.skipped > 0 ? `（未処理 ${result.skipped} 件）` : "";
    return `${created} 本生成してレート上限で停止しました${rest}`;
  }
  if (failed === 0) return `${created} 件の下書きを生成しました`;
  if (created === 0) return `生成に失敗しました（${failed} 件）`;
  return `${created} 件の下書きを生成しました（${failed} 件失敗）`;
}
