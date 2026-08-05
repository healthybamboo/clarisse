import { describe, expect, it } from "vitest";
import { isAggregatorUrl, ORIGINAL_SOURCE_RULE, withoutAggregators } from "../sourcePolicy.ts";

describe("isAggregatorUrl", () => {
  it("正常系: ニュースポータルの転載ページを弾く", () => {
    // 朝日新聞の記事がヤフーの URL で引かれると、出所と実際のリンク先が食い違う。
    expect(
      isAggregatorUrl("https://news.yahoo.co.jp/articles/dc24f63f419e96c81dd06a740c8ca111"),
    ).toBe(true);
    expect(isAggregatorUrl("https://news.google.com/articles/abc")).toBe(true);
    expect(isAggregatorUrl("https://www.msn.com/ja-jp/news/other/x")).toBe(true);
    expect(isAggregatorUrl("https://news.livedoor.com/article/detail/1/")).toBe(true);
    expect(isAggregatorUrl("https://apple.news/AbCdEf")).toBe(true);
  });

  it("正常系: 媒体自身の記事は通す", () => {
    expect(isAggregatorUrl("https://www.asahi.com/articles/ASX.html")).toBe(false);
    expect(isAggregatorUrl("https://www.nikkei.com/article/DGXZQO.../")).toBe(false);
    expect(isAggregatorUrl("https://www3.nhk.or.jp/news/html/2026/k100.html")).toBe(false);
  });

  it("正常系: サブドメインも同じ扱いにする", () => {
    expect(isAggregatorUrl("https://sports.news.yahoo.co.jp/article/1")).toBe(true);
  });

  it("異常系: URL として読めない文字列は落とさない（判定できないものは通す）", () => {
    expect(isAggregatorUrl("not a url")).toBe(false);
    expect(isAggregatorUrl("")).toBe(false);
  });
});

describe("withoutAggregators", () => {
  it("正常系: ポータルだけを取り除き、並びは変えない", () => {
    const sources = [
      { url: "https://www.asahi.com/articles/A.html", title: "A" },
      { url: "https://news.yahoo.co.jp/articles/B", title: "B" },
      { url: "https://www.nikkei.com/article/C/", title: "C" },
    ];

    expect(withoutAggregators(sources).map((s) => s.title)).toEqual(["A", "C"]);
  });

  it("異常系: 全部ポータルなら空になる（原典を示せない引用は残さない）", () => {
    expect(
      withoutAggregators([{ url: "https://news.yahoo.co.jp/articles/B", title: "B" }]),
    ).toEqual([]);
  });
});

describe("ORIGINAL_SOURCE_RULE", () => {
  it("正常系: ポータルを踏んだら原典を探し直せと指示する", () => {
    expect(ORIGINAL_SOURCE_RULE).toContain("news.yahoo.co.jp");
    expect(ORIGINAL_SOURCE_RULE).toContain("asahi.com");
  });
});
