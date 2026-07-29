import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { canTransition, GenerationJobState } from "../../jobs/generationJobState.ts";
import type { Clock } from "../../ports/clock.ts";
import type { GenerationJobRepository } from "../../ports/generationJobRepository.ts";

/**
 * 中止の結果（画面に出す文言を呼び出し元が決められるようにする）。
 *
 * - `cancelled` … 中止した（待機中は即座に、実行中は次の区切りで止まる）
 * - `alreadyFinished` … 既に決着していたので何もしなかった
 * - `notFound` … ジョブが見つからない
 */
export enum CancelJobOutcome {
  Cancelled = "cancelled",
  AlreadyFinished = "already_finished",
  NotFound = "not_found",
}

/**
 * 積まれた生成ジョブを中止するユースケース。
 *
 * 待機中のジョブは走る前に落とせるので確実に止まる。実行中のジョブは**この場では止めず**、状態だけを
 * 中止に倒す——実行側が 1 件ごとの区切りで状態を読み直し、そこで打ち切る。AI の呼び出しの途中で
 * 中断すると、作りかけの記事が中途半端に残るため。
 *
 * 既に決着しているジョブには何もしない（結果を書き換えない）。
 */
@injectable()
export class CancelGenerationJob {
  constructor(
    @inject(TOKENS.GENERATION_JOB_REPOSITORY)
    private readonly repository: GenerationJobRepository,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * ジョブを中止する。
   * @param jobId - 中止するジョブの ID。
   * @returns 何が起きたか（{@link CancelJobOutcome}）。
   */
  async execute(jobId: string): Promise<CancelJobOutcome> {
    const job = await this.repository.findById(jobId);
    if (!job) return CancelJobOutcome.NotFound;
    if (!canTransition(job.state, GenerationJobState.Cancelled)) {
      return CancelJobOutcome.AlreadyFinished;
    }

    const wasQueued = job.state === GenerationJobState.Queued;
    await this.repository.save({
      ...job,
      state: GenerationJobState.Cancelled,
      summary: wasQueued
        ? "実行前に中止しました"
        : `${job.done} 件まで処理して中止しました（未処理 ${Math.max(0, job.total - job.done)} 件）`,
      error: null,
      // 待機中は走らないのでここで終了時刻が確定する。実行中は実行側が決着時に上書きする。
      finishedAt: wasQueued ? this.clock.nowIso() : job.finishedAt,
    });
    return CancelJobOutcome.Cancelled;
  }
}
