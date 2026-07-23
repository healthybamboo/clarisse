import {
  Category,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { TopicCardMapper } from "../topicCard.mapper";

const mapper = new TopicCardMapper();

function node(id: string, position: NodePosition, confidence: number): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(confidence),
    label: EpistemicLabel.Fact,
    parentId: null,
    order: 0,
  });
}

function issue(nodes: CausalNode[]): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({ nodes, edges: [] }),
  });
}

const category = new Category({
  id: "c1",
  slug: new Slug("economy"),
  name: { en: "Economy", ja: "経済" },
  colorToken: "cat-economy",
  status: PublishStatus.Published,
});

describe("TopicCardMapper (Issue + Category → v_topic_card)", () => {
  it("正常系: カテゴリ名/配色を焼き込み、代表確率を CAUSE/FUTURE の最大で出す", () => {
    const row = mapper.map(
      issue([
        node("focal", NodePosition.Focal, 99),
        node("cause-a", NodePosition.Cause, 70),
        node("cause-b", NodePosition.Cause, 85),
        node("future", NodePosition.Future, 60),
      ]),
      category,
    );
    expect(row.categoryName).toBe('{"en":"Economy","ja":"経済"}');
    expect(row.categoryColorToken).toBe("cat-economy");
    expect(row.leadCauseConfidence).toBe(85);
    expect(row.leadFutureConfidence).toBe(60);
    expect(row.isBreaking).toBe(0);
    expect(row.title).toBe('{"en":"Yen 160","ja":"円160円"}');
  });

  it("正常系: 該当位置づけのノードが無ければ代表確率は null", () => {
    const row = mapper.map(issue([node("focal", NodePosition.Focal, 99)]), category);
    expect(row.leadCauseConfidence).toBeNull();
    expect(row.leadFutureConfidence).toBeNull();
  });
});
