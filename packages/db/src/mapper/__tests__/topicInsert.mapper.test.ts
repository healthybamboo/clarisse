import { CausalMap, ImageProvenance, Issue, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { TopicInsertMapper } from "../topicInsert.mapper";

const mapper = new TopicInsertMapper();

function issue(
  heroImageUrl: string | null = null,
  heroImageProvenance: ImageProvenance | null = null,
): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl,
    heroImageProvenance,
    causalMap: new CausalMap({ nodes: [], edges: [] }),
  });
}

describe("TopicInsertMapper (Issue → p_topic 挿入行)", () => {
  it("正常系: i18n を JSON に畳み、status 列を持たない（投影で落とす）", () => {
    const row = mapper.map(issue());
    expect(row).toEqual({
      id: "i1",
      slug: "yen-160",
      categoryId: "c1",
      title: '{"en":"Yen 160","ja":"円160円"}',
      lead: '{"en":"lead","ja":"リード"}',
      focalEventId: null,
      heroImageUrl: null,
      heroImageCreditOutlet: null,
      heroImageProvenance: null,
      heroImageCreditUrl: null,
      publishedAt: "2026-07-15T00:00:00Z",
    });
    expect("publishStatus" in row).toBe(false);
    expect("status" in row).toBe(false);
  });

  it("正常系: ヒーロー画像の公開 URL をそのまま p_topic に写す", () => {
    const url = "https://img.clarisse.example/hero/i1.jpg";
    expect(mapper.map(issue(url)).heroImageUrl).toBe(url);
  });

  it("正常系: AI 生成画像の出所を配信まで運ぶ", () => {
    // 読者への表示義務があるので、admin の中だけに留めず D1 まで持っていく。
    const url = "https://img.clarisse.example/hero/i1.png";
    const row = mapper.map(issue(url, ImageProvenance.AiGenerated));

    expect(row.heroImageProvenance).toBe(ImageProvenance.AiGenerated);
  });
});
