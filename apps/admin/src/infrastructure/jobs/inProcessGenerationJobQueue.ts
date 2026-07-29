import { inject, injectable } from "tsyringe";
import type { GenerationJobQueue } from "../../application/ports/generationJobQueue.ts";
import type { RunGenerationJob } from "../../application/usecases/generationJob/runGenerationJob.ts";
import { TOKENS } from "../../di/tokens.ts";

/**
 * 同一プロセス内でジョブを**直列**に走らせる実行口（{@link GenerationJobQueue} の実装）。
 *
 * Promise を数珠つなぎにするだけの最小の実装。並列度 1 なので、AI 呼び出しのレート・コストが
 * 予測でき、同時実行による slug 衝突も起きない。`enqueue` は即座に返る（呼び出し元の HTTP
 * ハンドラはブラウザを待たせない）。
 *
 * **プロセスが落ちれば待ち行列は消える**が、ジョブ行は DB に残っているので、起動時の
 * {@link import("../../application/usecases/generationJob/recoverInterruptedGenerationJobs.ts").RecoverInterruptedGenerationJobs}
 * が `queued` を積み直し `running` を失敗として記録し直す（＝この実装は状態を持たなくてよい）。
 */
@injectable()
export class InProcessGenerationJobQueue implements GenerationJobQueue {
  /** 直列実行のための待ち行列（末尾に繋いでいく）。 */
  private tail: Promise<void> = Promise.resolve();

  constructor(@inject(TOKENS.RUN_GENERATION_JOB) private readonly run: RunGenerationJob) {}

  /**
   * ジョブを待ち行列の末尾に積む（実行の完了は待たない）。
   *
   * 実行時の例外はサーバログにだけ落とし、待ち行列は止めない（1 件の事故で後続を巻き込まない）。
   * @param jobId - 既に `queued` で保存済みのジョブ ID。
   */
  enqueue(jobId: string): void {
    this.tail = this.tail
      .then(() => this.run.execute(jobId))
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        console.error(`[jobs] ジョブの実行に失敗しました (${jobId}):`, reason);
      });
  }
}
