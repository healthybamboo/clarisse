import type { GenerationJob } from "../../../jobs/generationJob.ts";
import type { GenerationJobItem } from "../../../jobs/generationJobItem.ts";
import type { GenerationJobState } from "../../../jobs/generationJobState.ts";
import type { GenerationJobRepository } from "../../../ports/generationJobRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link GenerationJobRepository} fake。
 *
 * `save` の呼び出しごとにスナップショットを `history` に積むので、「待機 → 実行中 → 完了」の
 * 状態遷移と進捗の書き込み順をそのまま検証できる。
 */
export class InMemoryGenerationJobRepository implements GenerationJobRepository {
  readonly store = new Map<string, GenerationJob>();
  /** `save` された順のスナップショット（呼び出し時点のコピー）。 */
  readonly history: GenerationJob[] = [];
  /** ジョブ ID ごとの成果物の記録。 */
  readonly items = new Map<string, GenerationJobItem[]>();

  async save(job: GenerationJob): Promise<void> {
    this.store.set(job.id, { ...job });
    this.history.push({ ...job });
  }

  async findById(id: string): Promise<GenerationJob | null> {
    const job = this.store.get(id);
    return job ? { ...job } : null;
  }

  async findRecent(limit: number): Promise<GenerationJob[]> {
    return [...this.store.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async findByState(state: GenerationJobState): Promise<GenerationJob[]> {
    return [...this.store.values()]
      .filter((job) => job.state === state)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveItems(jobId: string, items: readonly GenerationJobItem[]): Promise<void> {
    this.items.set(
      jobId,
      items.map((item) => ({ ...item })),
    );
  }

  async findItems(jobId: string): Promise<GenerationJobItem[]> {
    return [...(this.items.get(jobId) ?? [])].sort((a, b) => a.position - b.position);
  }
}
