import type { GenerationJobQueue } from "../../../ports/generationJobQueue.ts";

/**
 * 積まれたジョブ ID を記録するだけのテスト用 {@link GenerationJobQueue}。実行はしない。
 */
export class RecordingGenerationJobQueue implements GenerationJobQueue {
  /** `enqueue` された順のジョブ ID。 */
  readonly enqueued: string[] = [];

  /**
   * ジョブ ID を記録する。
   * @param jobId - 積まれたジョブ ID。
   */
  enqueue(jobId: string): void {
    this.enqueued.push(jobId);
  }
}
