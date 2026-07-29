import type { IssueDraftBatchItemResult, IssueDraftBatchResult } from "./generateIssueDrafts.ts";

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
  const lines = result.created
    .slice(0, MAX_LISTED_ITEMS)
    .map((item) => `・${item.topic}${describeItemOpinion(item)}`);
  if (result.created.length > MAX_LISTED_ITEMS) {
    lines.push(`・…ほか ${result.created.length - MAX_LISTED_ITEMS} 件`);
  }
  if (result.failed.length > 0) {
    lines.push(`（失敗 ${result.failed.length} 件: ${result.failed[0]?.topic ?? ""} など）`);
  }
  return lines.join("\n");
}

/**
 * 1 件ぶんの意見マップの成否を、主題の後ろに付ける短い注記にする（純粋関数）。
 *
 * 意見マップは issue と 1 対 1 で作るので、**作れなかった記事がひと目で分かる**必要がある
 * （作れていない記事は「調査の裏付けが無い」状態で、そのまま公開してよい記事ではない）。
 * @param item - まとめ生成 1 件ぶんの結果。
 * @returns 「（立場 3 件）」のような注記。意見マップに着手していなければ空文字。
 */
function describeItemOpinion(item: IssueDraftBatchItemResult): string {
  if (item.opinion === null) return "";
  if (!item.opinion.generated) return "（意見マップなし）";
  return `（立場 ${item.opinion.stanceCount} 件）`;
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
  const rest = result.skipped > 0 ? `（未処理 ${result.skipped} 件）` : "";
  if (result.rateLimited) {
    return `${created} 本生成してレート上限で停止しました${rest}`;
  }
  if (result.cancelled) {
    return `${created} 本生成して中止しました${rest}`;
  }
  // 意見マップは issue と 1 対 1 で作るので、揃っていない回はそれを要約に出す
  //（「n 件生成しました」だけだと、裏付けの無い記事が混ざっていても気づけない）。
  const withOpinion = result.created.filter((item) => item.opinion?.generated === true).length;
  const opinions = created > 0 && withOpinion < created ? `・意見マップ ${withOpinion} 件` : "";
  if (failed === 0) return `${created} 件の下書きを生成しました${opinions}`;
  if (created === 0) return `生成に失敗しました（${failed} 件）`;
  return `${created} 件の下書きを生成しました（${failed} 件失敗${opinions}）`;
}
