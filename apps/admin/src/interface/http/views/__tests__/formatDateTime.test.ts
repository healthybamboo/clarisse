import { describe, expect, it } from "vitest";
import { formatDateTime, formatDateTimeWithZone } from "../formatDateTime.ts";

describe("formatDateTime", () => {
  it("正常系: UTC の保存値を日本時間（+9時間）で表示する", () => {
    // 以前は UTC をそのまま出していたため、JST 17:00 の実行が 08:00 に見えていた。
    expect(formatDateTime("2026-07-29T08:00:00Z")).toBe("2026-07-29 17:00");
  });

  it("正常系: 日付をまたぐ時刻も繰り上がる", () => {
    // UTC 22:30 は JST では翌日 07:30。
    expect(formatDateTime("2026-07-29T22:30:00Z")).toBe("2026-07-30 07:30");
  });

  it("正常系: オフセット付きの表記も同じ瞬間として扱う", () => {
    expect(formatDateTime("2026-07-29T17:00:00+09:00")).toBe("2026-07-29 17:00");
  });

  it("正常系: MariaDB 由来の `YYYY-MM-DD HH:mm:ss`（ゾーン指定なし）を UTC として読む", () => {
    // ゾーン指定が無い文字列を素の new Date() に渡すとローカル時刻扱いになり、サーバの TZ で
    // 表示がぶれる。保存値は UTC なので UTC として解釈する（この期待値は TZ 非依存）。
    expect(formatDateTime("2026-07-29 08:05:09")).toBe("2026-07-29 17:05");
  });

  it("異常系: null / undefined / 空文字はダッシュ", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
    expect(formatDateTime("")).toBe("—");
  });

  it("異常系: 解釈できない文字列はダッシュ（例外にしない）", () => {
    expect(formatDateTime("not-a-date")).toBe("—");
  });
});

describe("formatDateTimeWithZone", () => {
  it("正常系: 日本時間であることが分かる表記にする", () => {
    expect(formatDateTimeWithZone("2026-07-29T08:00:00Z")).toBe("2026-07-29 17:00 JST");
  });

  it("異常系: 値が無ければダッシュのみ（JST を付けない）", () => {
    expect(formatDateTimeWithZone(null)).toBe("—");
  });
});
