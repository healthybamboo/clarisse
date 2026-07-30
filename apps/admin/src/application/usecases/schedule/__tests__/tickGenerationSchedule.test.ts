import "reflect-metadata";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { Clock } from "../../../ports/clock.ts";
import type { ScheduleRunRepository } from "../../../ports/scheduleRunRepository.ts";
import type { GenerationSchedule } from "../../../schedule/generationSchedule.ts";
import { ScheduleFrequency } from "../../../schedule/scheduleFrequency.ts";
import type { ScheduleRun } from "../../../schedule/scheduleRun.ts";
import type { NotificationEvent } from "../../notification/notificationEvent.ts";
import type { NotifyEvent } from "../../notification/notifyEvent.ts";
import {
  RunScheduledBatchGeneration,
  type ScheduledBatchResult,
} from "../runScheduledBatchGeneration.ts";
import { ScheduleTickOutcome, TickGenerationSchedule } from "../tickGenerationSchedule.ts";
import { InMemoryGenerationScheduleRepository } from "./inMemoryGenerationScheduleRepository.ts";

const NOW = "2026-07-29T06:02:00.000Z";

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  nowIso(): string {
    return NOW;
  }
}

/** 送った通知本文を記録するだけの {@link NotifyEvent} fake。 */
class RecordingNotifyEvent {
  readonly sent: { event: NotificationEvent; text: string }[] = [];
  async execute(event: NotificationEvent, text: string): Promise<boolean> {
    this.sent.push({ event, text });
    return true;
  }
}

/** 呼ばれた引数を記録する {@link RunScheduledBatchGeneration} fake。 */
class RecordingBatch {
  readonly calls: { targetCount: number; dueAt: string }[] = [];
  constructor(
    private readonly result: ScheduledBatchResult | (() => never) = {
      jobId: "job-1",
      queued: 25,
      categories: 11,
      rateLimited: false,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: [],
    },
  ) {}
  async execute(targetCount: number, dueAt: string): Promise<ScheduledBatchResult> {
    this.calls.push({ targetCount, dueAt });
    if (typeof this.result === "function") return this.result();
    return this.result;
  }
}

/** 有効・6 時間ごと・次回 06:00 のスケジュール（いま 06:02 なので実行すべき状態）。 */
function dueSchedule(overrides: Partial<GenerationSchedule> = {}): GenerationSchedule {
  return {
    enabled: true,
    frequency: ScheduleFrequency.EveryNHours,
    runHour: 0,
    runMinute: 0,
    intervalHours: 6,
    timeZone: "UTC",
    articlesPerRun: 25,
    lastRunAt: "2026-07-29T00:00:01Z",
    nextRunAt: "2026-07-29T06:00:00Z",
    updatedAt: "2026-07-28T00:00:00Z",
    ...overrides,
  };
}

/**
 * ティッカー 1 回ぶんを実行できる子コンテナを組む。
 * @param schedule - あらかじめ保存しておく設定。未保存を試すなら `null`。
 * @param batch - バッチの fake。
 * @returns ユースケースと、検証に使う fake 群。
 */
/** 記録された実行履歴を溜めるだけの fake（{@link ScheduleRunRepository}）。 */
class RecordingScheduleRuns implements ScheduleRunRepository {
  readonly recorded: ScheduleRun[] = [];
  async record(run: ScheduleRun): Promise<void> {
    this.recorded.push(run);
  }
  async findRecent(): Promise<ScheduleRun[]> {
    return [...this.recorded];
  }
  async count(): Promise<number> {
    return this.recorded.length;
  }
}

function build(
  schedule: GenerationSchedule | null,
  batch: RecordingBatch = new RecordingBatch(),
): {
  usecase: TickGenerationSchedule;
  repo: InMemoryGenerationScheduleRepository;
  notifier: RecordingNotifyEvent;
  batch: RecordingBatch;
  runs: RecordingScheduleRuns;
} {
  const runs = new RecordingScheduleRuns();
  const repo = new InMemoryGenerationScheduleRepository();
  repo.current = schedule;
  const notifier = new RecordingNotifyEvent();
  const c = container.createChildContainer();
  c.register(TOKENS.GENERATION_SCHEDULE_REPOSITORY, { useValue: repo });
  c.register(TOKENS.CLOCK, { useValue: new FixedClock() });
  c.register(TOKENS.SCHEDULE_RUN_REPOSITORY, { useValue: runs });
  c.register(TOKENS.ID_GENERATOR, {
    useValue: { next: () => `run-${runs.recorded.length + 1}` },
  });
  c.register(TOKENS.NOTIFY_EVENT, { useValue: notifier as unknown as NotifyEvent });
  c.register(RunScheduledBatchGeneration, {
    useValue: batch as unknown as RunScheduledBatchGeneration,
  });
  return { usecase: c.resolve(TickGenerationSchedule), repo, notifier, batch, runs };
}

describe("TickGenerationSchedule", () => {
  it("正常系: 予定時刻を過ぎていればバッチを起こし、目標本数を渡す", async () => {
    const { usecase, batch } = build(dueSchedule());

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.Queued);
    expect(result.queued).toBe(25);
    expect(result.jobId).toBe("job-1");
    expect(batch.calls).toEqual([{ targetCount: 25, dueAt: "2026-07-29T06:00:00Z" }]);
  });

  it("正常系: 起動する前に実行実績を進める（同じ回を二度起こさない）", async () => {
    const { usecase, repo } = build(dueSchedule());

    await usecase.execute();

    expect(repo.current?.lastRunAt).toBe(NOW);
    expect(repo.current?.nextRunAt).toBe("2026-07-29T12:00:00Z");
    // 進めた保存はバッチ実行前の 1 回だけ（ジョブ側の状態はジョブ表が持つ）。
    expect(repo.history).toHaveLength(1);
  });

  it("正常系: 進めたあとにもう一度叩かれても起動しない", async () => {
    const { usecase, batch } = build(dueSchedule());

    await usecase.execute();
    const second = await usecase.execute();

    expect(second.outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(batch.calls).toHaveLength(1);
  });

  it("正常系: 成功した回は通知を出さない（完了通知はジョブ側が 1 通出す）", async () => {
    const { usecase, notifier } = build(dueSchedule());

    await usecase.execute();

    expect(notifier.sent).toHaveLength(0);
  });

  it("異常系: まだ予定時刻でなければ何もしない", async () => {
    const { usecase, batch, repo } = build(dueSchedule({ nextRunAt: "2026-07-29T12:00:00Z" }));

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(result.nextRunAt).toBe("2026-07-29T12:00:00Z");
    expect(batch.calls).toHaveLength(0);
    expect(repo.history).toHaveLength(0);
  });

  it("異常系: 無効化されていれば起動しない", async () => {
    const { usecase, batch } = build(dueSchedule({ enabled: false }));

    expect((await usecase.execute()).outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(batch.calls).toHaveLength(0);
  });

  it("異常系: 設定が未保存なら起動しない", async () => {
    const { usecase, batch } = build(null);

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(result.nextRunAt).toBeNull();
    expect(batch.calls).toHaveLength(0);
  });

  it("異常系: レート上限で打ち切ったら上限停止として通知する", async () => {
    const batch = new RecordingBatch({
      jobId: "job-1",
      queued: 8,
      categories: 4,
      rateLimited: true,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: [],
    });
    const { usecase, notifier } = build(dueSchedule(), batch);

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.RateLimited);
    expect(result.queued).toBe(8);
    expect(notifier.sent[0]?.text).toContain("レート上限で停止しました");
  });

  it("異常系: 1 本も積めなかったら通知する", async () => {
    const batch = new RecordingBatch({
      jobId: null,
      queued: 0,
      categories: 0,
      rateLimited: false,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: [],
    });
    const { usecase, notifier } = build(dueSchedule(), batch);

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.NothingToQueue);
    expect(notifier.sent[0]?.text).toContain("作る主題がありませんでした");
  });

  it("異常系: バッチが失敗しても例外にせず、理由を通知して次回時刻は進める", async () => {
    const batch = new RecordingBatch(() => {
      throw new Error("使える AI プロバイダがありません。");
    });
    const { usecase, notifier, repo } = build(dueSchedule(), batch);

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.Failed);
    expect(result.error).toBe("使える AI プロバイダがありません。");
    expect(notifier.sent[0]?.text).toContain("定期生成の起動に失敗しました");
    expect(repo.current?.nextRunAt).toBe("2026-07-29T12:00:00Z");
  });

  it("正常系: 1 本も積めなかった回も記録に残す（ジョブが無い理由が追える）", async () => {
    // 実行実績はバッチの前に進むので、これが無いと「起動したのにジョブが無い」が説明できない。
    const batch = new RecordingBatch({
      jobId: null,
      queued: 0,
      categories: 0,
      rateLimited: false,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: [],
    });
    const { usecase, runs } = build(dueSchedule(), batch);

    await usecase.execute();

    expect(runs.recorded).toHaveLength(1);
    expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.NothingToQueue);
    expect(runs.recorded[0].jobId).toBeNull();
    expect(runs.recorded[0].queuedCount).toBe(0);
  });

  it("正常系: 積めた回はジョブ ID つきで記録する", async () => {
    const batch = new RecordingBatch({
      jobId: "job-1",
      queued: 3,
      categories: 2,
      rateLimited: false,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: [],
    });
    const { usecase, runs } = build(dueSchedule(), batch);

    await usecase.execute();

    expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.Queued);
    expect(runs.recorded[0].jobId).toBe("job-1");
    expect(runs.recorded[0].queuedCount).toBe(3);
  });

  it("正常系: 失敗した回も理由つきで記録する", async () => {
    const batch = new RecordingBatch(() => {
      throw new Error("トレンド取得に失敗しました");
    });
    const { usecase, runs } = build(dueSchedule(), batch);

    await usecase.execute();

    expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.Failed);
    expect(runs.recorded[0].error).toContain("トレンド取得に失敗しました");
  });

  it("正常系: 実行対象外の回は記録しない（10 分ごとの空振りで埋まらないようにする）", async () => {
    const { usecase, runs } = build(null);

    await usecase.execute();

    expect(runs.recorded).toEqual([]);
  });

  it("正常系: 1 本も積めなかった回は理由（除外の内訳と AI の返り値）を記録に残す", () => {
    // 「対象なし」だけでは、書式違いで日付が読めていないのか本当に古い話題しか無いのか分からない。
    const batch = new RecordingBatch({
      jobId: null,
      queued: 0,
      categories: 0,
      rateLimited: false,
      discarded: { total: 3, undated: 2, stale: 1, samples: ["2026/07/28", "(未記入)"] },
      failures: [],
    });
    const { usecase, runs } = build(dueSchedule(), batch);

    return usecase.execute().then(() => {
      expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.NothingToQueue);
      expect(runs.recorded[0].error).toContain("3 件を除外");
      expect(runs.recorded[0].error).toContain("日付が読めない 2 件");
      expect(runs.recorded[0].error).toContain("2026/07/28");
    });
  });

  it("正常系: 積めた回には除外の理由を残さない（余計な行を作らない）", async () => {
    const { usecase, runs } = build(dueSchedule());

    await usecase.execute();

    expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.Queued);
    expect(runs.recorded[0].error).toBeNull();
  });

  it("正常系: カテゴリごとの取得失敗を理由に出す（ログに消さない）", async () => {
    // 全カテゴリで失敗すると 0 件になる。以前はログにだけ書いていたので画面から原因が見えなかった。
    const batch = new RecordingBatch({
      jobId: null,
      queued: 0,
      categories: 0,
      rateLimited: false,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: ["経済: web 検索が拒否されました", "技術: 出力がスキーマに合いません"],
    });
    const { usecase, runs, notifier } = build(dueSchedule(), batch);

    await usecase.execute();

    expect(runs.recorded[0].error).toContain("トレンド取得に失敗");
    expect(runs.recorded[0].error).toContain("web 検索が拒否されました");
    // 通知にも出す（受け取った側が動けるように）。
    expect(notifier.sent[0]?.text).toContain("web 検索が拒否されました");
  });

  it("正常系: 失敗も除外も無い 0 件は「候補が返らなかった」と言い切る", async () => {
    // 何も起きていないのに 0 件なら、AI が候補そのものを返していない。空欄にすると原因不明のまま。
    const batch = new RecordingBatch({
      jobId: null,
      queued: 0,
      categories: 0,
      rateLimited: false,
      discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      failures: [],
    });
    const { usecase, runs } = build(dueSchedule(), batch);

    await usecase.execute();

    expect(runs.recorded[0].error).toContain("1 件も返しませんでした");
  });
});
