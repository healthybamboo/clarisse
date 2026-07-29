import type { GenerationJob } from "../jobs/generationJob.ts";
import type { GenerationJobItem } from "../jobs/generationJobItem.ts";
import type { GenerationJobState } from "../jobs/generationJobState.ts";

// バックグラウンド生成ジョブの永続化契約。admin でしか使わない（reader は D1 を読む）ので
// 共有 domain には置かず、消費側 admin の application 層に定義して infrastructure が実装する。

/**
 * 生成ジョブの保管契約（admin-only の単一ポート）。
 *
 * 状態はすべてこのポート越しに永続化する。**プロセス内のメモリだけに状態を持たない**
 * ——Pod が落ちても行が残り、起動時に取り残しを拾い直せることが本ポートの存在理由。
 */
export interface GenerationJobRepository {
  /**
   * ジョブを丸ごと保存する（無ければ挿入・あれば更新）。
   * @param job - 保存する {@link GenerationJob}。
   */
  save(job: GenerationJob): Promise<void>;

  /**
   * ID でジョブを 1 件取る。
   * @param id - ジョブ ID。
   * @returns 該当ジョブ。無ければ `null`。
   */
  findById(id: string): Promise<GenerationJob | null>;

  /**
   * 新しい順にジョブを取る（一覧画面用）。
   * @param limit - 最大件数（1 以上）。
   * @returns 作成時刻の降順に並んだジョブ。1 件も無ければ空配列。
   */
  findRecent(limit: number): Promise<GenerationJob[]>;

  /**
   * 指定した状態のジョブを作成時刻の昇順で取る（起動時の拾い直しに使う）。
   * @param state - 絞り込む状態。
   * @returns 該当ジョブ。1 件も無ければ空配列。
   */
  findByState(state: GenerationJobState): Promise<GenerationJob[]>;

  /**
   * ジョブの成果物をまとめて記録する（そのジョブの既存の記録は置き換える）。
   *
   * 決着時に 1 度だけ呼ぶ。置き換えにするのは、取り残しの拾い直しで同じジョブが再実行されても
   * 記録が二重にならないようにするため。
   * @param jobId - 対象のジョブ ID。
   * @param items - 記録する成果物（{@link GenerationJobItem}）。空配列なら既存の記録を消すだけ。
   */
  saveItems(jobId: string, items: readonly GenerationJobItem[]): Promise<void>;

  /**
   * ジョブの成果物を処理順に取る（詳細画面用）。
   * @param jobId - 対象のジョブ ID。
   * @returns `position` の昇順に並んだ成果物。1 件も無ければ空配列。
   */
  findItems(jobId: string): Promise<GenerationJobItem[]>;
}
