import "reflect-metadata";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import type { Clock } from "../../../ports/clock.ts";
import type { ScheduleRunRepository } from "../../../ports/scheduleRunRepository.ts";
import type { GenerationSchedule } from "../../../schedule/generationSchedule.ts";
import { ScheduleFrequency } from "../../../schedule/scheduleFrequency.ts";
import type { ScheduleRun } from "../../../schedule/scheduleRun.ts";
import { EnqueueGenerationJob } from "../../generationJob/enqueueGenerationJob.ts";
import type { NewGenerationJobCommand } from "../../generationJob/newGenerationJobCommand.ts";
import type { NotificationEvent } from "../../notification/notificationEvent.ts";
import type { NotifyEvent } from "../../notification/notifyEvent.ts";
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

/** 積まれたジョブを記録する {@link EnqueueGenerationJob} fake（失敗も再現できる）。 */
class RecordingEnqueue {
  readonly commands: NewGenerationJobCommand[] = [];
  constructor(private readonly failure: Error | null = null) {}
  async execute(command: NewGenerationJobCommand): Promise<{ id: string }> {
    if (this.failure !== null) throw this.failure;
    this.commands.push(command);
    return { id: command.id };
  }
}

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
 * @param enqueue - 積む口の fake。
 * @returns ユースケースと、検証に使う fake 群。
 */
function build(
  schedule: GenerationSchedule | null,
  enqueue: RecordingEnqueue = new RecordingEnqueue(),
): {
  usecase: TickGenerationSchedule;
  repo: InMemoryGenerationScheduleRepository;
  notifier: RecordingNotifyEvent;
  enqueue: RecordingEnqueue;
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
  c.register(TOKENS.ID_GENERATOR, { useValue: { next: () => "job-1" } });
  c.register(TOKENS.NOTIFY_EVENT, { useValue: notifier as unknown as NotifyEvent });
  c.register(EnqueueGenerationJob, { useValue: enqueue as unknown as EnqueueGenerationJob });
  return { usecase: c.resolve(TickGenerationSchedule), repo, notifier, enqueue, runs };
}

describe("TickGenerationSchedule", () => {
  it("正常系: 予定時刻を過ぎていれば「トピックの抽出」ジョブを積むだけにする", async () => {
    // 起動口は起点でしかない。抽出そのものを同期で抱えると、失敗が起動口に埋もれて追えなくなる。
    const { usecase, enqueue } = build(dueSchedule());

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.Queued);
    expect(enqueue.commands).toHaveLength(1);
    expect(enqueue.commands[0].params).toEqual({
      kind: GenerationJobKind.TrendDiscovery,
      targetCount: 25,
      triggeredAtIso: "2026-07-29T06:00:00Z",
    });
  });

  it("正常系: 積んだジョブの ID を返して記録にも残す", async () => {
    const { usecase, runs } = build(dueSchedule());

    const result = await usecase.execute();

    expect(result.jobId).toBe("job-1");
    expect(runs.recorded[0].jobId).toBe("job-1");
    expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.Queued);
    expect(runs.recorded[0].error).toBeNull();
  });

  it("正常系: 積む前に実行実績を進める（同じ回を二度起こさない）", async () => {
    const { usecase, repo } = build(dueSchedule());

    await usecase.execute();

    expect(repo.current?.lastRunAt).toBe(NOW);
    expect(repo.current?.nextRunAt).toBe("2026-07-29T12:00:00Z");
  });

  it("正常系: 進めたあとにもう一度叩かれても積まない", async () => {
    const { usecase, enqueue } = build(dueSchedule());

    await usecase.execute();
    const second = await usecase.execute();

    expect(second.outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(enqueue.commands).toHaveLength(1);
  });

  it("正常系: 積めた回は通知を出さない（結果の通知は各ジョブが出す）", async () => {
    const { usecase, notifier } = build(dueSchedule());

    await usecase.execute();

    expect(notifier.sent).toEqual([]);
  });

  it("異常系: まだ予定時刻でなければ何もしない", async () => {
    const { usecase, enqueue, runs } = build(dueSchedule({ nextRunAt: "2026-07-29T12:00:00Z" }));

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(enqueue.commands).toEqual([]);
    // 10 分ごとの空振りで記録が埋まらないよう、対象外の回は残さない。
    expect(runs.recorded).toEqual([]);
  });

  it("異常系: 無効化されていれば積まない", async () => {
    const { usecase, enqueue } = build(dueSchedule({ enabled: false }));

    expect((await usecase.execute()).outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(enqueue.commands).toEqual([]);
  });

  it("異常系: 設定が未保存なら積まない", async () => {
    const { usecase, enqueue } = build(null);

    expect((await usecase.execute()).outcome).toBe(ScheduleTickOutcome.NotDue);
    expect(enqueue.commands).toEqual([]);
  });

  it("異常系: 積むのに失敗しても例外にせず、通知して次回時刻は進める", async () => {
    // 同じ失敗を延々と繰り返すより、次の回に賭ける方が運用が読める。
    const { usecase, repo, notifier, runs } = build(
      dueSchedule(),
      new RecordingEnqueue(new Error("DB に書けませんでした")),
    );

    const result = await usecase.execute();

    expect(result.outcome).toBe(ScheduleTickOutcome.Failed);
    expect(result.error).toContain("DB に書けませんでした");
    expect(repo.current?.nextRunAt).toBe("2026-07-29T12:00:00Z");
    expect(notifier.sent).toHaveLength(1);
    expect(runs.recorded[0].outcome).toBe(ScheduleTickOutcome.Failed);
    expect(runs.recorded[0].error).toContain("DB に書けませんでした");
  });
});
