import { describe, expect, it } from "vitest";
import { StanceBucket } from "../../../opinionMap";
import { PublishStatus } from "../../../valueObject";
import { Article } from "../article";
import { ClarisseStanceSummary } from "../clarisseStanceSummary";

function articleWith(summaryEn: string, titleEn = "Yen breaks 160"): Article {
  return new Article({
    id: "a1",
    topicId: "t1",
    outletId: "o1",
    categoryId: "c1",
    title: { en: titleEn, ja: "円160円突破" },
    body: { en: "excerpt", ja: "抜粋" },
    sourceUrl: "https://example.com/article",
    publishedAt: null,
    status: PublishStatus.Draft,
    stance: new ClarisseStanceSummary({
      label: StanceBucket.Neutral,
      summary: { en: summaryEn, ja: "要約" },
    }),
  });
}

describe("Article", () => {
  it("正常系: 立場要約が妥当で見出し/URL が非空なら isValid は true", () => {
    expect(articleWith("A neutral take").isValid()).toBe(true);
  });

  it("異常系: 立場要約(EN)が空だと isValid は false（子 VO の isValid を再帰的に呼ぶ）", () => {
    expect(articleWith("").isValid()).toBe(false);
  });

  it("異常系: 見出し(EN)が空だと isValid は false", () => {
    expect(articleWith("A neutral take", "").isValid()).toBe(false);
  });
});
