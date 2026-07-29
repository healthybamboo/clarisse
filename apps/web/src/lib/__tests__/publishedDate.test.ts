import { describe, expect, it } from "vitest";
import { formatPublishedDate } from "../publishedDate";

describe("formatPublishedDate", () => {
  it("正常系: en は「July 28, 2026」形式で返す", () => {
    expect(formatPublishedDate("2026-07-28T09:30:00Z", "en")).toBe("July 28, 2026");
  });

  it("正常系: ja は「2026年7月28日」形式で返す（月日はゼロ埋めしない）", () => {
    expect(formatPublishedDate("2026-07-08T09:30:00Z", "ja")).toBe("2026年7月8日");
  });

  it("正常系: 時刻を含まない日付だけの文字列も受け付ける", () => {
    expect(formatPublishedDate("2026-01-01", "en")).toBe("January 1, 2026");
    expect(formatPublishedDate("2026-12-31", "ja")).toBe("2026年12月31日");
  });

  it("正常系: 実行環境のタイムゾーンに依らず UTC の暦日で決まる", () => {
    // TZ を変えても文字列の日付部分だけを読むので結果は動かない（環境依存の表示ぶれを防ぐ）。
    const original = process.env.TZ;
    try {
      process.env.TZ = "Pacific/Kiritimati"; // UTC+14
      const ahead = formatPublishedDate("2026-07-28T23:00:00Z", "en");
      process.env.TZ = "Pacific/Midway"; // UTC-11
      const behind = formatPublishedDate("2026-07-28T23:00:00Z", "en");
      expect(ahead).toBe("July 28, 2026");
      expect(behind).toBe("July 28, 2026");
    } finally {
      if (original === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = original;
      }
    }
  });

  it("正常系: 月末・うるう日も正しく通す", () => {
    expect(formatPublishedDate("2024-02-29T00:00:00Z", "en")).toBe("February 29, 2024");
  });

  it("異常系: null・空文字は null を返す（何も表示しない）", () => {
    expect(formatPublishedDate(null, "en")).toBeNull();
    expect(formatPublishedDate("", "ja")).toBeNull();
  });

  it("異常系: ISO 8601 として読めない文字列は null を返す", () => {
    expect(formatPublishedDate("not-a-date", "en")).toBeNull();
    expect(formatPublishedDate("2026/07/28", "ja")).toBeNull();
    expect(formatPublishedDate("26-07-28", "en")).toBeNull();
  });

  it("異常系: 形は合うが存在しない日付は null を返す", () => {
    expect(formatPublishedDate("2026-13-01T00:00:00Z", "en")).toBeNull();
    expect(formatPublishedDate("2026-02-30T00:00:00Z", "ja")).toBeNull();
    expect(formatPublishedDate("2025-02-29", "en")).toBeNull();
  });
});
