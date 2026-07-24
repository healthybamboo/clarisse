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
import { IssueMapper } from "../issue.mapper.ts";
import { IssueRowSetMapper } from "../issueRowSet.mapper.ts";
import type { CausalNodeRow, IssueRow, IssueRowSet } from "../issueRowSet.ts";

const toRows = new IssueRowSetMapper();
const toDomain = new IssueMapper();

function node(
  id: string,
  position: NodePosition,
  parentId: string | null,
  order: number,
): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(80),
    label: EpistemicLabel.Fact,
    parentId,
    order,
  });
}

function sampleIssue(): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        node("n-focal", NodePosition.Focal, null, 0),
        node("n-cause", NodePosition.Cause, "n-focal", 1),
      ],
      edges: [
        new CausalEdge({
          id: "e1",
          fromNodeId: "n-cause",
          toNodeId: "n-focal",
          weight: new Weight(0.7),
        }),
      ],
    }),
  });
}

describe("IssueRowSetMapper (Issue → 挿入行一式)", () => {
  it("正常系: issue スカラを i18n JSON に畳み、status を保つ", () => {
    const rows = toRows.map(sampleIssue());
    expect(rows.issue.id).toBe("i1");
    expect(rows.issue.slug).toBe("yen-160");
    expect(rows.issue.title).toBe('{"en":"Yen 160","ja":"円160円"}');
    expect(rows.issue.publishStatus).toBe(PublishStatus.Draft);
    expect(rows.issue.publishedAt).toBeNull();
  });

  it("正常系: causal_map は id=issue.id・focal_node_id を FOCAL から導出する", () => {
    const rows = toRows.map(sampleIssue());
    expect(rows.causalMap.id).toBe("i1");
    expect(rows.causalMap.topicId).toBe("i1");
    expect(rows.causalMap.focalNodeId).toBe("n-focal");
  });

  it("正常系: ノード/エッジ挿入行に親マップ ID を埋め、VO を素の値へ戻す", () => {
    const rows = toRows.map(sampleIssue());
    expect(rows.nodes).toHaveLength(2);
    expect(rows.nodes.every((n) => n.causalMapId === "i1")).toBe(true);
    expect(rows.nodes.find((n) => n.id === "n-cause")?.confidence).toBe(80);
    expect(rows.edges[0]?.causalMapId).toBe("i1");
    expect(rows.edges[0]?.weight).toBe(0.7);
  });

  it("正常系: 出典を sources 列の JSON へ畳む（無ければ NULL）", () => {
    const withSource = new Issue({
      id: "i2",
      slug: new Slug("sourced"),
      categoryId: "c1",
      title: { en: "t", ja: "t" },
      lead: { en: "", ja: "" },
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
      causalMap: new CausalMap({
        nodes: [
          new CausalNode({
            id: "n-focal",
            position: NodePosition.Focal,
            title: { en: "f", ja: "f" },
            description: { en: "", ja: "" },
            confidence: new Confidence(80),
            label: EpistemicLabel.Fact,
            parentId: null,
            order: 0,
            sources: [
              new Source({
                outlet: "Reuters",
                title: "Yen 160",
                url: "https://reuters.com/a",
                note: { en: "note", ja: "注" },
              }),
            ],
          }),
        ],
        edges: [],
      }),
    });
    const focalRow = toRows.map(withSource).nodes.find((n) => n.id === "n-focal");
    expect(focalRow?.sources).toBe(
      '[{"outlet":"Reuters","title":"Yen 160","url":"https://reuters.com/a","note":{"en":"note","ja":"注"}}]',
    );
    // 出典なしのサンプルは NULL。
    expect(toRows.map(sampleIssue()).nodes.every((n) => n.sources === null)).toBe(true);
  });

  it("異常系: FOCAL ノードが無いと focal_node_id 導出で送出する", () => {
    const noFocal = new Issue({
      id: "i2",
      slug: new Slug("no-focal"),
      categoryId: "c1",
      title: { en: "x", ja: "x" },
      lead: { en: "", ja: "" },
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
      causalMap: new CausalMap({ nodes: [node("n1", NodePosition.Cause, null, 0)], edges: [] }),
    });
    expect(() => toRows.map(noFocal)).toThrow(/FOCAL/);
  });
});

describe("Issue 往復（RowSet ⇄ Issue）", () => {
  it("正常系: Issue → 挿入行 → 読み取り行 → Issue で同値に戻る", () => {
    const original = sampleIssue();
    const rows = toRows.map(original);
    // 挿入行 → 読み取り行（issue のみ内部列を補う。node/edge は同形）
    const issueReadRow: IssueRow = {
      ...rows.issue,
      publishedAt: rows.issue.publishedAt ?? null,
      heroImageUrl: rows.issue.heroImageUrl ?? null,
      focalEventId: rows.issue.focalEventId ?? null,
      editorNote: null,
      createdAt: "2026-07-15 00:00:00",
      updatedAt: "2026-07-15 00:00:00",
    };
    const nodeReadRows: CausalNodeRow[] = rows.nodes.map((n) => ({
      ...n,
      parentId: n.parentId ?? null,
      sources: n.sources ?? null,
    }));
    const readSet: IssueRowSet = { issue: issueReadRow, nodes: nodeReadRows, edges: rows.edges };
    const back = toDomain.map(readSet);

    expect(back.equals(original)).toBe(true);
    expect(back.slug.value).toBe("yen-160");
    expect(back.causalMap.nodes).toHaveLength(2);
    expect(back.causalMap.edges[0]?.weight.value).toBe(0.7);
    expect(back.isValid()).toBe(true);
  });
});
