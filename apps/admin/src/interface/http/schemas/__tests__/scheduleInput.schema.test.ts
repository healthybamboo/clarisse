import { describe, expect, it } from "vitest";
import { ScheduleFrequency } from "../../../../application/schedule/scheduleFrequency.ts";
import { ScheduleInputSchema } from "../scheduleInput.schema.ts";

/** フォームから届く「有効な」入力の素（値はすべて文字列）。 */
const form = {
  enabled: "on",
  frequency: ScheduleFrequency.Daily,
  runHour: "3",
  runMinute: "30",
  intervalHours: "6",
  timeZone: "Asia/Tokyo",
  articlesPerRun: "25",
};

describe("ScheduleInputSchema", () => {
  it("正常系: 文字列のフォーム値をコマンドへ変換する", () => {
    expect(ScheduleInputSchema.parse(form)).toEqual({
      enabled: true,
      frequency: ScheduleFrequency.Daily,
      runHour: 3,
      runMinute: 30,
      intervalHours: 6,
      timeZone: "Asia/Tokyo",
      articlesPerRun: 25,
    });
  });

  it("正常系: チェックが外れて enabled が届かなければ無効として扱う", () => {
    const { enabled: _enabled, ...rest } = form;

    expect(ScheduleInputSchema.parse(rest).enabled).toBe(false);
  });

  it("異常系: 選択肢に無いタイムゾーンは弾く", () => {
    expect(() => ScheduleInputSchema.parse({ ...form, timeZone: "Mars/Olympus" })).toThrow();
  });

  it("異常系: 15 分刻みでない分は弾く", () => {
    expect(() => ScheduleInputSchema.parse({ ...form, runMinute: "7" })).toThrow();
  });

  it("異常系: 24 の約数でない間隔は弾く", () => {
    expect(() => ScheduleInputSchema.parse({ ...form, intervalHours: "5" })).toThrow();
  });

  it("異常系: 時が 0–23 の範囲外なら弾く", () => {
    expect(() => ScheduleInputSchema.parse({ ...form, runHour: "24" })).toThrow();
  });

  it("異常系: 1 回の本数が上限を超えたら弾く", () => {
    expect(() => ScheduleInputSchema.parse({ ...form, articlesPerRun: "101" })).toThrow();
  });

  it("異常系: 知らない頻度は弾く", () => {
    expect(() => ScheduleInputSchema.parse({ ...form, frequency: "HOURLY_ISH" })).toThrow();
  });
});
