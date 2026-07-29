import type { GenerationJobKind } from "./generationJobKind.ts";
import type { GenerationJobState } from "./generationJobState.ts";

/**
 * バックグラウンド生成ジョブ 1 件（画面と実行の両方が読む運用 DTO）。
 *
 * 状態は必ず編集元(MariaDB) に永続化する。プロセスが落ちても行は残るので、起動時に
 * 取り残しを拾い直せる（`RecoverInterruptedGenerationJobs`）。
 * @property id - ジョブ ID（UUID 文字列）。
 * @property kind - 生成の種別（{@link GenerationJobKind}）。
 * @property state - いまの状態（{@link GenerationJobState}）。
 * @property label - 何を作るジョブかを 1 行で表す表示名（積むときに確定させる）。画面はこれを出すので
 *   `params` を読み解かずに済む。
 * @property params - 種別ごとの入力を畳んだ JSON 文字列（形は `generationJobParams.ts` が定義）。
 * @property total - 処理する項目の総数（イシュー下書きなら主題の数、意見マップなら 1）。
 * @property done - 処理し終えた項目数（成功・失敗を問わず「着手して決着した」数）。
 * @property summary - 結果の要約（画面と通知に出す 1 行）。まだ終わっていなければ `null`。
 * @property error - 失敗理由。失敗していなければ `null`。
 * @property createdAt - 積んだ時刻（ISO 8601 UTC）。
 * @property startedAt - 実行を始めた時刻（ISO 8601 UTC）。まだ始まっていなければ `null`。
 * @property finishedAt - 決着した時刻（ISO 8601 UTC）。まだ終わっていなければ `null`。
 */
export interface GenerationJob {
  id: string;
  kind: GenerationJobKind;
  state: GenerationJobState;
  label: string;
  params: string;
  total: number;
  done: number;
  summary: string | null;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}
