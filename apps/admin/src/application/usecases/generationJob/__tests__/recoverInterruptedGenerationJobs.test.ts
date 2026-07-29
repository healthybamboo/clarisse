import "reflect-metadata";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { GenerationJob } from "../../../jobs/generationJob.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../jobs/generationJobState.ts";
import type { Clock } from "../../../ports/clock.ts";
import { RecoverInterruptedGenerationJobs } from "../recoverInterruptedGenerationJobs.ts";
import { InMemoryGenerationJobRepository } from "./inMemoryGenerationJobRepository.ts";
import { RecordingGenerationJobQueue } from "./recordingGenerationJobQueue.ts";

const NOW = "2026-07-29T10:00:00.000Z";

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  nowIso(): string {
    return NOW;
  }
}

function job(id: string, state: GenerationJobState, done = 0): GenerationJob {
  return {
    id,
    kind: GenerationJobKind.IssueDrafts,
    state,
    label: id,
    params: "{}",
    total: 5,
    done,
    summary: null,
    error: null,
    createdAt: `2026-07-29T09:0${id.slice(-1)}:00.000Z`,
    startedAt: state === GenerationJobState.Queued ? null : "2026-07-29T09:30:00.000Z",
    finishedAt: null,
  };
}

describe("RecoverInterruptedGenerationJobs", () => {
  let repo: InMemoryGenerationJobRepository;
  let queue: RecordingGenerationJobQueue;
  let usecase: RecoverInterruptedGenerationJobs;

  beforeEach(() => {
    repo = new InMemoryGenerationJobRepository();
    queue = new RecordingGenerationJobQueue();
    const c = container.createChildContainer();
    c.register(TOKENS.GENERATION_JOB_REPOSITORY, { useValue: repo });
    c.register(TOKENS.GENERATION_JOB_QUEUE, { useValue: queue });
    c.register(TOKENS.CLOCK, { useValue: new FixedClock() });
    usecase = c.resolve(RecoverInterruptedGenerationJobs);
  });

  it("正常系: 実行中のまま残った行を失敗として記録し直す（どこまで進んだかを残す）", async () => {
    await repo.save(job("job-1", GenerationJobState.Running, 3));

    const result = await usecase.execute();

    expect(result.interrupted).toBe(1);
    const recovered = await repo.findById("job-1");
    expect(recovered?.state).toBe(GenerationJobState.Failed);
    expect(recovered?.summary).toBe("3/5 件まで処理した時点で中断されました");
    expect(recovered?.error).toContain("プロセスが再起動");
    expect(recovered?.finishedAt).toBe(NOW);
  });

  it("正常系: 実行中だった行は再実行しない（同じ下書きを二重に作らない）", async () => {
    await repo.save(job("job-1", GenerationJobState.Running, 3));

    await usecase.execute();

    expect(queue.enqueued).toEqual([]);
  });

  it("正常系: 待機のまま残った行は積み直す（積んだ分は消えない）", async () => {
    await repo.save(job("job-2", GenerationJobState.Queued));
    await repo.save(job("job-3", GenerationJobState.Queued));

    const result = await usecase.execute();

    expect(result.requeued).toBe(2);
    expect(queue.enqueued).toEqual(["job-2", "job-3"]);
    expect((await repo.findById("job-2"))?.state).toBe(GenerationJobState.Queued);
  });

  it("正常系: 決着済みの行には触れない", async () => {
    await repo.save(job("job-4", GenerationJobState.Succeeded));
    await repo.save(job("job-5", GenerationJobState.RateLimited));

    const result = await usecase.execute();

    expect(result).toEqual({ interrupted: 0, requeued: 0 });
    expect((await repo.findById("job-4"))?.state).toBe(GenerationJobState.Succeeded);
    expect((await repo.findById("job-5"))?.state).toBe(GenerationJobState.RateLimited);
  });

  it("正常系: 取り残しが無ければ何も起きない", async () => {
    expect(await usecase.execute()).toEqual({ interrupted: 0, requeued: 0 });
    expect(queue.enqueued).toEqual([]);
  });
});
