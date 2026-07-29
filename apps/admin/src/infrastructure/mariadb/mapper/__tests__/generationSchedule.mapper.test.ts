import { describe, expect, it } from "vitest";
import type { GenerationSchedule } from "../../../../application/schedule/generationSchedule.ts";
import { ScheduleFrequency } from "../../../../application/schedule/scheduleFrequency.ts";
import {
  GenerationScheduleMapper,
  type GenerationScheduleRow,
} from "../generationSchedule.mapper.ts";
import { GenerationScheduleRowMapper } from "../generationScheduleRow.mapper.ts";

const row: GenerationScheduleRow = {
  id: "default",
  enabled: true,
  frequency: ScheduleFrequency.EveryNHours,
  runHour: 3,
  runMinute: 30,
  intervalHours: 6,
  timeZone: "Asia/Tokyo",
  articlesPerRun: 25,
  lastRunAt: "2026-07-29 00:30:00",
  nextRunAt: "2026-07-29 06:30:00",
  updatedAt: "2026-07-28 12:00:00",
};

describe("GenerationScheduleMapper", () => {
  it("正常系: 行を設定へ写し、時刻を ISO 8601 UTC へ揃える", () => {
    const schedule = new GenerationScheduleMapper().map(row);

    expect(schedule).toEqual({
      enabled: true,
      frequency: ScheduleFrequency.EveryNHours,
      runHour: 3,
      runMinute: 30,
      intervalHours: 6,
      timeZone: "Asia/Tokyo",
      articlesPerRun: 25,
      lastRunAt: "2026-07-29T00:30:00Z",
      nextRunAt: "2026-07-29T06:30:00Z",
      updatedAt: "2026-07-28T12:00:00Z",
    });
  });

  it("正常系: まだ実行していない設定は前回・次回が null のまま写る", () => {
    const schedule = new GenerationScheduleMapper().map({
      ...row,
      lastRunAt: null,
      nextRunAt: null,
    });

    expect(schedule.lastRunAt).toBeNull();
    expect(schedule.nextRunAt).toBeNull();
  });

  it("正常系: 小数秒つきの DATETIME でも秒精度へ丸める", () => {
    const schedule = new GenerationScheduleMapper().map({
      ...row,
      nextRunAt: "2026-07-29 06:30:00.123",
    });

    expect(schedule.nextRunAt).toBe("2026-07-29T06:30:00Z");
  });
});

describe("GenerationScheduleRowMapper", () => {
  it("正常系: 設定を挿入行へ写し、時刻を DATETIME リテラルへ戻す", () => {
    const schedule = new GenerationScheduleMapper().map(row);

    expect(new GenerationScheduleRowMapper().map(schedule)).toEqual({
      enabled: true,
      frequency: ScheduleFrequency.EveryNHours,
      runHour: 3,
      runMinute: 30,
      intervalHours: 6,
      timeZone: "Asia/Tokyo",
      articlesPerRun: 25,
      lastRunAt: "2026-07-29 00:30:00",
      nextRunAt: "2026-07-29 06:30:00",
    });
  });

  it("正常系: 固定キー（id）と更新時刻は挿入行に含めない（Repository と DB が決める）", () => {
    const insert = new GenerationScheduleRowMapper().map(new GenerationScheduleMapper().map(row));

    expect(insert).not.toHaveProperty("id");
    expect(insert).not.toHaveProperty("updatedAt");
  });

  it("正常系: 行 → 設定 → 行 の往復で値が保たれる", () => {
    const { id: _id, updatedAt: _updatedAt, ...rest } = row;
    const roundTrip = new GenerationScheduleRowMapper().map(
      new GenerationScheduleMapper().map(row),
    );

    expect(roundTrip).toEqual(rest);
  });

  it("正常系: 未実行（null）はそのまま null で書き戻す", () => {
    const schedule: GenerationSchedule = {
      ...new GenerationScheduleMapper().map(row),
      lastRunAt: null,
      nextRunAt: null,
    };

    const insert = new GenerationScheduleRowMapper().map(schedule);

    expect(insert.lastRunAt).toBeNull();
    expect(insert.nextRunAt).toBeNull();
  });
});
