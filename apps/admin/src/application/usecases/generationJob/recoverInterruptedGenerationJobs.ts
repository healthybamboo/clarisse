import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { GenerationJobState } from "../../jobs/generationJobState.ts";
import type { Clock } from "../../ports/clock.ts";
import type { GenerationJobQueue } from "../../ports/generationJobQueue.ts";
import type { GenerationJobRepository } from "../../ports/generationJobRepository.ts";

/** 中断されたジョブに残す失敗理由。運用者が「AI が壊れた」と誤解しないよう原因を書く。 */
const INTERRUPTED_REASON =
  "実行中にプロセスが再起動したため中断されました。もう一度実行してください（生成済みの下書きはそのまま残っています）。";

/**
 * 起動時の拾い直し結果。
 * @property interrupted - 実行中のまま取り残されていて、失敗として記録し直した件数。
 * @property requeued - 待機のまま残っていて、実行待ちに積み直した件数。
 */
export interface GenerationJobRecoveryResult {
  interrupted: number;
  requeued: number;
}

/**
 * プロセス再起動で取り残されたジョブを拾い直すユースケース（起動時に 1 度だけ呼ぶ）。
 *
 * ジョブは同一プロセス内で走るので、Pod が落ちると `running` の行だけが宙に浮く。**行は DB に
 * 残っている**ので、起動時に次の 2 つを行って一貫性を戻す:
 *
 * - `running` … どこまで進んだか分からないので**失敗として記録し直す**（勝手に再実行して同じ
 *   下書きを二重に作らない。進捗 `done` は残るので、どこまで作れたかは一覧で読める）。
 * - `queued` … まだ 1 件も着手していないので**そのまま実行待ちに積み直す**（積んだ分は消えない）。
 */
@injectable()
export class RecoverInterruptedGenerationJobs {
  constructor(
    @inject(TOKENS.GENERATION_JOB_REPOSITORY)
    private readonly repository: GenerationJobRepository,
    @inject(TOKENS.GENERATION_JOB_QUEUE) private readonly queue: GenerationJobQueue,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * 取り残されたジョブを拾い直す。
   * @returns 失敗として記録し直した件数と、積み直した件数（{@link GenerationJobRecoveryResult}）。
   */
  async execute(): Promise<GenerationJobRecoveryResult> {
    const running = await this.repository.findByState(GenerationJobState.Running);
    for (const job of running) {
      await this.repository.save({
        ...job,
        state: GenerationJobState.Failed,
        summary: `${job.done}/${job.total} 件まで処理した時点で中断されました`,
        error: INTERRUPTED_REASON,
        finishedAt: this.clock.nowIso(),
      });
    }

    const queued = await this.repository.findByState(GenerationJobState.Queued);
    for (const job of queued) {
      this.queue.enqueue(job.id);
    }

    return { interrupted: running.length, requeued: queued.length };
  }
}
