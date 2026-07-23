import {
  CategoryInsertMapper,
  CausalEdgeInsertMapper,
  CausalNodeInsertMapper,
  renderStatement,
  TopicCardMapper,
  TopicInsertMapper,
} from "@clarisse/db";
import {
  Category,
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { IssueProjector } from "../issueProjector.ts";

const projector = new IssueProjector(
  new CategoryInsertMapper(),
  new TopicInsertMapper(),
  new CausalNodeInsertMapper(),
  new CausalEdgeInsertMapper(),
  new TopicCardMapper(),
);

const category = new Category({
  id: "c1",
  slug: new Slug("economy"),
  name: { en: "Economy", ja: "経済" },
  colorToken: "cat-economy",
  status: PublishStatus.Published,
});

function node(id: string, position: NodePosition, parentId: string | null): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(80),
    label: EpistemicLabel.Fact,
    parentId,
    order: 0,
  });
}

function issue(): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({
      // わざと子（cause）を先に並べても、投影は親（focal）を先に出す
      nodes: [node("cause", NodePosition.Cause, "focal"), node("focal", NodePosition.Focal, null)],
      edges: [
        new CausalEdge({
          id: "e1",
          fromNodeId: "cause",
          toNodeId: "focal",
          weight: new Weight(0.7),
        }),
      ],
    }),
  });
}

describe("IssueProjector.publishStatements", () => {
  it("正常系: 依存順（子DELETE→マスタ→トピック→マップ→ノード→エッジ→ビュー）で組み立てる", () => {
    const sqls = projector.publishStatements(issue(), category).map((s) => s.sql);
    expect(sqls[0]).toContain("DELETE FROM p_causal_edge");
    // ノードは自己参照 FK を持つので、消す前に parent_id を外す。
    expect(sqls[1]).toContain("UPDATE p_causal_node SET parent_id = ?");
    expect(sqls[2]).toContain("DELETE FROM p_causal_node");
    expect(sqls[3]).toContain("INSERT INTO p_category");
    expect(sqls[4]).toContain("INSERT INTO p_topic");
    expect(sqls[5]).toContain("INSERT INTO p_causal_map");
    expect(sqls[6]).toContain("INSERT INTO p_causal_node");
    expect(sqls.some((s) => s.includes("INSERT INTO p_causal_edge"))).toBe(true);
    expect(sqls.at(-1)).toContain("INSERT INTO v_topic_card");
  });

  it("正常系: ノードは親（focal）→子（cause）の順で INSERT される（自己参照 FK 安全）", () => {
    const stmts = projector.publishStatements(issue(), category);
    const rendered = stmts.map(renderStatement);
    const focalAt = rendered.findIndex((s) => s.includes("'focal'") && s.includes("p_causal_node"));
    const causeAt = rendered.findIndex((s) => s.includes("'cause'") && s.includes("p_causal_node"));
    expect(focalAt).toBeGreaterThanOrEqual(0);
    expect(focalAt).toBeLessThan(causeAt);
  });

  it("正常系: ヒーロー画像 URL を p_topic と v_topic_card の両方に書く", () => {
    const url = "https://pub-x.r2.dev/hero/i1/abc.jpg";
    const withHero = new Issue({
      id: "i1",
      slug: new Slug("yen-160"),
      categoryId: "c1",
      title: { en: "Yen 160", ja: "円160円" },
      lead: { en: "", ja: "" },
      status: PublishStatus.Published,
      publishedAt: "2026-07-15T00:00:00Z",
      heroImageUrl: url,
      causalMap: new CausalMap({
        nodes: [node("focal", NodePosition.Focal, null)],
        edges: [],
      }),
    });
    const rendered = projector.publishStatements(withHero, category).map(renderStatement);
    const topic = rendered.find((s) => s.includes("INSERT INTO p_topic")) ?? "";
    const card = rendered.find((s) => s.includes("INSERT INTO v_topic_card")) ?? "";
    expect(topic).toContain(url);
    expect(card).toContain(url);
  });

  it("正常系: v_topic_card にカテゴリ名と代表確率を焼き込む", () => {
    const statements = projector.publishStatements(issue(), category);
    const card = statements[statements.length - 1] ?? { sql: "", params: [] };
    const rendered = renderStatement(card);
    expect(rendered).toContain("cat-economy");
    expect(rendered).toContain("Economy");
  });
});

describe("IssueProjector.unpublishStatements", () => {
  it("正常系: ビュー・エッジ・ノード・マップ・トピックを削除する（マスタは残す）", () => {
    const sqls = projector.unpublishStatements("i1").map((s) => s.sql);
    expect(sqls.some((s) => s.includes("DELETE FROM v_topic_card"))).toBe(true);
    // 削除前に自己参照 FK を外す（親行が子行より先に消えると FK 違反になる）。
    expect(sqls.indexOf(sqls.find((s) => s.includes("UPDATE p_causal_node")) ?? "")).toBeLessThan(
      sqls.indexOf(sqls.find((s) => s.includes("DELETE FROM p_causal_node")) ?? ""),
    );
    expect(sqls.some((s) => s.includes("DELETE FROM p_topic"))).toBe(true);
    expect(sqls.some((s) => s.includes("p_category"))).toBe(false);
  });
});
