import { describe, expect, it } from "vitest";
import { readerIssueUrl } from "../readerUrl.ts";

describe("readerIssueUrl", () => {
  it("正常系: 基底 URL と slug から /issues/<slug> の絶対 URL を組み立てる", () => {
    expect(readerIssueUrl("https://clarisse.news", "yen-160")).toBe(
      "https://clarisse.news/issues/yen-160",
    );
  });

  it("正常系: ステージングの基底 URL でもそのまま組み立てる", () => {
    expect(readerIssueUrl("https://stg.clarisse.news", "yen-160")).toBe(
      "https://stg.clarisse.news/issues/yen-160",
    );
  });

  it("正常系: 基底 URL の末尾スラッシュを正規化する（重なっても 1 本になる）", () => {
    expect(readerIssueUrl("https://clarisse.news/", "yen-160")).toBe(
      "https://clarisse.news/issues/yen-160",
    );
    expect(readerIssueUrl("https://clarisse.news///", "yen-160")).toBe(
      "https://clarisse.news/issues/yen-160",
    );
  });

  it("正常系: 前後の空白は無視する", () => {
    expect(readerIssueUrl("  https://clarisse.news  ", " yen-160 ")).toBe(
      "https://clarisse.news/issues/yen-160",
    );
  });

  it("異常系: 基底 URL が未設定（null）なら null を返す", () => {
    expect(readerIssueUrl(null, "yen-160")).toBeNull();
  });

  it("異常系: 基底 URL が空文字・空白のみなら null を返す", () => {
    expect(readerIssueUrl("", "yen-160")).toBeNull();
    expect(readerIssueUrl("   ", "yen-160")).toBeNull();
  });

  it("異常系: slug が空なら null を返す", () => {
    expect(readerIssueUrl("https://clarisse.news", "")).toBeNull();
  });
});
