import "reflect-metadata";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import type { GenerationJobParams } from "../../../jobs/generationJobParams.ts";
import { GenerationJobState } from "../../../jobs/generationJobState.ts";
import type { Clock } from "../../../ports/clock.ts";
import { EnqueueGenerationJob } from "../enqueueGenerationJob.ts";
import { InMemoryGenerationJobRepository } from "./inMemoryGenerationJobRepository.ts";
import { RecordingGenerationJobQueue } from "./recordingGenerationJobQueue.ts";

const NOW = "2026-07-29T10:00:00.000Z";

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  nowIso(): string {
    return NOW;
  }
}

const params: GenerationJobParams = {
  kind: GenerationJobKind.IssueDrafts,
  commands: [
    { id: "i1", categoryId: "c1", topic: "円安", context: null, causeCount: 3, futureCount: 3 },
    { id: "i2", categoryId: "c1", topic: "利上げ", context: null, causeCount: 3, futureCount: 3 },
  ],
};

describe("EnqueueGenerationJob", () => {
  let repo: InMemoryGenerationJobRepository;
  let queue: RecordingGenerationJobQueue;
  let usecase: EnqueueGenerationJob;

  beforeEach(() => {
    repo = new InMemoryGenerationJobRepository();
    queue = new RecordingGenerationJobQueue();
    const c = container.createChildContainer();
    c.register(TOKENS.GENERATION_JOB_REPOSITORY, { useValue: repo });
    c.register(TOKENS.GENERATION_JOB_QUEUE, { useValue: queue });
    c.register(TOKENS.CLOCK, { useValue: new FixedClock() });
    usecase = c.resolve(EnqueueGenerationJob);
  });

  it("正常系: 待機状態で保存し、進捗の分母を入力から導く", async () => {
    const job = await usecase.execute({ id: "job-1", label: "円安 ほか 1 件", params });

    expect(job.state).toBe(GenerationJobState.Queued);
    expect(job.kind).toBe(GenerationJobKind.IssueDrafts);
    expect(job.total).toBe(2);
    expect(job.done).toBe(0);
    expect(job.label).toBe("円安 ほか 1 件");
    expect(await repo.findById("job-1")).toEqual(job);
  });

  it("正常系: 時刻は Clock から採り、開始・終了はまだ空", async () => {
    const job = await usecase.execute({ id: "job-1", label: "円安", params });

    expect(job.createdAt).toBe(NOW);
    expect(job.startedAt).toBeNull();
    expect(job.finishedAt).toBeNull();
    expect(job.summary).toBeNull();
    expect(job.error).toBeNull();
  });

  it("正常系: 保存してから実行待ちに積む（行が無いまま実行させない）", async () => {
    await usecase.execute({ id: "job-1", label: "円安", params });

    expect(queue.enqueued).toEqual(["job-1"]);
    // 積む前に保存が済んでいること（保存の履歴が 1 件ある）。
    expect(repo.history.map((job) => job.state)).toEqual([GenerationJobState.Queued]);
  });

  it("正常系: 意見マップは項目 1 件として積む", async () => {
    const job = await usecase.execute({
      id: "job-2",
      label: "円安が家計に効く",
      params: {
        kind: GenerationJobKind.OpinionMap,
        command: { id: "om1", topicId: "issue-1", context: null },
      },
    });

    expect(job.kind).toBe(GenerationJobKind.OpinionMap);
    expect(job.total).toBe(1);
  });
});
