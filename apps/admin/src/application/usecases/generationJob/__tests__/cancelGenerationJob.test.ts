import "reflect-metadata";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { GenerationJob } from "../../../jobs/generationJob.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../jobs/generationJobState.ts";
import type { Clock } from "../../../ports/clock.ts";
import { CancelGenerationJob, CancelJobOutcome } from "../cancelGenerationJob.ts";
import { InMemoryGenerationJobRepository } from "./inMemoryGenerationJobRepository.ts";

/** 固定時刻を返すテスト用の {@link Clock}。 */
const clock: Clock = { nowIso: () => "2026-07-29T10:00:00Z" };

function job(state: GenerationJobState, done = 0, total = 3): GenerationJob {
  return {
    id: "job-1",
    kind: GenerationJobKind.IssueDrafts,
    state,
    label: "トレンドから 3 件",
    params: "{}",
    total,
    done,
    summary: null,
    error: null,
    createdAt: "2026-07-29T09:00:00Z",
    startedAt: state === GenerationJobState.Queued ? null : "2026-07-29T09:01:00Z",
    finishedAt: null,
  };
}

describe("CancelGenerationJob", () => {
  let repo: InMemoryGenerationJobRepository;

  function build(): CancelGenerationJob {
    const c = container.createChildContainer();
    c.register(TOKENS.GENERATION_JOB_REPOSITORY, { useValue: repo });
    c.register(TOKENS.CLOCK, { useValue: clock });
    return c.resolve(CancelGenerationJob);
  }

  beforeEach(() => {
    repo = new InMemoryGenerationJobRepository();
  });

  it("正常系: 待機中のジョブは中止でき、終了時刻まで確定する", async () => {
    await repo.save(job(GenerationJobState.Queued));

    expect(await build().execute("job-1")).toBe(CancelJobOutcome.Cancelled);

    const saved = await repo.findById("job-1");
    expect(saved?.state).toBe(GenerationJobState.Cancelled);
    expect(saved?.summary).toBe("実行前に中止しました");
    expect(saved?.finishedAt).toBe("2026-07-29T10:00:00Z");
  });

  it("正常系: 実行中のジョブは中止に倒すが終了時刻は実行側に委ねる", async () => {
    // ここで終了にしてしまうと、実行側が決着を書く前に「終わった」ことになる。
    await repo.save(job(GenerationJobState.Running, 2));

    expect(await build().execute("job-1")).toBe(CancelJobOutcome.Cancelled);

    const saved = await repo.findById("job-1");
    expect(saved?.state).toBe(GenerationJobState.Cancelled);
    expect(saved?.summary).toContain("2 件まで処理して中止しました");
    expect(saved?.summary).toContain("未処理 1 件");
    expect(saved?.finishedAt).toBeNull();
  });

  it("異常系: 既に決着したジョブは中止できず結果も書き換えない", async () => {
    const finished = {
      ...job(GenerationJobState.Succeeded, 3),
      summary: "3 件の下書きを生成しました",
    };
    await repo.save(finished);

    expect(await build().execute("job-1")).toBe(CancelJobOutcome.AlreadyFinished);

    const saved = await repo.findById("job-1");
    expect(saved?.state).toBe(GenerationJobState.Succeeded);
    expect(saved?.summary).toBe("3 件の下書きを生成しました");
  });

  it("異常系: 中止済みのジョブをもう一度中止しても何も起きない", async () => {
    await repo.save(job(GenerationJobState.Cancelled));

    expect(await build().execute("job-1")).toBe(CancelJobOutcome.AlreadyFinished);
  });

  it("異常系: 見つからないジョブは notFound を返す", async () => {
    expect(await build().execute("missing")).toBe(CancelJobOutcome.NotFound);
  });
});
