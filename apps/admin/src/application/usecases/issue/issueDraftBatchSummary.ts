import type { IssueDraftBatchResult } from "./generateIssueDrafts.ts";

/** 通知に並べる件数の上限（多すぎると 1 通が読めなくなるので打ち切る）。 */
const MAX_LISTED_ITEMS = 20;

/**
 * まとめ生成で**実際に作られた記事の一覧**を通知用の複数行にする（純粋関数）。
 *
 * 定期生成（1 回で数十本）の完了通知が「何が作られたのか」を 1 通で見せられるようにするための整形。
 * 多すぎる場合は先頭 {@link MAX_LISTED_ITEMS} 件だけ並べ、残りは件数で示す。失敗した主題も
 * 末尾にまとめる（成功だけ見せて取りこぼしを隠さない）。
 * @param result - まとめ生成の結果（{@link IssueDraftBatchResult}）。
 * @returns 通知本文に差し込む複数行。1 件も無ければ空文字。
 */
export function listIssueDraftBatchItems(result: IssueDraftBatchResult): string {
  const lines = result.created.slice(0, MAX_LISTED_ITEMS).map((item) => `・${item.topic}`);
  if (result.created.length > MAX_LISTED_ITEMS) {
    lines.push(`・…ほか ${result.created.length - MAX_LISTED_ITEMS} 件`);
  }
  if (result.failed.length > 0) {
    lines.push(`（失敗 ${result.failed.length} 件: ${result.failed[0]?.topic ?? ""} など）`);
  }
  return lines.join("\n");
}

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
