// 積んだジョブを「あとで走らせる」ための契約。どう走らせるか（同一プロセスで直列 / 将来は別ワーカー）は
// infrastructure の都合なので、application 側はこの 1 メソッドだけを知る。

/**
 * 生成ジョブの実行依頼口。
 *
 * **投げっぱなし（fire-and-forget）**が契約: 呼び出し側は実行の完了を待たない
 * （HTTP ハンドラは即座にリダイレクトしてブラウザを解放する）。進捗と結果は
 * {@link import("./generationJobRepository.ts").GenerationJobRepository} 越しに DB へ書かれる。
 */
export interface GenerationJobQueue {
  /**
   * 永続化済みのジョブを実行待ちに積む。
   *
   * 実行順は投入順（直列）。実行中の例外は呼び出し元へ伝播しない（ジョブ行に失敗として記録される）。
   * @param jobId - 既に `queued` で保存済みのジョブ ID。
   */
  enqueue(jobId: string): void;
}
