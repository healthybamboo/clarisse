import { describe, expect, it } from "vitest";
import { PublishStatus, Slug } from "../../../valueObject";
import {
  type CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
} from "../index";

function minimalMap(): CausalMap {
  return new CausalMap({
    nodes: [
      new CausalNode({
        id: "focal",
        position: NodePosition.Focal,
        title: { en: "focal", ja: "焦点" },
        description: { en: "", ja: "" },
        confidence: new Confidence(80),
        label: EpistemicLabel.Fact,
        parentId: null,
        order: 0,
      }),
    ],
    edges: [] as CausalEdge[],
  });
}

function issueWith(slug: Slug, map: CausalMap): Issue {
  return new Issue({
    id: "i1",
    slug,
    categoryId: "cat-1",
    title: { en: "Yen breaks 160", ja: "円160円突破" },
    lead: { en: "", ja: "" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: map,
  });
}

describe("Issue", () => {
  it("正常系: slug と内包する因果マップが妥当なら isValid は true", () => {
    expect(issueWith(new Slug("yen-160"), minimalMap()).isValid()).toBe(true);
  });

  it("異常系: 内包する因果マップが不正だと isValid は false（集約を跨いだ再帰的検証）", () => {
    const noFocal = new CausalMap({ nodes: [], edges: [] });
    expect(issueWith(new Slug("yen-160"), noFocal).isValid()).toBe(false);
  });

  it("異常系: slug が不正だと isValid は false", () => {
    expect(issueWith(new Slug("Yen 160"), minimalMap()).isValid()).toBe(false);
  });
});
