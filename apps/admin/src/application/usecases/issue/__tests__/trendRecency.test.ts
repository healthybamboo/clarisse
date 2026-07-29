import { describe, expect, it } from "vitest";
import { isRecentTrend, TREND_RECENCY_DAYS } from "../trendRecency.ts";

const asOf = "2026-07-29T10:00:00Z";

describe("isRecentTrend", () => {
  it("正常系: 今日の出来事は新しい", () => {
    expect(isRecentTrend("2026-07-29", asOf)).toBe(true);
  });

  it("正常系: 期限ちょうど（7 日前）は新しいとみなす", () => {
    expect(isRecentTrend("2026-07-22", asOf)).toBe(true);
  });

  it("異常系: 期限を過ぎた出来事は中心に据えさせない", () => {
    // 原因側に置くのは構わないが、記事の中心にすると「いまの話」ではなくなる。
    expect(isRecentTrend("2026-07-21", asOf)).toBe(false);
  });

  it("異常系: 何年も前の出来事は当然に落とす", () => {
    expect(isRecentTrend("2024-01-15", asOf)).toBe(false);
  });

  it("異常系: 日付が分からないものは新しくない扱いにする", () => {
    // 通してしまうと、日付を書かないだけで古いニュースが素通りする。
    expect(isRecentTrend(null, asOf)).toBe(false);
  });

  it("異常系: 解釈できない日付は落とす", () => {
    expect(isRecentTrend("いつか", asOf)).toBe(false);
  });

  it("異常系: 未来の日付は誤りとして落とす", () => {
    expect(isRecentTrend("2026-08-10", asOf)).toBe(false);
  });

  it("正常系: 1 日ぶんの未来は時差のゆらぎとして許す", () => {
    // 現地時間で「明日」の日付が付くことがある。
    expect(isRecentTrend("2026-07-30", asOf)).toBe(true);
  });

  it("正常系: ISO 8601 の時刻つき表記も読める", () => {
    expect(isRecentTrend("2026-07-28T23:00:00Z", asOf)).toBe(true);
  });

  it("正常系: 日数を指定すれば期間を変えられる", () => {
    expect(isRecentTrend("2026-07-16", asOf, 14)).toBe(true);
    expect(isRecentTrend("2026-07-16", asOf, TREND_RECENCY_DAYS)).toBe(false);
  });

  it("正常系: タイムゾーンに依存せず同じ判定になる", () => {
    // 日付だけの表記を実行環境のローカル時刻で読むと、TZ 次第で 1 日ずれる。
    const original = process.env.TZ;
    try {
      process.env.TZ = "America/New_York";
      expect(isRecentTrend("2026-07-22", asOf)).toBe(true);
      expect(isRecentTrend("2026-07-21", asOf)).toBe(false);
    } finally {
      process.env.TZ = original;
    }
  });
});
