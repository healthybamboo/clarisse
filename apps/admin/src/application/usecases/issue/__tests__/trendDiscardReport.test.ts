import { describe, expect, it } from "vitest";
import {
  buildTrendDiscardReport,
  describeTrendDiscard,
  mergeTrendDiscardReports,
} from "../trendDiscardReport.ts";

describe("buildTrendDiscardReport", () => {
  it("正常系: 読めない日付と期間外を区別して数える", () => {
    // この区別が付かないと「書式違いなのか本当に古いのか」を切り分けられない。
    const report = buildTrendDiscardReport(["2026-01-01", null, "最近", "2025-05-05"]);

    expect(report.total).toBe(4);
    expect(report.undated).toBe(2);
    expect(report.stale).toBe(2);
  });

  it("正常系: 読めなかった値を優先して実例に出す（書式違いの答えになる）", () => {
    const report = buildTrendDiscardReport(["2026-01-01", "先週ごろ", null]);

    expect(report.samples[0]).toBe("先週ごろ");
    expect(report.samples).toContain("(未記入)");
  });

  it("正常系: 日付の後ろにノイズが付いていても読めたものとして数える", () => {
    // 「2026年7月28日 ごろ」は先頭の日付が読めるので、書式違い（日付不明）ではなく期間外に数える。
    const report = buildTrendDiscardReport(["2026年7月28日 ごろ", "2026/07/01 に発生"]);

    expect(report.undated).toBe(0);
    expect(report.stale).toBe(2);
  });

  it("正常系: 実例は 3 件までに絞る（1 行が読めなくなるため）", () => {
    expect(buildTrendDiscardReport(["a", "b", "c", "d", "e"]).samples).toHaveLength(3);
  });

  it("異常系: 落としていなければ全部 0", () => {
    expect(buildTrendDiscardReport([])).toEqual({
      total: 0,
      undated: 0,
      stale: 0,
      samples: [],
    });
  });
});

describe("mergeTrendDiscardReports", () => {
  it("正常系: カテゴリ横断で足し合わせる", () => {
    const merged = mergeTrendDiscardReports(
      buildTrendDiscardReport(["最近"]),
      buildTrendDiscardReport(["2025-01-01"]),
    );

    expect(merged.total).toBe(2);
    expect(merged.undated).toBe(1);
    expect(merged.stale).toBe(1);
  });
});

describe("describeTrendDiscard", () => {
  it("正常系: 内訳と AI が返した実値を 1 行にまとめる", () => {
    const line = describeTrendDiscard(buildTrendDiscardReport(["いつか", null]), 7);

    expect(line).toContain("直近 7 日の条件で 2 件を除外");
    expect(line).toContain("日付が読めない 2 件");
    expect(line).toContain("AI が返した値:");
    expect(line).toContain("いつか");
  });

  it("正常系: 期間外だけのときは日付不明を出さない", () => {
    const line = describeTrendDiscard(buildTrendDiscardReport(["2025-01-01"]), 7);

    expect(line).toContain("期間外 1 件");
    expect(line).not.toContain("日付が読めない");
  });

  it("異常系: 落としていなければ空文字（記録に余計な行を残さない）", () => {
    expect(describeTrendDiscard(buildTrendDiscardReport([]), 7)).toBe("");
  });
});
