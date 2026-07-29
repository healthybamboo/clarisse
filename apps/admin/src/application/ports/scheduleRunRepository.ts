// 定期実行の記録の永続化契約。admin-only なので application 層に置く。
import type { ScheduleRun } from "../schedule/scheduleRun.ts";

/**
 * 定期実行の記録の保管契約。
 *
 * 記録は積み上がる一方なので、**必ず件数を絞って読む**（全件読みは用意しない）。
 */
export interface ScheduleRunRepository {
  /**
   * 1 回ぶんの記録を残す。
   * @param run - 残す記録（{@link ScheduleRun}）。
   */
  record(run: ScheduleRun): Promise<void>;

  /**
   * 新しい順に記録を取る（一覧画面用）。
   * @param limit - 最大件数（1 以上）。
   * @param offset - 読み飛ばす件数（0 以上）。
   * @returns 起動時刻の降順に並んだ記録。1 件も無ければ空配列。
   */
  findRecent(limit: number, offset: number): Promise<ScheduleRun[]>;

  /**
   * 記録の総数を数える（ページ送りの可否判定に使う）。
   * @returns 記録の総数。
   */
  count(): Promise<number>;
}
