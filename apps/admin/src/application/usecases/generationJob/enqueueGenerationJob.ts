import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { GenerationJob } from "../../jobs/generationJob.ts";
import {
  countGenerationJobItems,
  packGenerationJobParams,
} from "../../jobs/generationJobParams.ts";
import { GenerationJobState } from "../../jobs/generationJobState.ts";
import type { Clock } from "../../ports/clock.ts";
import type { GenerationJobQueue } from "../../ports/generationJobQueue.ts";
import type { GenerationJobRepository } from "../../ports/generationJobRepository.ts";
import type { NewGenerationJobCommand } from "./newGenerationJobCommand.ts";

/**
 * 生成をバックグラウンド実行として積むユースケース。
 *
 * **必ず先に DB へ書いてから実行を依頼する**のが契約: 行が残っていれば、実行前に Pod が落ちても
 * 起動時に拾い直せる（{@link import("./recoverInterruptedGenerationJobs.ts").RecoverInterruptedGenerationJobs}）。
 * 実行そのものは待たない（HTTP ハンドラは即座にリダイレクトしてブラウザを解放する）。
 */
@injectable()
export class EnqueueGenerationJob {
  constructor(
    @inject(TOKENS.GENERATION_JOB_REPOSITORY)
    private readonly repository: GenerationJobRepository,
    @inject(TOKENS.GENERATION_JOB_QUEUE) private readonly queue: GenerationJobQueue,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * ジョブを待機状態で保存し、実行待ちに積む。
   * @param command - 検証済みのジョブ投入条件（{@link NewGenerationJobCommand}）。
   * @returns 保存した待機状態の {@link GenerationJob}。
   */
  async execute(command: NewGenerationJobCommand): Promise<GenerationJob> {
    const job: GenerationJob = {
      id: command.id,
      kind: command.params.kind,
      state: GenerationJobState.Queued,
      label: command.label,
      params: packGenerationJobParams(command.params),
      total: countGenerationJobItems(command.params),
      done: 0,
      summary: null,
      error: null,
      createdAt: this.clock.nowIso(),
      startedAt: null,
      finishedAt: null,
    };
    await this.repository.save(job);
    this.queue.enqueue(job.id);
    return job;
  }
}
