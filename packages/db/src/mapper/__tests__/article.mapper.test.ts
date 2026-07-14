import { Article, ClarisseStanceSummary, PublishStatus, StanceBucket } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PArticleRow } from "../../schema/d1";
import { ArticleMapper } from "../article.mapper";
import { ArticleInsertMapper } from "../articleInsert.mapper";

const articleMapper = new ArticleMapper();
const articleInsertMapper = new ArticleInsertMapper();

const row: PArticleRow = {
  id: "a1",
  topicId: "t1",
  mediaOutletId: "o1",
  categoryId: "c1",
  title: '{"en":"Yen 160","ja":"円160円"}',
  bodyHtml: '{"en":"excerpt","ja":"抜粋"}',
  sourceUrl: "https://example.com/a",
  stanceLabel: "NEUTRAL",
  stanceSummary: '{"en":"balanced","ja":"中立"}',
  publishedAt: "2026-07-14T00:00:00Z",
};

function sample(publishedAt: string | null = "2026-07-14T00:00:00Z"): Article {
  return new Article({
    id: "a1",
    topicId: "t1",
    outletId: "o1",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    body: { en: "excerpt", ja: "抜粋" },
    sourceUrl: "https://example.com/a",
    publishedAt,
    status: PublishStatus.Published,
    stance: new ClarisseStanceSummary({
      label: StanceBucket.Neutral,
      summary: { en: "balanced", ja: "中立" },
    }),
  });
}

describe("ArticleMapper (行 → ドメイン)", () => {
  it("正常系: stance_label/summary を ClarisseStanceSummary に組み立て、status を Published で復元する", () => {
    const a = articleMapper.map(row);
    expect(a.outletId).toBe("o1");
    expect(a.status).toBe(PublishStatus.Published);
    expect(a.stance).toBeInstanceOf(ClarisseStanceSummary);
    expect(a.stance.label).toBe(StanceBucket.Neutral);
    expect(a.stance.summary).toEqual({ en: "balanced", ja: "中立" });
    expect(a.body).toEqual({ en: "excerpt", ja: "抜粋" });
    expect(a.isValid()).toBe(true);
  });

  it("正常系: published_at が NULL のとき null を写す", () => {
    expect(articleMapper.map({ ...row, publishedAt: null }).publishedAt).toBeNull();
  });
});

describe("ArticleInsertMapper (ドメイン → 挿入行)", () => {
  it("正常系: stance を平坦化し、status 列を持たない", () => {
    const insert = articleInsertMapper.map(sample());
    expect(insert.stanceLabel).toBe("NEUTRAL");
    expect(insert.stanceSummary).toBe('{"en":"balanced","ja":"中立"}');
    expect(insert.mediaOutletId).toBe("o1");
    expect("status" in insert).toBe(false);
  });
});

describe("Article 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る（publishedAt=有/null）", () => {
    expect(articleInsertMapper.map(articleMapper.map(row))).toEqual(row);
    const noDate = { ...row, publishedAt: null };
    expect(articleInsertMapper.map(articleMapper.map(noDate))).toEqual(noDate);
  });
});
