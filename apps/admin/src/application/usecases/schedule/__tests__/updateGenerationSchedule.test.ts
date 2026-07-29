import "reflect-metadata";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { Clock } from "../../../ports/clock.ts";
import { ScheduleFrequency } from "../../../schedule/scheduleFrequency.ts";
import type { GenerationScheduleCommand } from "../generationScheduleCommand.ts";
import { UpdateGenerationSchedule } from "../updateGenerationSchedule.ts";
import { InMemoryGenerationScheduleRepository } from "./inMemoryGenerationScheduleRepository.ts";

const NOW = "2026-07-29T10:00:00.000Z";

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  nowIso(): string {
    return NOW;
  }
}

/** 「毎日 3:00（UTC）・25 本」の有効な指定。 */
const command: GenerationScheduleCommand = {
  enabled: true,
  frequency: ScheduleFrequency.Daily,
  runHour: 3,
  runMinute: 0,
  intervalHours: 6,
  timeZone: "UTC",
  articlesPerRun: 25,
};

describe("UpdateGenerationSchedule", () => {
  let repo: InMemoryGenerationScheduleRepository;
  let usecase: UpdateGenerationSchedule;

  beforeEach(() => {
    repo = new InMemoryGenerationScheduleRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.GENERATION_SCHEDULE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.CLOCK, { useValue: new FixedClock() });
    usecase = c.resolve(UpdateGenerationSchedule);
  });

  it("正常系: 選んだ内容から次回実行時刻を導いて保存する（cron 式は保存しない）", async () => {
    const saved = await usecase.execute(command);

    // いま 10:00 UTC なので、毎日 3:00 の次は翌日。
    expect(saved.nextRunAt).toBe("2026-07-30T03:00:00Z");
    expect(saved.updatedAt).toBe(NOW);
    expect(repo.current?.nextRunAt).toBe("2026-07-30T03:00:00Z");
  });

  it("正常系: 「時間ごと」は現地 0 時を基点にした次のスロットになる", async () => {
    const saved = await usecase.execute({
      ...command,
      frequency: ScheduleFrequency.EveryNHours,
      intervalHours: 6,
    });

    expect(saved.nextRunAt).toBe("2026-07-29T12:00:00Z");
  });

  it("正常系: 無効にすると次回実行時刻を消す（予定が残っているように見せない）", async () => {
    const saved = await usecase.execute({ ...command, enabled: false });

    expect(saved.enabled).toBe(false);
    expect(saved.nextRunAt).toBeNull();
  });

  it("正常系: 前回の実行実績は保存で消さずに引き継ぐ", async () => {
    repo.current = {
      ...command,
      lastRunAt: "2026-07-28T03:00:00Z",
      nextRunAt: "2026-07-29T03:00:00Z",
      updatedAt: "2026-07-28T03:00:00Z",
    };

    const saved = await usecase.execute(command);

    expect(saved.lastRunAt).toBe("2026-07-28T03:00:00Z");
  });

  it("正常系: タイムゾーンを変えると次回実行時刻もその現地時刻で決まる", async () => {
    const saved = await usecase.execute({ ...command, timeZone: "Asia/Tokyo" });

    // 東京 3:00 は前日 18:00 UTC。いま 10:00 UTC なので当日ぶんがまだ来ていない。
    expect(saved.nextRunAt).toBe("2026-07-29T18:00:00Z");
  });
});
