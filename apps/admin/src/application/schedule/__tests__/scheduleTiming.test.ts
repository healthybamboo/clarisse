import { describe, expect, it } from "vitest";
import { DEFAULT_GENERATION_SCHEDULE, type GenerationSchedule } from "../generationSchedule.ts";
import { ScheduleFrequency } from "../scheduleFrequency.ts";
import { computeNextRunAt, isScheduleDue, type ScheduleTiming } from "../scheduleTiming.ts";

/**
 * 検証用のスケジュールを作る（既定を部分的に上書きする）。
 * @param overrides - 上書きしたい項目。
 * @returns 検証用の {@link GenerationSchedule}。
 */
function schedule(overrides: Partial<GenerationSchedule> = {}): GenerationSchedule {
  return { ...DEFAULT_GENERATION_SCHEDULE, ...overrides };
}

/** 毎日 3:00（東京）の指定。 */
const DAILY_TOKYO_3AM: ScheduleTiming = {
  frequency: ScheduleFrequency.Daily,
  runHour: 3,
  runMinute: 0,
  intervalHours: 6,
  timeZone: "Asia/Tokyo",
};

describe("computeNextRunAt", () => {
  it("正常系: 毎日指定は当日の予定時刻がまだ来ていなければその時刻を返す（UTC 指定）", () => {
    const timing: ScheduleTiming = { ...DAILY_TOKYO_3AM, timeZone: "UTC" };

    expect(computeNextRunAt(timing, "2026-07-29T01:00:00.000Z")).toBe("2026-07-29T03:00:00Z");
  });

  it("正常系: 毎日指定で予定時刻を過ぎていれば翌日の同時刻になる", () => {
    const timing: ScheduleTiming = { ...DAILY_TOKYO_3AM, timeZone: "UTC" };

    expect(computeNextRunAt(timing, "2026-07-29T03:30:00.000Z")).toBe("2026-07-30T03:00:00Z");
  });

  it("正常系: 予定時刻ちょうどは「次」に含めない（同じ回を二度返さない）", () => {
    const timing: ScheduleTiming = { ...DAILY_TOKYO_3AM, timeZone: "UTC" };

    expect(computeNextRunAt(timing, "2026-07-29T03:00:00.000Z")).toBe("2026-07-30T03:00:00Z");
  });

  it("正常系: タイムゾーンを跨ぐ指定は現地時刻で解釈する（東京 3:00 = 前日 18:00 UTC）", () => {
    expect(computeNextRunAt(DAILY_TOKYO_3AM, "2026-07-29T10:00:00.000Z")).toBe(
      "2026-07-29T18:00:00Z",
    );
  });

  it("正常系: 東京の予定時刻を過ぎていれば翌日ぶん（+24h）になる", () => {
    expect(computeNextRunAt(DAILY_TOKYO_3AM, "2026-07-29T19:00:00.000Z")).toBe(
      "2026-07-30T18:00:00Z",
    );
  });

  it("正常系: N 時間ごとは現地 0 時を基点にした等間隔スロットを返す", () => {
    const timing: ScheduleTiming = {
      frequency: ScheduleFrequency.EveryNHours,
      runHour: 3,
      runMinute: 0,
      intervalHours: 6,
      timeZone: "UTC",
    };

    expect(computeNextRunAt(timing, "2026-07-29T05:59:00.000Z")).toBe("2026-07-29T06:00:00Z");
    expect(computeNextRunAt(timing, "2026-07-29T06:00:00.000Z")).toBe("2026-07-29T12:00:00Z");
    expect(computeNextRunAt(timing, "2026-07-29T18:30:00.000Z")).toBe("2026-07-30T00:00:00Z");
  });

  it("正常系: N 時間ごとでも分の指定を反映する", () => {
    const timing: ScheduleTiming = {
      frequency: ScheduleFrequency.EveryNHours,
      runHour: 0,
      runMinute: 30,
      intervalHours: 12,
      timeZone: "UTC",
    };

    expect(computeNextRunAt(timing, "2026-07-29T00:00:00.000Z")).toBe("2026-07-29T00:30:00Z");
    expect(computeNextRunAt(timing, "2026-07-29T00:30:00.000Z")).toBe("2026-07-29T12:30:00Z");
  });

  it("正常系: 夏時間のある地域でも現地の指定時刻を保つ（NY 3:00 は夏 07:00Z・冬 08:00Z）", () => {
    const timing: ScheduleTiming = {
      frequency: ScheduleFrequency.Daily,
      runHour: 3,
      runMinute: 0,
      intervalHours: 6,
      timeZone: "America/New_York",
    };

    expect(computeNextRunAt(timing, "2026-07-29T00:00:00.000Z")).toBe("2026-07-29T07:00:00Z");
    expect(computeNextRunAt(timing, "2026-01-29T00:00:00.000Z")).toBe("2026-01-29T08:00:00Z");
  });

  it("異常系: 基準時刻が読めなければ RangeError を投げる", () => {
    expect(() => computeNextRunAt(DAILY_TOKYO_3AM, "not-a-time")).toThrow(RangeError);
  });
});

describe("isScheduleDue", () => {
  it("正常系: 予定時刻ちょうどは起動する", () => {
    const target = schedule({ enabled: true, nextRunAt: "2026-07-29T03:00:00Z" });

    expect(isScheduleDue(target, "2026-07-29T03:00:00.000Z")).toBe(true);
  });

  it("正常系: 予定時刻を過ぎていれば（ティッカーの間隔ぶん遅れても）起動する", () => {
    const target = schedule({ enabled: true, nextRunAt: "2026-07-29T03:00:00Z" });

    expect(isScheduleDue(target, "2026-07-29T03:07:00.000Z")).toBe(true);
  });

  it("異常系: 予定時刻がまだ来ていなければ起動しない", () => {
    const target = schedule({ enabled: true, nextRunAt: "2026-07-29T03:00:00Z" });

    expect(isScheduleDue(target, "2026-07-29T02:59:59.000Z")).toBe(false);
  });

  it("異常系: 無効化されていれば予定時刻を過ぎていても起動しない", () => {
    const target = schedule({ enabled: false, nextRunAt: "2026-07-29T03:00:00Z" });

    expect(isScheduleDue(target, "2026-07-29T09:00:00.000Z")).toBe(false);
  });

  it("異常系: 次回実行時刻が決まっていなければ起動しない", () => {
    const target = schedule({ enabled: true, nextRunAt: null });

    expect(isScheduleDue(target, "2026-07-29T09:00:00.000Z")).toBe(false);
  });

  it("異常系: 今回分を既に実行済みなら（次回時刻が未更新でも）起動しない", () => {
    const target = schedule({
      enabled: true,
      nextRunAt: "2026-07-29T03:00:00Z",
      lastRunAt: "2026-07-29T03:00:05Z",
    });

    expect(isScheduleDue(target, "2026-07-29T03:10:00.000Z")).toBe(false);
  });

  it("正常系: 前回実行が今回の予定時刻より前なら（間隔が経っていれば）起動する", () => {
    const target = schedule({
      enabled: true,
      nextRunAt: "2026-07-29T06:00:00Z",
      lastRunAt: "2026-07-29T00:00:03Z",
    });

    expect(isScheduleDue(target, "2026-07-29T06:00:00.000Z")).toBe(true);
  });

  it("異常系: 時刻として読めない値なら起動しない（黙って暴走させない）", () => {
    const target = schedule({ enabled: true, nextRunAt: "壊れた値" });

    expect(isScheduleDue(target, "2026-07-29T09:00:00.000Z")).toBe(false);
  });
});
