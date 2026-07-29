// 定期実行 1 回ぶんの記録。admin の運用概念（D1 へは写さない）なので @clarisse/domain には置かない。
import type { ScheduleTickOutcome } from "../usecases/schedule/tickGenerationSchedule.ts";

/**
 * 定期実行 1 回ぶんの記録。
 *
 * スケジュール行が持つのは「前回の起動＝いつ」だけで、**その回に何が起きたか**を持たない。
 * 実行実績は二重起動を防ぐためバッチの前に進めるので、失敗した回・1 本も積めなかった回でも
 * 「起動した」とだけ残り、ジョブが無い理由が追えなかった。1 回 = 1 行で残してそれを解く。
 * @property id - 記録の ID（UUID 文字列）。
 * @property ranAt - 起動した時刻（ISO 8601 UTC）。
 * @property outcome - その回の結末（{@link ScheduleTickOutcome}）。
 * @property queuedCount - 積んだ主題の数。積めなかったなら 0。
 * @property jobId - 積んだ生成ジョブの ID。積んでいなければ `null`。
 * @property error - 失敗理由。失敗していなければ `null`。
 */
export interface ScheduleRun {
  id: string;
  ranAt: string;
  outcome: ScheduleTickOutcome;
  queuedCount: number;
  jobId: string | null;
  error: string | null;
}
