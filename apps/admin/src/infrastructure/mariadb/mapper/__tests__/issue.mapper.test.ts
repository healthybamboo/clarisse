import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { IssueMapper } from "../issue.mapper.ts";
import type { CausalEdgeRow, CausalNodeRow, IssueRow, IssueRowSet } from "../issueRowSet.ts";

const mapper = new IssueMapper();

const issueRow: IssueRow = {
  id: "i1",
  slug: "yen-160",
  categoryId: "c1",
  title: '{"en":"Yen 160","ja":"円160円"}',
  lead: '{"en":"lead","ja":"リード"}',
  focalEventId: null,
  publishStatus: PublishStatus.Draft,
  publishedAt: null,
  heroImageUrl: null,
  editorNote: "internal memo",
  createdAt: "2026-07-15 00:00:00",
  updatedAt: "2026-07-15 00:00:00",
};

const focalRow: CausalNodeRow = {
  id: "n-focal",
  causalMapId: "i1",
  position: NodePosition.Focal,
  title: '{"en":"Focal","ja":"焦点"}',
  description: '{"en":"","ja":""}',
  confidence: 90,
  epistemicLabel: EpistemicLabel.Fact,
  parentId: null,
  sortOrder: 0,
  sources: null,
};

const causeRow: CausalNodeRow = {
  id: "n-cause",
  causalMapId: "i1",
  position: NodePosition.Cause,
  title: '{"en":"Cause","ja":"原因"}',
  description: '{"en":"","ja":""}',
  confidence: 78,
  epistemicLabel: EpistemicLabel.Fact,
  parentId: "n-focal",
  sortOrder: 1,
  sources:
    '[{"outlet":"Reuters","title":"Yen 160","url":"https://reuters.com/a","note":{"en":"note","ja":"注"}}]',
};

const edgeRow: CausalEdgeRow = {
  id: "e1",
  causalMapId: "i1",
  fromNodeId: "n-cause",
  toNodeId: "n-focal",
  weight: 0.7,
};

function rowSet(): IssueRowSet {
  return { issue: issueRow, nodes: [focalRow, causeRow], edges: [edgeRow] };
}

describe("IssueMapper (行セット → Issue)", () => {
  it("正常系: スカラ・i18n・因果マップを組み立てる（内部項目 editor_note は落とす）", () => {
    const issue = mapper.map(rowSet());
    expect(issue.id).toBe("i1");
    expect(issue.slug.value).toBe("yen-160");
    expect(issue.categoryId).toBe("c1");
    expect(issue.title).toEqual({ en: "Yen 160", ja: "円160円" });
    expect(issue.lead).toEqual({ en: "lead", ja: "リード" });
    expect(issue.status).toBe(PublishStatus.Draft);
    expect(issue.publishedAt).toBeNull();
    expect(issue.causalMap.nodes).toHaveLength(2);
    expect(issue.causalMap.edges).toHaveLength(1);
    expect(issue.isValid()).toBe(true);
  });

  it("正常系: ノードの VO/enum と親参照を復元する", () => {
    const cause = mapper.map(rowSet()).causalMap.nodes.find((n) => n.id === "n-cause");
    expect(cause?.position).toBe(NodePosition.Cause);
    expect(cause?.label).toBe(EpistemicLabel.Fact);
    expect(cause?.confidence.value).toBe(78);
    expect(cause?.parentId).toBe("n-focal");
    expect(cause?.order).toBe(1);
    expect(cause?.title).toEqual({ en: "Cause", ja: "原因" });
  });

  it("正常系: sources 列を Source 配列へ展開する（NULL は空配列）", () => {
    const nodes = mapper.map(rowSet()).causalMap.nodes;
    const focal = nodes.find((n) => n.id === "n-focal");
    const cause = nodes.find((n) => n.id === "n-cause");
    expect(focal?.sources).toEqual([]);
    expect(cause?.sources).toHaveLength(1);
    expect(cause?.sources[0].outlet).toBe("Reuters");
    expect(cause?.sources[0].note.ja).toBe("注");
  });

  it("正常系: エッジの weight を VO に復元する", () => {
    const edge = mapper.map(rowSet()).causalMap.edges[0];
    expect(edge?.weight.value).toBe(0.7);
    expect(edge?.fromNodeId).toBe("n-cause");
    expect(edge?.toNodeId).toBe("n-focal");
  });

  it("正常系: 子が空でも Issue を組み立てる（因果マップは空）", () => {
    const issue = mapper.map({ issue: issueRow, nodes: [], edges: [] });
    expect(issue.causalMap.nodes).toHaveLength(0);
    expect(issue.causalMap.edges).toHaveLength(0);
  });
});
