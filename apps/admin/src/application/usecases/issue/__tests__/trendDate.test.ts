import { describe, expect, it } from "vitest";
import { parseTrendDate } from "../trendDate.ts";

describe("parseTrendDate", () => {
  it("正常系: スキーマどおりの YYYY-MM-DD を読む", () => {
    expect(parseTrendDate("2026-07-28")).toBe("2026-07-28");
  });

  it("正常系: 0 埋めが無くても読む", () => {
    expect(parseTrendDate("2026-7-8")).toBe("2026-07-08");
  });

  it("正常系: スラッシュ区切りを読む", () => {
    // モデルはスキーマに書いても別書式を返してくる。ここが読めないと全件が日付不明になる。
    expect(parseTrendDate("2026/07/28")).toBe("2026-07-28");
  });

  it("正常系: ドット区切りを読む", () => {
    expect(parseTrendDate("2026.07.28")).toBe("2026-07-28");
  });

  it("正常系: 和文表記を読む", () => {
    expect(parseTrendDate("2026年7月28日")).toBe("2026-07-28");
    expect(parseTrendDate("2026 年 7 月 28 日")).toBe("2026-07-28");
  });

  it("正常系: 月名が先の表記を読む", () => {
    expect(parseTrendDate("July 28, 2026")).toBe("2026-07-28");
    expect(parseTrendDate("Jul 28 2026")).toBe("2026-07-28");
    expect(parseTrendDate("July 28th, 2026")).toBe("2026-07-28");
  });

  it("正常系: 日が先の表記を読む", () => {
    expect(parseTrendDate("28 July 2026")).toBe("2026-07-28");
    expect(parseTrendDate("28th Jul 2026")).toBe("2026-07-28");
  });

  it("正常系: ISO の時刻つきは先頭の日付だけ採る", () => {
    expect(parseTrendDate("2026-07-28T23:00:00Z")).toBe("2026-07-28");
  });

  it("異常系: 年が先に来ない月日表記は読まない（月と日を取り違えないため）", () => {
    // 07/28/2026 と 28/07/2026 は国で順が逆。取り違えると判定が静かに狂う。
    expect(parseTrendDate("07/28/2026")).toBeNull();
  });

  it("異常系: 範囲外の月日は読まない", () => {
    expect(parseTrendDate("2026-13-01")).toBeNull();
    expect(parseTrendDate("2026-07-00")).toBeNull();
  });

  it("異常系: 日付を含まない文字列・空・null は不明", () => {
    expect(parseTrendDate("最近")).toBeNull();
    expect(parseTrendDate("")).toBeNull();
    expect(parseTrendDate("   ")).toBeNull();
    expect(parseTrendDate(null)).toBeNull();
    expect(parseTrendDate(undefined)).toBeNull();
  });

  it("正常系: 月名は先頭 3 文字で引くので綴りの揺れを許容する", () => {
    // `Jul` / `July` / `Julho`（ポルトガル語）などを同じ月として拾うための設計。
    expect(parseTrendDate("Julho 28, 2026")).toBe("2026-07-28");
  });

  it("異常系: 月名として引けない語は読まない", () => {
    expect(parseTrendDate("Someday 28, 2026")).toBeNull();
  });
});
