import { CausalMap, Issue, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { TopicInsertMapper } from "../topicInsert.mapper";

const mapper = new TopicInsertMapper();

function issue(): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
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
      publishedAt: "2026-07-15T00:00:00Z",
    });
    expect("publishStatus" in row).toBe(false);
    expect("status" in row).toBe(false);
  });
});
