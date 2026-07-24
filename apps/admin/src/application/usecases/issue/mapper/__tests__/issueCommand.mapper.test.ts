import {
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { IssueCommandMapper } from "../issueCommand.mapper.ts";
import { IssueInputMapper } from "../issueInput.mapper.ts";

function sample(): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: "focal",
          position: NodePosition.Focal,
          title: { en: "Focal", ja: "焦点" },
          description: { en: "d", ja: "説明" },
          confidence: new Confidence(90),
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
          sources: [
            new Source({
              outlet: "Reuters",
              title: "Yen 160",
              url: "https://reuters.com/a",
              note: { en: "It crossed 160.", ja: "160円を超えた。" },
            }),
          ],
        }),
        new CausalNode({
          id: "cause",
          position: NodePosition.Cause,
          title: { en: "Cause", ja: "原因" },
          description: { en: "", ja: "" },
          confidence: new Confidence(78),
          label: EpistemicLabel.Disputed,
          parentId: null,
          order: 1,
        }),
      ],
      edges: [
        new CausalEdge({
          id: "e1",
          fromNodeId: "cause",
          toNodeId: "focal",
          weight: new Weight(0.9),
        }),
      ],
    }),
  });
}

describe("IssueCommandMapper", () => {
  const mapper = new IssueCommandMapper();

  it("正常系: VO を素の値へ戻したコマンドへ写す", () => {
    const command = mapper.map(sample());
    expect(command.slug).toBe("yen-160");
    expect(command.publishedAt).toBe("2026-07-15T00:00:00Z");
    expect(command.causalMap.nodes[0].confidence).toBe(90);
    expect(command.causalMap.nodes[1].label).toBe(EpistemicLabel.Disputed);
    expect(command.causalMap.edges[0].weight).toBe(0.9);
  });

  it("正常系: i18n はコピーされ、元のドメインオブジェクトと共有しない", () => {
    const issue = sample();
    const command = mapper.map(issue);
    command.title.ja = "書き換え";
    expect(issue.title.ja).toBe("円160円");
  });

  it("正常系: IssueInputMapper と往復しても内容が保たれる", () => {
    const original = sample();
    const restored = new IssueInputMapper().map(mapper.map(original));
    expect(restored.id).toBe(original.id);
    expect(restored.slug.value).toBe(original.slug.value);
    expect(restored.status).toBe(original.status);
    expect(restored.causalMap.nodes.map((n) => n.id)).toEqual(["focal", "cause"]);
    expect(restored.causalMap.nodes[1].confidence.value).toBe(78);
    expect(restored.causalMap.edges[0].weight.value).toBe(0.9);
  });

  it("正常系: 出典をコマンドへ写し、再保存で落とさない（往復で保たれる）", () => {
    const command = mapper.map(sample());
    expect(command.causalMap.nodes[0].sources).toEqual([
      {
        outlet: "Reuters",
        title: "Yen 160",
        url: "https://reuters.com/a",
        note: { en: "It crossed 160.", ja: "160円を超えた。" },
      },
    ]);
    const restored = new IssueInputMapper().map(command);
    expect(restored.causalMap.nodes[0].sources[0].outlet).toBe("Reuters");
    expect(restored.causalMap.nodes[0].sources[0].note.ja).toBe("160円を超えた。");
  });

  it("正常系: 未公開（publishedAt が null）をそのまま写す", () => {
    const draft = new Issue({ ...sample(), publishedAt: null, status: PublishStatus.Draft });
    const command = mapper.map(draft);
    expect(command.publishedAt).toBeNull();
    expect(command.status).toBe(PublishStatus.Draft);
  });
});
